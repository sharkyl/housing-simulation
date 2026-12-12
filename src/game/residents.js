const names = [
  'Ari', 'Dev', 'Carmen', 'Kai', 'Lee', 'Maya', 'Eli', 'Nora', 'Drew', 'Rae',
  'Luis', 'Min', 'Jo', 'Robin', 'Sam', 'Alex', 'Imani', 'Max', 'Tess', 'Quinn',
  'June', 'Theo', 'Morgan', 'Sasha', 'Bea', 'Jules', 'Nico', 'Noor', 'Ben', 'Zoe',
]
const preferences = [
  { trait: 'Wants a quiet place to sleep', quiet: true, drive: 'fatigue', boost: 1.25 },
  { trait: 'Enjoys a long walk', drive: 'restless', boost: 1.8 },
  { trait: 'Likes to plan meals ahead', drive: 'hunger', boost: 1.45 },
  { trait: 'Prefers frequent breaks', drive: 'fatigue', boost: 1.55 },
  { trait: 'Keeps in touch with family', drive: 'contact', boost: 1.8 },
]
const coats = ['#963e31', '#264c88', '#734779', '#cf851b', '#126455', '#984962']
const skin = ['#efb689', '#b6744d', '#794634', '#d49770']

// Stable variation without storing or rerolling a whole population each month.
function sample(id, salt) {
  const value = Math.sin((id + 1) * 81.31 + salt * 47.19) * 9083
  return value - Math.floor(value)
}

export function preferenceFor(id) {
  return preferences[Math.floor(sample(id, 1) * preferences.length)]
}

export function newResident(id) {
  const preference = preferenceFor(id)
  return {
    id, name: names[id % names.length] + ' ' + String.fromCharCode(65 + Math.floor(id / names.length)) + '.',
    preference, coat: coats[id % coats.length], skin: skin[Math.floor(sample(id, 2) * skin.length)],
    hunger: sample(id, 3) * 85, fatigue: sample(id, 4) * 85,
    restless: sample(id, 6) * 85, contact: sample(id, 7) * 85,
    pace: 0.8 + sample(id, 8) * 0.5, activity: 'walk', remaining: 0,
  }
}

export const activities = {
  eat: ['Eating', 'I’m hungry. Time for something to eat.'],
  sit: ['Sitting', 'My feet could use a break.'],
  sleep: ['Sleeping', 'I need a few hours of sleep.'],
  call: ['Making a call', 'Checking in with someone close.'],
  walk: ['Walking', 'A walk helps me clear my head.'],
}

export function stepResident(person) {
  const { activity, preference } = person
  const p = { ...person, remaining: person.remaining - 1 }
  p.hunger += activity === 'eat' ? -26 : 4 * p.pace
  p.fatigue += activity === 'sleep' ? -23 : activity === 'sit' ? -9 : activity === 'walk' ? 8 : 3
  p.restless += activity === 'walk' ? -22 : 5 * p.pace
  p.contact += activity === 'call' ? -25 : 4
  const drives = ['hunger', 'fatigue', 'restless', 'contact']
  for (const key of drives) p[key] = Math.max(0, Math.min(100, p[key]))
  if (p.remaining > 0) return p

  const score = key => p[key] * (preference.drive === key ? preference.boost : 1)
  const need = drives.reduce((best, key) => score(key) > score(best) ? key : best)
  const choices = { hunger: 'eat', fatigue: p.fatigue > 67 ? 'sleep' : 'sit', restless: 'walk', contact: 'call' }
  p.activity = choices[need]
  p.remaining = 4 + (p.id % 2)
  return p
}

// Stagger routines so the district is already active on the first frame.
export function arrive(id) {
  let person = newResident(id)
  for (let n = 0; n <= id % 17; n++) person = stepResident(person)
  return person
}
