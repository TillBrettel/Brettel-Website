import { useEffect, useState } from 'react'
import { Minus, Plus, ShoppingBasket, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { unwrap } from '../../lib/errors'
import { useToast } from '../../context/ToastContext'
import { usePermissions } from '../../context/PermissionsContext'
import { formatQty } from '../../lib/utils'
import { Button, ConfirmModal, IconButton, Input, Modal, Textarea } from '../../components/ui'

const blankIngredient = () => ({ key: crypto.randomUUID(), name: '', quantity: '', unit: '' })

export default function RecipeModal({ open, recipe, onClose, onSaved }) {
  const toast = useToast()
  const { hasModule } = usePermissions()
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [confirm, setConfirm] = useState(false)

  useEffect(() => {
    if (!open) return
    setForm(recipe
      ? {
          ...recipe,
          description: recipe.description ?? '', instructions: recipe.instructions ?? '', prep_minutes: recipe.prep_minutes ?? '',
          ingredients: [...(recipe.ingredients ?? [])].sort((a, b) => a.sort_order - b.sort_order)
            .map((i) => ({ ...i, key: i.id, quantity: i.quantity ?? '', unit: i.unit ?? '' })),
        }
      : { title: '', description: '', instructions: '', servings: 4, prep_minutes: '', ingredients: [blankIngredient(), blankIngredient()] })
  }, [open, recipe])

  if (!form) return null
  const setIng = (key, patch) => setForm({ ...form, ingredients: form.ingredients.map((i) => (i.key === key ? { ...i, ...patch } : i)) })

  async function submit(e) {
    e.preventDefault()
    if (!form.title.trim()) return toast.error('Bitte gib einen Namen ein.')
    setSaving(true)
    try {
      const payload = {
        title: form.title.trim(), description: form.description.trim() || null, instructions: form.instructions.trim() || null,
        servings: Number(form.servings) || 4, prep_minutes: form.prep_minutes === '' ? null : Number(form.prep_minutes),
      }
      const saved = form.id
        ? unwrap(await supabase.from('recipes').update(payload).eq('id', form.id).select().single())
        : unwrap(await supabase.from('recipes').insert(payload).select().single())

      // Zutaten komplett ersetzen – einfach und konsistent
      if (form.id) unwrap(await supabase.from('recipe_ingredients').delete().eq('recipe_id', saved.id))
      const rows = form.ingredients.filter((i) => i.name.trim()).map((i, idx) => ({
        recipe_id: saved.id, name: i.name.trim(), sort_order: idx,
        quantity: i.quantity === '' ? null : Number(String(i.quantity).replace(',', '.')),
        unit: i.unit.trim() || null,
      }))
      if (rows.length) unwrap(await supabase.from('recipe_ingredients').insert(rows))
      toast.success('Rezept gespeichert')
      onSaved?.()
      onClose()
    } catch (err) {
      toast.error(err)
    } finally {
      setSaving(false)
    }
  }

  async function toShopping() {
    setSaving(true)
    const { data, error } = await supabase.rpc('add_ingredients_to_shopping', { p_recipe_ids: [form.id], p_factor: 1 })
    setSaving(false)
    if (error) return toast.error(error)
    toast.success(`${data} Zutaten auf die Einkaufsliste übernommen`)
  }

  async function remove() {
    setSaving(true)
    const { error } = await supabase.from('recipes').delete().eq('id', form.id)
    setSaving(false)
    setConfirm(false)
    if (error) return toast.error(error)
    onSaved?.()
    onClose()
  }

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        size="lg"
        title={form.id ? 'Rezept bearbeiten' : 'Neues Rezept'}
        footer={<>
          {form.id && <Button variant="danger-ghost" icon={Trash2} onClick={() => setConfirm(true)}>Löschen</Button>}
          {form.id && hasModule('shopping') && <Button variant="secondary" icon={ShoppingBasket} onClick={toShopping} disabled={saving} className="mr-auto">Auf die Einkaufsliste</Button>}
          <Button variant="ghost" onClick={onClose}>Abbrechen</Button>
          <Button type="submit" form="recipe-form" loading={saving}>Speichern</Button>
        </>}
      >
        <form id="recipe-form" onSubmit={submit} className="flex flex-col gap-4">
          <Input label="Name" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <div className="grid gap-4 sm:grid-cols-[1fr_8rem_8rem]">
            <Input label="Kurzbeschreibung" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <Input label="Portionen" type="number" min={1} max={50} value={form.servings} onChange={(e) => setForm({ ...form, servings: e.target.value })} />
            <Input label="Minuten" type="number" min={0} value={form.prep_minutes} onChange={(e) => setForm({ ...form, prep_minutes: e.target.value })} />
          </div>

          <div>
            <p className="mb-2 text-sm font-medium text-ink-soft">Zutaten</p>
            <div className="flex flex-col gap-2">
              {form.ingredients.map((i) => (
                <div key={i.key} className="grid grid-cols-[4.5rem_5rem_1fr_auto] gap-2">
                  <input className="field-base px-2.5 tabular-nums" placeholder="Menge" inputMode="decimal" aria-label="Menge"
                    value={i.quantity === '' ? '' : typeof i.quantity === 'number' ? formatQty(i.quantity) : i.quantity}
                    onChange={(e) => setIng(i.key, { quantity: e.target.value })} />
                  <input className="field-base px-2.5" placeholder="Einheit" aria-label="Einheit" value={i.unit} onChange={(e) => setIng(i.key, { unit: e.target.value })} />
                  <input className="field-base" placeholder="Zutat" aria-label="Zutat" value={i.name} onChange={(e) => setIng(i.key, { name: e.target.value })} />
                  <IconButton icon={Minus} label="Zutat entfernen" onClick={() => setForm({ ...form, ingredients: form.ingredients.filter((x) => x.key !== i.key) })} />
                </div>
              ))}
            </div>
            <Button type="button" variant="ghost" size="sm" icon={Plus} className="mt-2" onClick={() => setForm({ ...form, ingredients: [...form.ingredients, blankIngredient()] })}>
              Zutat hinzufügen
            </Button>
          </div>

          <Textarea label="Zubereitung" rows={6} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })}
            hint="Ein Schritt pro Zeile." />
        </form>
      </Modal>
      <ConfirmModal open={confirm} onClose={() => setConfirm(false)} onConfirm={remove} loading={saving}
        title="Rezept löschen?" text="Einträge im Essensplan bleiben erhalten, verlieren aber die Verknüpfung." />
    </>
  )
}
