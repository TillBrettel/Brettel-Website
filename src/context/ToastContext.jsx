import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { CheckCircle2, AlertCircle, X } from 'lucide-react'
import { errorMessage } from '../lib/errors'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  const push = useCallback((type, message) => {
    const id = crypto.randomUUID()
    setToasts((t) => [...t.slice(-3), { id, type, message }])
    setTimeout(() => dismiss(id), type === 'error' ? 6000 : 3200)
  }, [dismiss])

  const api = useMemo(() => ({
    success: (m) => push('success', m),
    error: (e) => push('error', typeof e === 'string' ? e : errorMessage(e)),
  }), [push])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-end sm:pr-6" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto flex w-full max-w-sm animate-rise items-start gap-3 rounded-xl border border-line-strong bg-surface px-4 py-3 text-sm text-ink shadow-pop">
            {t.type === 'error'
              ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F3A49B]" />
              : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-pine-500" />}
            <p className="flex-1 leading-5">{t.message}</p>
            <button onClick={() => dismiss(t.id)} className="text-ink-muted hover:text-ink" aria-label="Hinweis schließen">
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
