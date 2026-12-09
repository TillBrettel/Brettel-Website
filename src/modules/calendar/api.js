import { supabase } from '../../lib/supabase'
import { toISODate } from '../../lib/utils'

export const fetchEvents = (from, to) =>
  supabase
    .from('events')
    .select('*')
    .lt('start_at', to.toISOString())
    .gte('end_at', from.toISOString())
    .order('start_at')

export const fetchAbsences = (from, to) =>
  supabase
    .from('absences')
    .select('*')
    .lte('start_date', toISODate(to))
    .gte('end_date', toISODate(from))
    .order('start_date')

export const ABSENCE_TYPES = {
  vacation: 'Urlaub',
  trip: 'Reise',
  business: 'Dienstreise',
  school: 'Schulfahrt',
  sick: 'Krank',
  other: 'Sonstiges',
}
