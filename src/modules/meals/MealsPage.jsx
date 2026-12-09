import { useMemo, useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, Clock, Plus, ShoppingBasket, Trash2, Users } from 'lucide-react'
import { addDays, addWeeks, isToday, startOfWeek, subWeeks } from 'date-fns'
import { useAuth } from '../../context/AuthContext'
import { usePermissions } from '../../context/PermissionsContext'
import { useToast } from '../../context/ToastContext'
import { useRealtimeQuery } from '../../hooks/useRealtimeQuery'
import { supabase } from '../../lib/supabase'
import { cn, fmt, toISODate } from '../../lib/utils'
import {
  Button, EmptyState, ErrorState, IconButton, Input, Modal, PageHeader, Segmented, Select, Skeleton,
} from '../../components/ui'
import RecipeModal from './RecipeModal'

export const MEALS = [
  { key: 'breakfast', label: 'Frühstück' },
  { key: 'lunch', label: 'Mittag' },
  { key: 'dinner', label: 'Abendessen' },
]

const fetchRecipes = () => supabase.from('recipes').select('*, ingredients:recipe_ingredients(*)').order('title')

export default function MealsPage() {
  const { profile } = useAuth()
  const { hasModule } = usePermissions()
  const toast = useToast()
  const [tab, setTab] = useState('plan')
  const [week, setWeek] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }))
  const [slot, setSlot] = useState(null)
  const [recipeModal, setRecipeModal] = useState({ open: false, recipe: null })
  const [busy, setBusy] = useState(false)
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(week, i)), [week])
  const filter = `family_id=eq.${profile.family_id}`

  const plan = useRealtimeQuery(
    () => supabase.from('meal_plan_entries').select('*').gte('plan_date', toISODate(week)).lte('plan_date', toISODate(addDays(week, 6))),
    { tables: ['meal_plan_entries'], filter, deps: [week.getTime()] },
  )
  const recipes = useRealtimeQuery(fetchRecipes, { tables: [], deps: [] })
  const recipeById = useMemo(() => Object.fromEntries((recipes.data ?? []).map((r) => [r.id, r])), [recipes.data])
  const entry = (day, meal) => (plan.data ?? []).find((e) => e.plan_date === toISODate(day) && e.meal_type === meal)

  function openSlot(day, meal) {
    const e = entry(day, meal)
    setSlot({ date: toISODate(day), meal, id: e?.id, recipe_id: e?.recipe_id ?? '', title: e?.title ?? '', note: e?.note ?? '' })
  }

  async function saveSlot(ev) {
    ev.preventDefault()
    if (!slot.recipe_id && !slot.title.trim()) return toast.error('Wähle ein Rezept oder gib ein Gericht ein.')
    setBusy(true)
    const { error } = await supabase.from('meal_plan_entries').upsert({
      ...(slot.id ? { id: slot.id } : {}),
      plan_date: slot.date, meal_type: slot.meal,
      recipe_id: slot.recipe_id || null, title: slot.title.trim() || null, note: slot.note.trim() || null,
    }, { onConflict: 'family_id,plan_date,meal_type' })
    setBusy(false)
    if (error) return toast.error(error)
    setSlot(null)
    plan.reload()
  }

  async function clearSlot() {
    setBusy(true)
    const { error } = await supabase.from('meal_plan_entries').delete().eq('id', slot.id)
    setBusy(false)
    if (error) return toast.error(error)
    setSlot(null)
    plan.reload()
  }

  async function weekToShopping() {
    setBusy(true)
    const { data, error } = await supabase.rpc('add_meal_plan_to_shopping', { p_from: toISODate(week), p_to: toISODate(addDays(week, 6)) })
    setBusy(false)
    if (error) return toast.error(error)
    toast.success(data ? `${data} Zutaten auf die Einkaufsliste übernommen` : 'Diese Woche enthält keine Rezepte mit Zutaten.')
  }

  async function slotToShopping() {
    setBusy(true)
    const { data, error } = await supabase.rpc('add_ingredients_to_shopping', { p_recipe_ids: [slot.recipe_id], p_factor: 1 })
    setBusy(false)
    if (error) return toast.error(error)
    toast.success(`${data} Zutaten auf die Einkaufsliste übernommen`)
  }

  const MealCell = ({ day, meal }) => {
    const e = entry(day, meal.key)
    const r = e?.recipe_id ? recipeById[e.recipe_id] : null
    return (
      <button
        onClick={() => openSlot(day, meal.key)}
        className={cn(
          'flex min-h-[4.25rem] w-full flex-col items-start rounded-xl p-2.5 text-left transition-colors',
          e ? 'bg-pine-50 hover:bg-pine-100' : 'border border-dashed border-line-strong text-ink-faint hover:border-pine-300 hover:text-pine-600',
        )}
      >
        <span className="text-2xs font-medium text-ink-muted lg:hidden">{meal.label}</span>
        {e ? (<>
          <span className="line-clamp-2 text-sm font-medium leading-5 text-ink">{r?.title ?? e.title}</span>
          {e.note && <span className="mt-0.5 line-clamp-1 text-xs text-ink-muted">{e.note}</span>}
          {r && <span className="mt-auto inline-flex items-center gap-1 pt-1 text-2xs text-pine-600"><BookOpen className="h-3 w-3" /> Rezept</span>}
        </>) : <Plus className="m-auto h-4 w-4" />}
      </button>
    )
  }

  return (
    <>
      <PageHeader
        title="Essensplaner"
        description="Was gibt's diese Woche? Zutaten wandern mit einem Klick auf die Einkaufsliste."
        actions={tab === 'plan'
          ? hasModule('shopping') && <Button variant="secondary" icon={ShoppingBasket} loading={busy} onClick={weekToShopping}>Wochenzutaten einkaufen</Button>
          : <Button icon={Plus} onClick={() => setRecipeModal({ open: true, recipe: null })}>Rezept</Button>}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented value={tab} onChange={setTab} options={[{ value: 'plan', label: 'Wochenplan' }, { value: 'recipes', label: 'Rezepte', count: recipes.data?.length }]} />
        {tab === 'plan' && (
          <div className="flex items-center gap-1">
            <IconButton icon={ChevronLeft} label="Vorherige Woche" onClick={() => setWeek(subWeeks(week, 1))} />
            <span className="min-w-[10.5rem] text-center text-sm font-medium tabular-nums">{fmt(week, 'd. MMM')} – {fmt(addDays(week, 6), 'd. MMM yyyy')}</span>
            <IconButton icon={ChevronRight} label="Nächste Woche" onClick={() => setWeek(addWeeks(week, 1))} />
            <Button variant="ghost" size="sm" onClick={() => setWeek(startOfWeek(new Date(), { weekStartsOn: 1 }))}>Diese Woche</Button>
          </div>
        )}
      </div>

      {tab === 'plan' ? (
        plan.error ? <div className="panel"><ErrorState error={plan.error} onRetry={plan.reload} /></div> :
        plan.loading ? <Skeleton className="h-96" /> : (
          <div className="panel overflow-hidden">
            {/* Desktop: Raster Tage × Mahlzeiten */}
            <div className="hidden lg:grid lg:grid-cols-[7rem_repeat(7,minmax(0,1fr))]">
              <div />
              {days.map((d) => (
                <div key={d.toISOString()} className={cn('border-b border-line px-2 py-3 text-center', isToday(d) && 'bg-honey-100')}>
                  <p className="text-xs text-ink-muted">{fmt(d, 'EEEE')}</p>
                  <p className="font-display text-lg font-semibold">{fmt(d, 'd.')}</p>
                </div>
              ))}
              {MEALS.map((m) => (
                <div key={m.key} className="contents">
                  <div className="flex items-center px-4 text-sm font-medium text-ink-soft">{m.label}</div>
                  {days.map((d) => (
                    <div key={d.toISOString()} className={cn('p-1.5', isToday(d) && 'bg-honey-100/50')}><MealCell day={d} meal={m} /></div>
                  ))}
                </div>
              ))}
            </div>
            {/* Mobil/Tablet: Tag für Tag */}
            <div className="divide-y divide-line lg:hidden">
              {days.map((d) => (
                <div key={d.toISOString()} className={cn('p-3', isToday(d) && 'bg-honey-100/50')}>
                  <p className="mb-2 font-display font-semibold">{fmt(d, 'EEEE, d. MMM')}{isToday(d) && <span className="ml-2 text-xs font-sans font-medium text-honey-700">Heute</span>}</p>
                  <div className="grid grid-cols-3 gap-2">{MEALS.map((m) => <MealCell key={m.key} day={d} meal={m} />)}</div>
                </div>
              ))}
            </div>
          </div>
        )
      ) : recipes.loading ? <Skeleton className="h-64" /> : recipes.error ? <div className="panel"><ErrorState error={recipes.error} onRetry={recipes.reload} /></div> : (
        (recipes.data ?? []).length === 0
          ? <div className="panel"><EmptyState icon={BookOpen} title="Noch keine Rezepte" text="Leg eure Lieblingsgerichte an, dann landen die Zutaten mit einem Klick auf der Einkaufsliste." action={<Button icon={Plus} onClick={() => setRecipeModal({ open: true, recipe: null })}>Erstes Rezept</Button>} /></div>
          : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {recipes.data.map((r) => (
                <button key={r.id} onClick={() => setRecipeModal({ open: true, recipe: r })} className="panel flex flex-col p-5 text-left transition-shadow hover:shadow-lift">
                  <h3 className="text-lg font-semibold">{r.title}</h3>
                  {r.description && <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{r.description}</p>}
                  <p className="mt-3 line-clamp-2 text-sm text-ink-soft">{r.ingredients.map((i) => i.name).join(', ') || 'Keine Zutaten'}</p>
                  <div className="mt-auto flex gap-4 pt-4 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{r.servings} Portionen</span>
                    {r.prep_minutes != null && <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{r.prep_minutes} Min.</span>}
                  </div>
                </button>
              ))}
            </div>
          )
      )}

      <Modal
        open={Boolean(slot)}
        onClose={() => setSlot(null)}
        size="sm"
        title={slot ? `${MEALS.find((m) => m.key === slot.meal).label}, ${fmt(slot.date, 'EEE d. MMM')}` : ''}
        footer={<>
          {slot?.id && <Button variant="danger-ghost" icon={Trash2} className="mr-auto" onClick={clearSlot}>Leeren</Button>}
          <Button variant="ghost" onClick={() => setSlot(null)}>Abbrechen</Button>
          <Button type="submit" form="slot-form" loading={busy}>Speichern</Button>
        </>}
      >
        {slot && (
          <form id="slot-form" onSubmit={saveSlot} className="flex flex-col gap-4">
            <Select label="Rezept" value={slot.recipe_id} onChange={(e) => setSlot({ ...slot, recipe_id: e.target.value })}>
              <option value="">– Kein Rezept –</option>
              {(recipes.data ?? []).map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
            </Select>
            {!slot.recipe_id && <Input label="Oder freies Gericht" placeholder="z. B. Pizza-Abend" value={slot.title} onChange={(e) => setSlot({ ...slot, title: e.target.value })} />}
            <Input label="Notiz" value={slot.note} onChange={(e) => setSlot({ ...slot, note: e.target.value })} placeholder="z. B. Thomas kocht" />
            {slot.recipe_id && hasModule('shopping') && (
              <Button type="button" variant="secondary" icon={ShoppingBasket} onClick={slotToShopping} disabled={busy}>
                Zutaten auf die Einkaufsliste
              </Button>
            )}
          </form>
        )}
      </Modal>

      <RecipeModal open={recipeModal.open} recipe={recipeModal.recipe} onClose={() => setRecipeModal({ open: false, recipe: null })} onSaved={recipes.reload} />
    </>
  )
}
