// Wiederverwendbare UI-Bausteine. Bewusst schlank: Tailwind + wenige Varianten.
import { forwardRef, useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, Loader2, RotateCw, X } from 'lucide-react'
import { cn, coin, initials, tint } from '../../lib/utils'
import { errorMessage } from '../../lib/errors'

// ---------------------------------------------------------------- Button
const BTN = {
  primary: 'btn-gold font-semibold',
  secondary: 'bg-white/[0.03] text-ink border border-line-strong hover:border-pine-400 hover:bg-white/[0.06] disabled:text-ink-faint',
  ghost: 'text-ink-soft hover:bg-ink/5 active:bg-ink/10 disabled:text-ink-faint',
  danger: 'bg-danger-500 text-night font-semibold hover:brightness-110 disabled:opacity-50',
  'danger-ghost': 'text-danger-500 hover:bg-danger-50 disabled:opacity-50',
}
const SIZE = { sm: 'h-8 px-3 text-sm gap-1.5', md: 'h-10 px-4 text-[0.9375rem] gap-2', lg: 'h-12 px-5 text-base gap-2' }

export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', loading, icon: Icon, className, children, disabled, ...props }, ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex select-none items-center justify-center whitespace-nowrap rounded-xl font-medium transition-colors disabled:cursor-not-allowed',
        BTN[variant], SIZE[size], className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon ? <Icon className="h-4 w-4 shrink-0" /> : null}
      {children}
    </button>
  )
})

export function IconButton({ icon: Icon, label, className, size = 'md', ...props }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-40',
        size === 'sm' ? 'h-8 w-8' : 'h-10 w-10',
        className,
      )}
      {...props}
    >
      <Icon className="h-[18px] w-[18px]" />
    </button>
  )
}

// ---------------------------------------------------------------- Formularfelder
export function Field({ label, hint, error, children, className, htmlFor }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && <label htmlFor={htmlFor} className="text-sm font-medium text-ink-soft">{label}</label>}
      {children}
      {error ? <p className="text-sm text-danger-500">{error}</p> : hint ? <p className="text-xs text-ink-muted">{hint}</p> : null}
    </div>
  )
}

export const Input = forwardRef(function Input({ label, hint, error, className, id, ...props }, ref) {
  const autoId = useId()
  const fid = id ?? autoId
  return (
    <Field label={label} hint={hint} error={error} className={className} htmlFor={fid}>
      <input ref={ref} id={fid} className={cn('field-base', error && 'border-danger-500')} {...props} />
    </Field>
  )
})

export const Textarea = forwardRef(function Textarea({ label, hint, error, className, id, rows = 3, ...props }, ref) {
  const autoId = useId()
  const fid = id ?? autoId
  return (
    <Field label={label} hint={hint} error={error} className={className} htmlFor={fid}>
      <textarea ref={ref} id={fid} rows={rows} className="field-base resize-y" {...props} />
    </Field>
  )
})

export const Select = forwardRef(function Select({ label, hint, error, className, id, children, ...props }, ref) {
  const autoId = useId()
  const fid = id ?? autoId
  return (
    <Field label={label} hint={hint} error={error} className={className} htmlFor={fid}>
      <select ref={ref} id={fid} className="field-base appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%236A7570%22 stroke-width=%222.5%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[right_0.9rem_center] bg-no-repeat pr-9" {...props}>
        {children}
      </select>
    </Field>
  )
})

export function Toggle({ checked, onChange, disabled, label, description, size = 'md' }) {
  const sm = size === 'sm'
  return (
    <label className={cn('inline-flex items-center gap-3', disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer')}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative shrink-0 rounded-full transition-colors',
          sm ? 'h-5 w-9' : 'h-6 w-11',
          checked ? 'bg-pine-500' : 'bg-white/15',
        )}
      >
        <span className={cn(
          'absolute top-0.5 left-0.5 rounded-full bg-ink shadow transition-transform',
          sm ? 'h-4 w-4' : 'h-5 w-5',
          checked && (sm ? 'translate-x-4' : 'translate-x-5'),
        )} />
      </button>
      {(label || description) && !sm && (
        <span className="flex flex-col">
          <span className="text-sm font-medium text-ink">{label}</span>
          {description && <span className="text-xs text-ink-muted">{description}</span>}
        </span>
      )}
    </label>
  )
}

/** Runde Abhak-Fläche in Mitgliederfarbe – das wiederkehrende „Erledigt“-Element. */
export function CheckCircle({ checked, onChange, color = '#2F5D50', disabled, label }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={cn(
        'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors disabled:cursor-not-allowed disabled:opacity-40',
        !checked && 'hover:bg-ink/5',
      )}
      style={{ borderColor: color, background: checked ? color : 'transparent' }}
    >
      {checked && (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 animate-check text-night" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 8.5l3 3 6-7" />
        </svg>
      )}
    </button>
  )
}

// ---------------------------------------------------------------- Anzeige
export function Badge({ children, tone = 'neutral', className, style }) {
  const tones = {
    neutral: 'bg-ink/5 text-ink-soft',
    pine: 'bg-pine-50 text-pine-700',
    honey: 'bg-honey-100 text-honey-700',
    danger: 'bg-danger-50 text-danger-700',
    outline: 'border border-line-strong text-ink-muted',
  }
  return (
    <span style={style} className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium', tones[tone], className)}>
      {children}
    </span>
  )
}

