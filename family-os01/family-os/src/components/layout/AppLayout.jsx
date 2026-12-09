import { Suspense, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { LogOut, Menu, ShieldCheck, X } from 'lucide-react'
import { MODULES } from '../../lib/modules'
import { useAuth } from '../../context/AuthContext'
import { usePermissions } from '../../context/PermissionsContext'
import { useMembers } from '../../context/MembersContext'
import { Avatar, IconButton, LoadingBlock } from '../ui'
import { cn } from '../../lib/utils'

function FamilyMark({ members }) {
  // Die Familie als Farbfelder – das wiedererkennbare Zeichen der App
  const dots = members.slice(0, 6)
  return (
    <span className="grid h-9 w-9 shrink-0 grid-cols-2 gap-[3px] rounded-xl bg-pine-700 p-[7px]">
      {Array.from({ length: 4 }).map((_, i) => (
        <span key={i} className="rounded-full" style={{ background: dots[i]?.color ?? '#3C705E', opacity: dots[i] ? 1 : 0.6 }} />
      ))}
    </span>
  )
}

function NavItem({ to, icon: Icon, label, end, accent, onNavigate }) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) => cn(
        'group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[0.9375rem] transition-colors',
        isActive ? 'bg-surface font-medium text-ink shadow-sm' : 'text-ink-soft hover:bg-ink/[.04] hover:text-ink',
      )}
    >
      {({ isActive }) => (<>
        {isActive && <span className="absolute -left-3 top-2 bottom-2 w-1 rounded-r-full" style={{ background: accent }} />}
        <Icon className={cn('h-[18px] w-[18px]', isActive ? 'text-pine-600' : 'text-ink-muted group-hover:text-ink-soft')} />
        {label}
      </>)}
    </NavLink>
  )
}

function SidebarContent({ onNavigate }) {
  const { profile, family, isHost, signOut } = useAuth()
  const { hasModule } = usePermissions()
  const { activeMembers, byId } = useMembers()
  const me = byId[profile.id] ?? profile
  const visible = MODULES.filter((m) => hasModule(m.key))

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-3 pb-6 pt-1">
        <FamilyMark members={activeMembers} />
        <div className="min-w-0">
          <p className="truncate font-display text-[1.0625rem] font-semibold leading-tight">{family?.name}</p>
          <p className="text-xs text-ink-muted">{activeMembers.length} Mitglieder</p>
        </div>
      </div>

      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto scroll-thin px-0" aria-label="Module">
        {visible.map((m) => (
          <NavItem key={m.key} to={m.path} end={m.path === '/'} icon={m.icon} label={m.label} accent={me.color} onNavigate={onNavigate} />
        ))}

        {isHost && (
          <div className="mt-6 border-t border-line pt-4">
            <NavItem to="/verwaltung" icon={ShieldCheck} label="Verwaltung" accent={me.color} onNavigate={onNavigate} />
          </div>
        )}
      </nav>

      <div className="mt-4 flex items-center gap-2 rounded-2xl border border-line bg-surface p-2">
        <NavLink to="/profil" onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1 hover:bg-canvas">
          <Avatar member={me} size={34} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{me.display_name}</span>
            <span className="block text-xs text-ink-muted">{isHost ? 'Host' : me.member_type === 'child' ? 'Kind' : 'Erwachsen'}</span>
          </span>
        </NavLink>
        <IconButton icon={LogOut} label="Abmelden" size="sm" onClick={signOut} />
      </div>
    </div>
  )
}

export default function AppLayout() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const { family } = useAuth()

  useEffect(() => { setOpen(false) }, [location.pathname])

  return (
    <div className="min-h-screen lg:pl-[17rem]">
      {/* Desktop-Sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-[17rem] border-r border-line px-4 py-5 lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile Kopfzeile */}
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-canvas/85 px-3 py-2 backdrop-blur lg:hidden">
        <IconButton icon={Menu} label="Menü öffnen" onClick={() => setOpen(true)} />
        <span className="font-display text-base font-semibold">{family?.name}</span>
      </header>

      {/* Mobile Drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-ink/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[17.5rem] animate-slide-in bg-canvas px-4 py-5 shadow-pop">
            <IconButton icon={X} label="Menü schließen" onClick={() => setOpen(false)} className="absolute right-2 top-3" />
            <SidebarContent onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <main className="mx-auto w-full max-w-[1240px] px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-10">
        <Suspense fallback={<LoadingBlock />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}
