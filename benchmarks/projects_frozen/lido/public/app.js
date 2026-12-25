const $ = id => document.getElementById(id)
const form = $('form')

const km = metres => (metres / 1000).toLocaleString('en-GB', { maximumFractionDigits: 1 }) + ' km'
const nice = day => new Date(day + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

const say = (text, isWrong = false) => {
  $('said').textContent = text
  $('said').classList.toggle('wrong', isWrong)
}

const ask = async (path, options) => {
  const res = await fetch(path, options)
  const body = await res.json()
  if (!res.ok) throw new Error(body.error)
  return body
}

const lane = (l, longest) => {
  const li = document.createElement('li')
  li.className = 'lane'
  // A full lane is the longest of the week, and never under 2 km: a first short swim does not fill it
  li.style.setProperty('--far', (100 * l.metres) / Math.max(longest, 2000))
  const name = document.createElement('b')
  name.textContent = l.name
  const far = document.createElement('span')
  far.textContent = l.metres ? km(l.metres) : 'dry so far'
  li.append(name, far)
  return li
}

const entry = (s, members) => {
  const li = document.createElement('li')
  const what = document.createElement('span')
  what.textContent = members.find(m => m.id === s.member)?.name + ', ' + s.metres + ' m'
  const when = document.createElement('small')
  when.textContent = nice(s.day) + ', ' + s.place
  what.append(when)
  const button = document.createElement('button')
  button.className = 'small'
  button.textContent = 'Remove'
  button.setAttribute('aria-label', 'Remove ' + what.firstChild.textContent)
  button.onclick = () => remove(s.id)
  li.append(what, button)
  return li
}

const draw = board => {
  const longest = Math.max(...board.lanes.map(l => l.metres))
  $('lanes').replaceChildren(...board.lanes.map(l => lane(l, longest)))
  $('latest').replaceChildren(...board.latest.map(s => entry(s, board.members)))
  if (!form.member.options.length) {
    form.member.append(new Option('Pick a name', ''), ...board.members.map(m => new Option(m.name, m.id)))
    form.day.value = board.today
  }
  form.day.max = board.today
}

const remove = async id => {
  const pin = prompt("The coach's PIN")
  if (pin === null) return
  try {
    draw(await ask('/api/swims/' + id, { method: 'DELETE', headers: { 'x-pin': pin } }))
    say('Removed.')
  } catch (e) {
    say(e.message, true)
  }
}

form.onsubmit = async event => {
  event.preventDefault()
  const swim = { member: form.member.value, metres: Number(form.metres.value), day: form.day.value, place: form.place.value }
  try {
    draw(await ask('/api/swims', { method: 'POST', body: JSON.stringify(swim) }))
    say('Written down: ' + km(swim.metres) + '. Well swum!')
    form.metres.value = ''
  } catch (e) {
    say(e.message, true)
  }
}

ask('/api/board').then(draw, () => say('The lanes could not be read. Is the server running?', true))
