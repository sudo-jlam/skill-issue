// Everything about swims that can be worked out without a server or a page. Days are "YYYY-MM-DD", distances metres.

export const PLACES = ['pool', 'lake']
export const LONGEST = 30000

const DAY = 24 * 60 * 60 * 1000

export const dayOf = date => {
  const pad = n => String(n).padStart(2, '0')
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
}

const isDay = text => /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text)) && new Date(text).toISOString().startsWith(text)

// The Monday of the week a day is in
export const weekStart = day => {
  const date = new Date(day + 'T12:00:00Z')
  const back = (date.getUTCDay() + 6) % 7
  return new Date(date.getTime() - back * DAY).toISOString().slice(0, 10)
}

// What is wrong with a swim, in words for the person who typed it; empty when it is fine
export const problem = (swim, members, today) => {
  if (!members.some(m => m.id === swim.member)) return 'Pick who swam.'
  if (!Number.isInteger(swim.metres) || swim.metres <= 0) return 'Write the distance in whole metres, such as 800.'
  if (swim.metres > LONGEST) return 'That is more than 30 km. Is there a zero too many?'
  if (!PLACES.includes(swim.place)) return 'Pick the pool or the lake.'
  if (!isDay(swim.day ?? '')) return 'Pick the day of the swim.'
  if (swim.day > today) return 'That day is still to come.'
  return ''
}

// One lane per member, for the week of `today`, the longest distance first
export const lanes = (swims, members, today) => {
  const from = weekStart(today)
  return members
    .map(m => {
      const own = swims.filter(s => s.member === m.id && s.day >= from && s.day <= today)
      return { ...m, metres: own.reduce((sum, s) => sum + s.metres, 0), swims: own.length }
    })
    .sort((a, b) => b.metres - a.metres || a.name.localeCompare(b.name))
}

export const latest = (swims, count = 8) => [...swims].sort((a, b) => b.day.localeCompare(a.day) || b.id - a.id).slice(0, count)

export const nextId = swims => swims.reduce((max, s) => Math.max(max, s.id), 0) + 1
