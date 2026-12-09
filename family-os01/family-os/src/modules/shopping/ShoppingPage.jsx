import { useMemo, useRef, useState } from 'react'
import { Plus, ShoppingBasket, Trash2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useMembers } from '../../context/MembersContext'
import { useToast } from '../../context/ToastContext'
import { useRealtimeQuery } from '../../hooks/useRealtimeQuery'
import { supabase } from '../../lib/supabase'
import { unwrap } from '../../lib/errors'
import { cn, formatQty, parseItemInput } from '../../lib/utils'
import {
  Avatar, Button, CheckCircle, ConfirmModal, EmptyState, ErrorState, Input, Modal, PageHeader, Select, Skeleton,
} from '../../components/ui'

export const CATEGORIES = ['Obst & Gemüse', 'Backwaren', 'Kühlregal', 'Fleisch & Fisch', 'Vorrat', 'Getränke', 'Tiefkühl', 'Drogerie', 'Haushalt', 'Aus dem Essensplan', 'Sonstiges']

const fetchItems = () => supabase.from('shopping_items').select('*').order('created_at', { ascending: true })

export default function ShoppingPage() {
  const { profile } = useAuth()
  const { byId } = useMembers()
  const toast = useToast()
  const inputRef = useRef()
  const [text, setText] = useState('')
  const [category, setCategory] = useState('Sonstiges')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [busy, setBusy] = useState(false)

  const { data, setData, loading, error, reload } = useRealtimeQuery(fetchItems, {
    tables: ['shopping_items'],
    filter: `family_id=eq.${profile.family_id}`,
  })
  const items = data ?? []

  const { open, done, groups } = useMemo(() => {
    const open = items.filter((i) => !i.checked)
    const done = items.filter((i) => i.checked).sort((a, b) => (b.checked_at ?? '').localeCompare(a.checked_at ?? ''))
    const groups = CATEGORIES.map((c) => [c, open.filter((i) => i.category === c)])
      .concat([[null, open.filter((i) => !CATEGORIES.includes(i.category))]])
      .filter(([, list]) => list.length)
    return { open, done, groups }
  }, [items])

  async function add(e) {
    e.preventDefault()
    if (!text.trim()) return
    const parsed = parseItemInput(text)
    setAdding(true)
    try {
      const row = unwrap(await supabase.from('shopping_items').insert({ ...parsed, category }).select().single())
      setData((prev) => (prev?.some((i) => i.id === row.id) ? prev : [...(prev ?? []), row]))
      setText('')
      inputRef.current?.focus()
    } catch (err) {
      toast.error(err)
    } finally {
      setAdding(false)
    }
  }

  async function toggle(item) {
    const checked = !item.checked
    setData((prev) => prev.map((i) => (i.id === item.id ? { ...i, checked, checked_by: checked ? profile.id : null, checked_at: checked ? new Date().toISOString() : null } : i)))
    const { error } = await supabase.from('shopping_items').update({ checked }).eq('id', item.id)
    if (error) { toast.error(error); reload() }
  }

  async function saveEdit(e) {
    e.preventDefault()
    if (!editing.name.trim()) return toast.error('Bitte gib einen Namen ein.')
    setBusy(true)
    const { error } = await supabase.from('shopping_items').update({
      name: editing.name.trim(),
      quantity: editing.quantity === '' || editing.quantity == null ? null : Number(String(editing.quantity).replace(',', '.')),
      unit: editing.unit?.trim() || null,
      category: editing.category,
      note: editing.note?.trim() || null,
    }).eq('id', editing.id)
    setBusy(false)
    if (error) return toast.error(error)
    setEditing(null)
    reload()
  }

  async function removeItem(id) {
    setBusy(true)
    const { error } = await supabase.from('shopping_items').delete().eq('id', id)
    setBusy(false)
    if (error) return toast.error(error)
    setEditing(null)
    setData((prev) => prev.filter((i) => i.id !== id))
  }

  async function clearDone() {
    setBusy(true)
    const { error } = await supabase.from('shopping_items').delete().in('id', done.map((i) => i.id))
    setBusy(false)
    setConfirmClear(false)
    if (error) return toast.error(error)
    toast.success(`${done.length} erledigte Einträge entfernt`)
    reload()
  }

  const renderRow = (item) => {
    const who = byId[item.checked ? item.checked_by : item.added_by]
    return (
      <li key={item.id} className="group flex items-center gap-3 px-4 py-2.5 sm:px-5">
        <CheckCircle checked={item.checked} color={byId[item.added_by]?.color} onChange={() => toggle(item)} label={`${item.name} abhaken`} />
        <button onClick={() => setEditing({ ...item, quantity: item.quantity ?? '' })} className="flex min-w-0 flex-1 items-baseline gap-2 text-left">
          <span className={cn('truncate text-[0.9375rem]', item.checked && 'text-ink-faint line-through')}>{item.name}</span>
          {item.quantity != null && (
            <span className="shrink-0 text-sm tabular-nums text-ink-muted">{formatQty(item.quantity)} {item.unit}</span>
          )}
          {item.note && <span className="truncate text-xs text-ink-faint">{item.note}</span>}
        </button>
        {who && <Avatar member={who} size={22} />}
      </li>
    )
  }

  return (
    <>
      <PageHeader
        title="Einkaufsliste"
        description={loading ? ' ' : `${open.length} offen · Alle sehen Änderungen in Echtzeit.`}
      />

      <form onSubmit={add} className="panel mb-6 flex flex-col gap-2 p-2 sm:flex-row sm:items-center">
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="z. B. 2 kg Kartoffeln"
          aria-label="Neuer Eintrag"
          className="min-w-0 flex-1 rounded-xl bg-transparent px-3 py-2.5 text-base placeholder:text-ink-faint focus:outline-none"
        />
        <div className="flex gap-2">
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Kategorie"
            className="field-base h-10 min-w-0 flex-1 py-0 text-sm sm:w-44">
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <Button type="submit" icon={Plus} loading={adding} disabled={!text.trim()}>Hinzufügen</Button>
        </div>
      </form>

      {loading ? (
        <div className="panel space-y-3 p-5">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-9" />)}</div>
      ) : error ? (
        <div className="panel"><ErrorState error={error} onRetry={reload} /></div>
      ) : items.length === 0 ? (
        <div className="panel"><EmptyState icon={ShoppingBasket} title="Die Liste ist leer" text="Füge oben hinzu, was fehlt – oder übernimm Zutaten aus dem Essensplaner." /></div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_20rem] lg:items-start">
          <div className="flex flex-col gap-4">
            {groups.length === 0 && (
              <div className="panel"><EmptyState icon={ShoppingBasket} title="Alles im Korb" text="Es ist nichts mehr offen." /></div>
            )}
            {groups.map(([cat, list]) => (
              <section key={cat ?? 'other'} className="panel overflow-hidden">
                <h2 className="flex items-center justify-between border-b border-line px-5 py-2.5 font-sans text-sm font-semibold text-ink-soft">
                  {cat ?? 'Weitere'} <span className="font-normal text-ink-faint">{list.length}</span>
                </h2>
                <ul className="divide-y divide-line">{list.map(renderRow)}</ul>
              </section>
            ))}
          </div>

          {done.length > 0 && (
            <section className="panel overflow-hidden bg-surface/60">
              <div className="flex items-center justify-between border-b border-line px-5 py-2">
                <h2 className="font-sans text-sm font-semibold text-ink-soft">Im Korb ({done.length})</h2>
                <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setConfirmClear(true)}>Leeren</Button>
              </div>
              <ul className="divide-y divide-line">{done.map(renderRow)}</ul>
            </section>
          )}
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Eintrag bearbeiten"
        size="sm"
        footer={<>
          <Button variant="danger-ghost" icon={Trash2} className="mr-auto" onClick={() => removeItem(editing.id)}>Löschen</Button>
          <Button variant="ghost" onClick={() => setEditing(null)}>Abbrechen</Button>
          <Button type="submit" form="item-form" loading={busy}>Speichern</Button>
        </>}
      >
        {editing && (
          <form id="item-form" onSubmit={saveEdit} className="flex flex-col gap-4">
            <Input label="Produkt" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Menge" inputMode="decimal" value={editing.quantity} onChange={(e) => setEditing({ ...editing, quantity: e.target.value })} />
              <Input label="Einheit" value={editing.unit ?? ''} onChange={(e) => setEditing({ ...editing, unit: e.target.value })} placeholder="g, l, Stück" />
            </div>
            <Select label="Kategorie" value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
              {[...new Set([...CATEGORIES, editing.category])].map((c) => <option key={c}>{c}</option>)}
            </Select>
            <Input label="Notiz" value={editing.note ?? ''} onChange={(e) => setEditing({ ...editing, note: e.target.value })} placeholder="z. B. Bio, die große Packung" />
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={clearDone}
        loading={busy}
        title="Abgehakte Einträge entfernen?"
        text={`${done.length} Einträge werden von der Liste gelöscht.`}
        confirmLabel="Entfernen"
      />
    </>
  )
}