export function Avatar({ member, size = 32, ring = false, className }) {
  const color = member?.color ?? '#9AA39F'
  const s = { width: size, height: size, fontSize: size * 0.38 }
  return (
    <span
      title={member?.display_name}
      className={cn('relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-sans font-semibold text-night', ring && 'ring-2 ring-canvas', className)}
      style={{ ...s, background: coin(color), boxShadow: 'inset 0 1px 0 rgba(255,255,255,.45), inset 0 -2px 4px rgba(0,0,0,.25), 0 2px 8px rgba(0,0,0,.4)' }}
    >
      {member?.avatar_url
        ? <img src={member.avatar_url} alt="" className="h-full w-full object-cover" />
        : initials(member?.display_name)}
    </span>
  )
}

export function AvatarStack({ members, size = 26, max = 4 }) {
  const shown = members.slice(0, max)
  return (
    <span className="flex -space-x-1.5">
      {shown.map((m) => <Avatar key={m.id} member={m} size={size} ring />)}
      {members.length > max && (
        <span className="inline-flex items-center justify-center rounded-full bg-surface text-2xs font-semibold text-ink-soft ring-2 ring-canvas" style={{ width: size, height: size }}>
          +{members.length - max}
        </span>
      )}
    </span>
  )
}

export function Spinner({ className }) {
  return <Loader2 className={cn('h-5 w-5 animate-spin text-pine-500', className)} />
}

export function LoadingBlock({ label = 'Wird geladen …', className }) {
  return (
    <div className={cn('flex items-center justify-center gap-3 py-16 text-sm text-ink-muted', className)}>
      <Spinner /> {label}
    </div>
  )
}

export function Skeleton({ className }) {
  return <div className={cn('animate-pulse rounded-lg bg-line/70', className)} />
}

export function EmptyState({ icon: Icon, title, text, action, className }) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-14 text-center', className)}>
      {Icon && (
        <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-pine-50 text-pine-600">
          <Icon className="h-6 w-6" />
        </span>
      )}
      <h3 className="font-display text-2xl font-semibold">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-sm text-ink-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry, className }) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-12 text-center', className)}>
      <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-danger-50 text-danger-500">
        <AlertTriangle className="h-5 w-5" />
      </span>
      <p className="font-medium">Laden fehlgeschlagen</p>
      <p className="mt-1 max-w-sm text-sm text-ink-muted">{errorMessage(error)}</p>
      {onRetry && <Button variant="secondary" size="sm" icon={RotateCw} className="mt-4" onClick={onRetry}>Erneut laden</Button>}
    </div>
  )
}

export function PageHeader({ title, description, actions, children }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-[2.25rem] leading-[1.05] sm:text-[2.75rem]">{title}</h1>
        {description && <p className="mt-1 text-[0.9375rem] text-ink-muted">{description}</p>}
        {children}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

export function Segmented({ value, onChange, options, className }) {
  return (
    <div className={cn('inline-flex rounded-xl bg-ink/5 p-1', className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
            value === o.value ? 'bg-pine-100 text-pine-700 ring-1 ring-line-strong' : 'text-ink-muted hover:text-ink',
          )}
        >
          {o.label}
          {o.count != null && <span className="text-xs text-ink-faint">{o.count}</span>}
        </button>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- Modal
export function Modal({ open, onClose, title, description, children, footer, size = 'md' }) {
  const ref = useRef()
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    setTimeout(() => ref.current?.querySelector('input, textarea, select')?.focus(), 30)
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [open, onClose])

  if (!open) return null
  const widths = { sm: 'sm:max-w-md', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 animate-fade-in bg-black/70 backdrop-blur-[3px]" onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn('relative flex max-h-[92vh] w-full animate-rise flex-col rounded-t-3xl border border-line-strong bg-surface shadow-pop sm:rounded-3xl', widths[size])}
      >
        <div className="flex items-start justify-between gap-4 px-6 pb-2 pt-6">
          <div>
            <h2 className="font-display text-2xl font-semibold">{title}</h2>
            {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
          </div>
          <IconButton icon={X} label="Schließen" onClick={onClose} className="-mr-2 -mt-1" />
        </div>
        <div className="scroll-thin overflow-y-auto px-6 py-4">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-6 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

export function ConfirmModal({ open, onClose, onConfirm, title, text, confirmLabel = 'Löschen', loading }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={<>
        <Button variant="ghost" onClick={onClose}>Abbrechen</Button>
        <Button variant="danger" loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
      </>}
    >
      <p className="text-[0.9375rem] text-ink-soft">{text}</p>
    </Modal>
  )
}

/** Auswahl mehrerer Mitglieder als Chips in ihrer Farbe */
export function MemberPicker({ members, value, onChange, multiple = true }) {
  const toggle = (id) => {
    if (!multiple) return onChange(id)
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id])
  }
  const isOn = (id) => (multiple ? value.includes(id) : value === id)
  return (
    <div className="flex flex-wrap gap-2">
      {members.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => toggle(m.id)}
          aria-pressed={isOn(m.id)}
          className={cn('flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm transition-colors',
            isOn(m.id) ? 'border-pine-400 text-ink' : 'border-line-strong text-ink-muted hover:border-pine-300')}
          style={isOn(m.id) ? { background: tint(m.color, 0.75) } : undefined}
        >
          <Avatar member={m} size={24} />
          {m.display_name}
        </button>
      ))}
    </div>
  )
}
