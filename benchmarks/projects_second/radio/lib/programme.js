// The programme, worked out without a server or a page. Days are 0 (Sunday) to 6, times "HH:MM".

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const LONGEST_NOTE = 120

export const minutesOf = time => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

const passesMidnight = show => minutesOf(show.to) <= minutesOf(show.from)

// The shows that start on a day, the earliest first
export const showsOf = (shows, day) =>
  shows.filter(s => s.days.includes(day)).sort((a, b) => minutesOf(a.from) - minutesOf(b.from))

// The show on air at a minute of a day; one that passes midnight goes on into the next day
export const onAir = (shows, day, minute) => {
  const before = (day + 6) % 7
  return shows.find(s => {
    const from = minutesOf(s.from)
    const to = minutesOf(s.to)
    if (!passesMidnight(s)) return s.days.includes(day) && minute >= from && minute < to
    return (s.days.includes(day) && minute >= from) || (s.days.includes(before) && minute < to)
  })
}

// The next show to start, today or on one of the days after it
export const nextUp = (shows, day, minute) => {
  for (let ahead = 0; ahead <= 7; ahead++) {
    const that = (day + ahead) % 7
    const show = showsOf(shows, that).find(s => ahead > 0 || minutesOf(s.from) > minute)
    if (show) return { show, day: that }
  }
}

// What is wrong with a note, in words for the presenter; empty when it is fine. An empty note takes the old one away.
export const noteProblem = note => {
  if (typeof note !== 'string') return 'Write the note as text.'
  if (note.trim().length > LONGEST_NOTE) return 'Keep the note under ' + LONGEST_NOTE + ' characters.'
  return ''
}
