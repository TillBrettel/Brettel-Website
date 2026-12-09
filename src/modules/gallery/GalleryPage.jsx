import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, FolderPlus, Images, Play, Trash2, Upload } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useMembers } from '../../context/MembersContext'
import { useToast } from '../../context/ToastContext'
import { useRealtimeQuery } from '../../hooks/useRealtimeQuery'
import { supabase } from '../../lib/supabase'
import { cn, fmt } from '../../lib/utils'
import {
  Avatar, Button, ConfirmModal, EmptyState, ErrorState, IconButton, Input, Modal, PageHeader, Select, Skeleton,
} from '../../components/ui'

const MAX_BYTES = 100 * 1024 * 1024
const fetchMedia = () => supabase.from('media').select('*').order('created_at', { ascending: false }).limit(300)
const fetchAlbums = () => supabase.from('albums').select('*').order('created_at', { ascending: false })

/** Signierte URLs für private Dateien, gebündelt angefragt und zwischengespeichert */
function useSignedUrls(paths) {
  const [urls, setUrls] = useState({})
  const key = paths.join('|')
  useEffect(() => {
    const missing = paths.filter((p) => !urls[p])
    if (!missing.length) return
    supabase.storage.from('family-media').createSignedUrls(missing, 60 * 60).then(({ data }) => {
      if (data) setUrls((u) => ({ ...u, ...Object.fromEntries(data.filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl])) }))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return urls
}

export default function GalleryPage() {
  const { profile, isHost } = useAuth()
  const { byId } = useMembers()
  const toast = useToast()
  const fileRef = useRef()
  const [album, setAlbum] = useState('all')
  const [upload, setUpload] = useState(null) // { done, total }
  const [viewer, setViewer] = useState(null) // Index
  const [albumModal, setAlbumModal] = useState(false)
  const [albumTitle, setAlbumTitle] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const filter = `family_id=eq.${profile.family_id}`

  const media = useRealtimeQuery(fetchMedia, { tables: ['media'], filter })
  const albums = useRealtimeQuery(fetchAlbums, { tables: [], deps: [] })

  const items = useMemo(() => (media.data ?? []).filter((m) => album === 'all' || m.album_id === album), [media.data, album])
  const urls = useSignedUrls(items.map((m) => m.storage_path))
  const current = viewer != null ? items[viewer] : null

  async function handleFiles(files) {
    const list = [...files].filter((f) => /^(image|video)\//.test(f.type))
    if (!list.length) return toast.error('Bitte wähle Bilder oder Videos aus.')
    const tooBig = list.filter((f) => f.size > MAX_BYTES)
    if (tooBig.length) toast.error(`${tooBig.length} Datei(en) sind größer als 100 MB und werden übersprungen.`)
    const ok = list.filter((f) => f.size <= MAX_BYTES)
    setUpload({ done: 0, total: ok.length })
    let failed = 0
    for (const file of ok) {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'bin'
      const path = `${profile.family_id}/${crypto.randomUUID()}.${ext}`
      const { error: upErr } = await supabase.storage.from('family-media').upload(path, file, { contentType: file.type, upsert: false })
      if (upErr) { failed++; setUpload((u) => ({ ...u, done: u.done + 1 })); continue }
      const { error } = await supabase.from('media').insert({
        storage_path: path, media_type: file.type.startsWith('video') ? 'video' : 'image',
        mime_type: file.type, size_bytes: file.size, album_id: album === 'all' ? null : album,
      })
      if (error) { failed++; await supabase.storage.from('family-media').remove([path]) }
      setUpload((u) => ({ ...u, done: u.done + 1 }))
    }
    setUpload(null)
    if (failed) toast.error(`${failed} Datei(en) konnten nicht hochgeladen werden.`)
    else toast.success(`${ok.length} Datei(en) hochgeladen`)
    media.reload()
  }

  async function createAlbum(e) {
    e.preventDefault()
    if (!albumTitle.trim()) return
    const { data, error } = await supabase.from('albums').insert({ title: albumTitle.trim() }).select().single()
    if (error) return toast.error(error)
    setAlbumModal(false)
    setAlbumTitle('')
    await albums.reload()
    setAlbum(data.id)
  }

  async function updateCurrent(patch) {
    const { error } = await supabase.from('media').update(patch).eq('id', current.id)
    if (error) return toast.error(error)
    media.reload()
  }

  async function removeCurrent() {
    setBusy(true)
    const { error } = await supabase.from('media').delete().eq('id', current.id)
    if (!error) await supabase.storage.from('family-media').remove([current.storage_path])
    setBusy(false)
    setConfirm(false)
    if (error) return toast.error(error)
    setViewer(null)
    toast.success('Gelöscht')
    media.reload()
  }

  const canEdit = current && (current.uploaded_by === profile.id || isHost)

  return (
    <>
      <PageHeader
        title="Galerie"
        description="Fotos und Videos der Familie – privat gespeichert, nur für euch sichtbar."
        actions={<>
          <Button variant="secondary" icon={FolderPlus} onClick={() => setAlbumModal(true)}>Album</Button>
          <Button icon={Upload} loading={Boolean(upload)} onClick={() => fileRef.current?.click()}>
            {upload ? `${upload.done}/${upload.total}` : 'Hochladen'}
          </Button>
          <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { handleFiles(e.target.files); e.target.value = '' }} />
        </>}
      />

      <div className="mb-5 flex gap-2 overflow-x-auto pb-1 scroll-thin">
        {[{ id: 'all', title: 'Alle' }, ...(albums.data ?? [])].map((a) => (
          <button key={a.id} onClick={() => setAlbum(a.id)}
            className={cn('shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
              album === a.id ? 'btn-gold' : 'bg-veil/[0.03] text-ink-soft ring-1 ring-line-strong hover:ring-pine-400')}>
            {a.title}
          </button>
        ))}
      </div>

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); handleFiles(e.dataTransfer.files) }}
      >
        {media.loading ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="aspect-square rounded-xl" />)}</div>
        ) : media.error ? (
          <div className="panel"><ErrorState error={media.error} onRetry={media.reload} /></div>
        ) : items.length === 0 ? (
          <div className="panel border-dashed">
            <EmptyState icon={Images} title="Noch keine Fotos" text="Zieh Bilder oder Videos hierher oder lade sie über den Button hoch."
              action={<Button icon={Upload} onClick={() => fileRef.current?.click()}>Dateien auswählen</Button>} />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {items.map((m, i) => (
              <button key={m.id} onClick={() => setViewer(i)} className="group relative aspect-square overflow-hidden rounded-xl bg-line focus-visible:ring-offset-0">
                {urls[m.storage_path] && (m.media_type === 'video'
                  ? <video src={urls[m.storage_path]} className="h-full w-full object-cover" muted preload="metadata" />
                  : <img src={urls[m.storage_path]} alt={m.caption ?? ''} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />)}
                {m.media_type === 'video' && <span className="absolute inset-0 flex items-center justify-center"><span className="rounded-full bg-black/60 p-2.5 text-[#EFE7D6]"><Play className="h-5 w-5" /></span></span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox */}
      <Modal open={Boolean(current)} onClose={() => setViewer(null)} size="xl" title={current?.caption || (current && fmt(current.created_at, 'd. MMMM yyyy'))}
        footer={current && <>
          <span className="mr-auto flex items-center gap-2 text-sm text-ink-muted">
            <Avatar member={byId[current.uploaded_by]} size={24} /> {byId[current.uploaded_by]?.display_name} · {fmt(current.created_at, 'd. MMM yyyy, HH:mm')}
          </span>
          {canEdit && <Button variant="danger-ghost" icon={Trash2} onClick={() => setConfirm(true)}>Löschen</Button>}
        </>}
      >
        {current && (
          <div className="flex flex-col gap-4">
            <div className="relative flex items-center justify-center rounded-xl bg-night">
              {current.media_type === 'video'
                ? <video src={urls[current.storage_path]} controls className="max-h-[60vh] w-full" />
                : <img src={urls[current.storage_path]} alt={current.caption ?? ''} className="max-h-[60vh] object-contain" />}
              {viewer > 0 && <IconButton icon={ChevronLeft} label="Vorheriges" onClick={() => setViewer(viewer - 1)} className="absolute left-2 bg-black/60 text-[#EFE7D6] hover:bg-black/80" />}
              {viewer < items.length - 1 && <IconButton icon={ChevronRight} label="Nächstes" onClick={() => setViewer(viewer + 1)} className="absolute right-2 bg-black/60 text-[#EFE7D6] hover:bg-black/80" />}
            </div>
            {canEdit && (
              <div className="grid gap-3 sm:grid-cols-[1fr_14rem]">
                <Input key={current.id} label="Beschreibung" defaultValue={current.caption ?? ''} placeholder="Was ist auf dem Bild?"
                  onBlur={(e) => e.target.value !== (current.caption ?? '') && updateCurrent({ caption: e.target.value.trim() || null })} />
                <Select label="Album" value={current.album_id ?? ''} onChange={(e) => updateCurrent({ album_id: e.target.value || null })}>
                  <option value="">Kein Album</option>
                  {(albums.data ?? []).map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
                </Select>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal open={albumModal} onClose={() => setAlbumModal(false)} title="Neues Album" size="sm"
        footer={<><Button variant="ghost" onClick={() => setAlbumModal(false)}>Abbrechen</Button><Button type="submit" form="album-form">Anlegen</Button></>}>
        <form id="album-form" onSubmit={createAlbum}>
          <Input label="Name" value={albumTitle} onChange={(e) => setAlbumTitle(e.target.value)} placeholder="z. B. Sommer an der Ostsee" />
        </form>
      </Modal>

      <ConfirmModal open={confirm} onClose={() => setConfirm(false)} onConfirm={removeCurrent} loading={busy}
        title="Datei löschen?" text="Das Foto bzw. Video wird für alle unwiderruflich entfernt." />
    </>
  )
}
