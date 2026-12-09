import { addDays } from 'date-fns'
import { toISODate } from '../../lib/utils'

// Beispielwoche, solange kein Untis-Konto verbunden ist.
const SLOTS = [['08:00', '08:45'], ['08:50', '09:35'], ['09:55', '10:40'], ['10:45', '11:30'], ['11:50', '12:35'], ['12:40', '13:25']]
const WEEK = [
  ['D', 'D', 'M', 'E', 'BIO', 'SP'],
  ['M', 'GE', 'E', 'KU', 'KU', null],
  ['PH', 'D', 'M', 'M', 'ETH', 'MU'],
  ['E', 'E', 'CH', 'GEO', 'SP', 'SP'],
  ['M', 'D', 'BIO', 'INF', null, null],
]
const NAMES = { D: 'Deutsch', M: 'Mathematik', E: 'Englisch', BIO: 'Biologie', SP: 'Sport', GE: 'Geschichte', KU: 'Kunst', PH: 'Physik', ETH: 'Ethik', MU: 'Musik', CH: 'Chemie', GEO: 'Erdkunde', INF: 'Informatik' }
const ROOMS = { SP: 'Halle 2', KU: 'K1', PH: 'N3', CH: 'N1', INF: 'PC2', MU: 'M1' }

export function demoWeek(monday) {
  const lessons = []
  WEEK.forEach((day, d) => day.forEach((su, i) => {
    if (!su) return
    lessons.push({
      id: `${d}-${i}`, date: toISODate(addDays(monday, d)), start: SLOTS[i][0], end: SLOTS[i][1],
      subject: su, subjectLong: NAMES[su], room: ROOMS[su] ?? `A${102 + d}`, teacher: ['SCH', 'MÜL', 'KAY', 'BRA', 'WEI'][(d + i) % 5],
      status: d === 2 && i === 4 ? 'cancelled' : d === 3 && i === 2 ? 'changed' : 'normal',
      info: d === 2 && i === 4 ? 'Entfällt' : d === 3 && i === 2 ? 'Vertretung, Raum N2' : '',
    })
  }))
  return lessons
}
