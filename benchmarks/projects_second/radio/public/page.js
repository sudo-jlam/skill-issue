const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const at = id => document.getElementById(id)

let programme
let day

const make = (tag, text, name) => {
  const element = document.createElement(tag)
  if (text) element.textContent = text
  if (name) element.className = name
  return element
}

const drawAir = () => {
  const show = programme.shows.find(s => s.id === programme.onAir)
  at('lamp').classList.toggle('off', !show)
  at('lamp').textContent = show ? 'On air' : 'Silence'
  at('air-name').textContent = show ? show.name : 'Nobody is in the shed'
  at('air-about').textContent = show ? show.note || show.about : 'The wind plays until the next show.'
  const next = programme.shows.find(s => s.id === programme.next?.id)
  at('air-next').textContent = next ? 'Next: ' + next.name + ', ' + (programme.next.day === programme.today ? 'today' : LONG[programme.next.day]) + ' at ' + next.from : ''
}

const drawDays = () => {
  at('days').replaceChildren(...[1, 2, 3, 4, 5, 6, 0].map(d => {
    const button = make('button', DAYS[d])
    button.type = 'button'
    button.setAttribute('aria-label', LONG[d])
    button.setAttribute('aria-pressed', d === day)
    button.addEventListener('click', () => {
      day = d
      draw()
      at('days').querySelector('[aria-pressed=true]').focus()
    })
    return button
  }))
}

const card = show => {
  const item = make('li', '', 'show')
  const text = make('div')
  text.append(make('h3', show.name), make('p', 'with ' + show.host, 'small'), make('p', show.about))
  if (show.note) text.append(make('p', show.note, 'note'))
  item.append(make('p', show.from + ' – ' + show.to, 'time'), text)
  return item
}

const draw = () => {
  drawAir()
  drawDays()
  const shows = programme.shows.filter(s => s.days.includes(day)).sort((a, b) => a.from.localeCompare(b.from))
  at('shows').replaceChildren(...shows.map(card))
}

const take = next => {
  programme = next
  day ??= next.today
  draw()
}

const form = at('note-form')
form.addEventListener('submit', async event => {
  event.preventDefault()
  const { show, note, word } = Object.fromEntries(new FormData(form))
  const res = await fetch('/api/shows/' + show + '/note', {
    method: 'PUT',
    headers: { 'x-studio-word': word },
    body: JSON.stringify({ note }),
  }).catch(() => null)
  const answer = res ? await res.json() : { error: 'The station cannot be reached.' }
  at('note-said').textContent = answer.error ?? 'Saved.'
  if (answer.error) return
  form.reset()
  take(answer)
})

const load = async () => {
  try {
    take(await (await fetch('/api/programme')).json())
  } catch {
    at('air-about').textContent = 'The station cannot be reached.'
  }
}

await load()
if (programme) form.elements.show.append(...programme.shows.map(s => new Option(s.name, s.id)))
setInterval(load, 60_000)
