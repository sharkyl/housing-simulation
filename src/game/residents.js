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

// UCSF CASPEH, California adults (2023), figures 2 & 4 and chapters 1 & 3.
// Shuffle each measure separately, preserving the reported marginal shares
// per 100 residents and approximating them within the first 34. Within-band
// ages, social style, mood and coping strategies are fictional game details.
function strata(salt) {
  // Distribute quantiles across three cohorts before shuffling each cohort.
  return [0,1,2].flatMap(offset=>Array.from({length:offset?33:34},(_,n)=>3*n+offset)
    .sort((a,b)=>sample(a,salt)-sample(b,salt)))
}
const ageRanks=strata(19), genderRanks=strata(20), symptomRanks=strata(21), useRanks=strata(22)
export function demographics(id) {
  const i=id%100
  const rank=ageRanks[i], sex=genderRanks[i]
  const [min,span]=rank<4?[18,7]:rank<56?[25,25]:[50,30]
  return {
    age:min+Math.floor(sample(id,23)*span),
    gender:sex<69?'Man':sex<99?'Woman':['Nonbinary','Trans man','Trans woman'][Math.floor(sample(id,24)*3)],
    symptoms:symptomRanks[i]<66,
    substance:useRanks[i]<24,
    social:['company','quiet','flexible'][Math.floor(sample(id,25)*3)],
  }
}

export function preferenceFor(id) {
  return preferences[Math.floor(sample(id, 1) * preferences.length)]
}

export function newResident(id) {
  const preference = preferenceFor(id)
  return {
    id, name: names[id % names.length] + ' ' + String.fromCharCode(65 + Math.floor(id / names.length)) + '.',
    ...demographics(id), stress:20+sample(id,26)*48, preference, coat: coats[id % coats.length], skin: skin[Math.floor(sample(id, 2) * skin.length)],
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

export function feeling(person) {
  if (person.activity==='sleep' && !person.walking) return 'Resting'
  if (person.stress>68) return 'Overwhelmed'
  if (person.fatigue>80) return 'Exhausted'
  if (person.hunger>78) return 'Hungry'
  if (person.contact>68) return 'Missing familiar faces'
  return person.stress<32?'Feeling settled':'Taking things day by day'
}

export function support(person) {
  if(person.substance && person.symptoms) return 'Substance use has been causing problems. Would welcome a peer to talk to about that and mental health.'
  if(person.substance) return 'Substance use has been causing problems. Wants to talk through options with a peer.'
  if(person.symptoms) return person.id%2?'Has been feeling anxious. A familiar face helps.':'Has been feeling low lately. Would like someone to check in.'
  return ''
}

export function stepResident(person, outreach=false, company=false) {
  const { activity, preference } = person
  const p = { ...person, remaining: person.remaining - 1 }
  const relief=activity==='sleep'?7:activity==='call'?5:activity==='sit'?3:0
  const pressure=(p.hunger>70?2:0)+(p.fatigue>75?2:0)+(p.symptoms?1:0)
  p.stress=Math.max(0,Math.min(100,p.stress+pressure-relief-(outreach?3:0)-(company?3:0)))
  p.hunger += activity === 'eat' ? -26 : 4 * p.pace
  p.fatigue += activity === 'sleep' ? -23 : activity === 'sit' ? -9 : activity === 'walk' ? 8 : 3
  p.restless += activity === 'walk' ? -22 : 5 * p.pace
  p.contact += activity === 'call' ? -25 : company ? -14 : p.social==='company'?6:4
  const drives = ['hunger', 'fatigue', 'restless', 'contact']
  for (const key of drives) p[key] = Math.max(0, Math.min(100, p[key]))
  if (p.remaining > 0) return p

  // Some people reach out under stress, others take a quiet break.
  const cope=p.social==='quiet'?'fatigue':'contact'
  const score = key => p[key] * (preference.drive === key ? preference.boost : 1)
    + (key===cope && p.stress>58 ? 20:0) + (key==='contact' && p.substance && p.stress>48?12:0)
  const need = drives.reduce((best, key) => score(key) > score(best) ? key : best)
  const choices = { hunger: 'eat', fatigue: p.fatigue >= 95 ? 'sleep' : 'sit', restless: 'walk', contact: 'call' }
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
