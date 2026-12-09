import { lazy } from 'react'
import {
  LayoutGrid, CalendarDays, ListChecks, ShoppingBasket, UtensilsCrossed,
  GraduationCap, Plane, Images, Users,
} from 'lucide-react'

// Zentrale Modul-Registry. Der `key` entspricht public.modules.key in der Datenbank.
// Ein neues Modul = Eintrag hier + Zeile in public.modules + eigene RLS-Policies.
export const MODULES = [
  { key: 'dashboard', label: 'Übersicht',     path: '/',              icon: LayoutGrid,      component: lazy(() => import('../modules/dashboard/DashboardPage.jsx')) },
  { key: 'calendar',  label: 'Kalender',      path: '/kalender',      icon: CalendarDays,    component: lazy(() => import('../modules/calendar/CalendarPage.jsx')) },
  { key: 'tasks',     label: 'Aufgaben',      path: '/aufgaben',      icon: ListChecks,      component: lazy(() => import('../modules/tasks/TasksPage.jsx')) },
  { key: 'shopping',  label: 'Einkaufsliste', path: '/einkauf',       icon: ShoppingBasket,  component: lazy(() => import('../modules/shopping/ShoppingPage.jsx')) },
  { key: 'meals',     label: 'Essensplaner',  path: '/essen',         icon: UtensilsCrossed, component: lazy(() => import('../modules/meals/MealsPage.jsx')) },
  { key: 'timetable', label: 'Stundenplan',   path: '/stundenplan',   icon: GraduationCap,   component: lazy(() => import('../modules/timetable/TimetablePage.jsx')) },
  { key: 'absences',  label: 'Abwesenheiten', path: '/abwesenheiten', icon: Plane,           component: lazy(() => import('../modules/absences/AbsencesPage.jsx')) },
  { key: 'gallery',   label: 'Galerie',       path: '/galerie',       icon: Images,          component: lazy(() => import('../modules/gallery/GalleryPage.jsx')) },
  { key: 'members',   label: 'Familie',       path: '/familie',       icon: Users,           component: lazy(() => import('../modules/members/MembersPage.jsx')) },
]

export const moduleByKey = Object.fromEntries(MODULES.map((m) => [m.key, m]))
