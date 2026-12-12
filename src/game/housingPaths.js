import { preferenceFor } from './residents.js'

// These are published accounts. The separate game profiles below use invented
// circumstances, timelines and preferences, never scores for the real people.
export const histories = {
  connection: {
    text: 'Darlene worried she would lose the friends she’d made at a drop-in center. After months of greetings and conversations, a tour helped her picture a life at the shelter.',
    source: 'Community Forward SF',
    url: 'https://communityforwardsf.org/updates/from-silence-to-connection-darlenes-journey-of-trust-and-transformation-at-the-drop-in-center',
  },
  dog: {
    text: 'Marisol and her daughters arrived at Clara House with Juliette, their dog. Being able to bring her meant the family could stay together.',
    source: 'Compass Family Services',
    url: 'https://www.compass-sf.org/post/joana-marisol-and-vivian-a-family-s-journey-to-stability',
  },
  application: {
    text: 'While her mother recovered from surgery, Joana got ready for school at the gym. Staff later helped the family navigate housing applications. Joana went on to work in outreach.',
    source: 'Compass Family Services',
    url: 'https://www.compass-sf.org/post/joana-marisol-and-vivian-a-family-s-journey-to-stability',
  },
  rent: {
    text: 'Martha’s family shared a rented house for 23 years. When the owner sold it, Martha had to look for another place just as she lost her job.',
    source: 'Hamilton Families',
    url: 'https://hamiltonfamilies.org/personal-stories-collection/meet-martha-the-hardest-part-of-being-homeless-is-the-shame-and-guilt-and-the-not-knowing',
  },
  belongings: {
    text: 'When Rocheall gave up her apartment, she couldn’t pay for storage. She remembers giving away her furniture and asking relatives to save a few belongings.',
    source: 'Hamilton Families',
    url: 'https://hamiltonfamilies.org/personal-stories-collection/hear-from-rocheall-im-a-san-francisco-native-its-the-city-i-love-but-for-me-theres-no-place-in-san-francisco',
  },
  car: {
    text: 'Elizabeth described alternating nights in the car with hotel stays so her family could shower, get ready and save a little money.',
    source: 'Hamilton Families',
    url: 'https://hamiltonfamilies.org/personal-stories-collection/hear-from-elizabeth-you-lose-your-job-you-cant-pay-your-rent-youre-given-an-eviction-notice',
  },
}

// A null shelter threshold means a shared dorm cannot meet this person's needs.
// A housing application is a separate path, including directly from the street.
const profiles = [
  { story:'connection', shelter:2, housing:3, detail:'Has friends at the day center and wants to tour the shelter with someone familiar.' },
  { story:'rent', shelter:0, housing:0, detail:'The building sold after years in the same flat. Has references and a deposit ready.' },
  { story:'dog', shelter:null, requires:'pets', housing:1, detail:'Has a dog who’s been a companion through long nights outside. They need to stay together.' },
  { story:'application', shelter:0, housing:2, detail:'Back at work after surgery. Needs help getting pay records and completing an application.' },
  { story:'car', shelter:0, housing:0, detail:'Has been sleeping in a borrowed car between shifts. A room would mean a full night’s rest.' },
  { story:'belongings', shelter:2, privateRoom:true, housing:2, detail:'Worries about losing the last boxes from home. A room with a lock or help finding storage would make a difference.' },
  { story:'connection', shelter:2, privateRoom:true, housing:2, detail:'Sleeps better alone. Would try a shared room after getting to know the staff.' },
  { story:'application', shelter:0, housing:0, detail:'Has a completed application and hopes to live close to family again.' },
  { story:'car', shelter:null, requires:'allDay', housing:0, detail:'Works nights. By the time the shift ends, most shelters are closing for the day.' },
  { story:'rent', shelter:0, housing:1, detail:'Lost a lease after hours were cut. Needs help tracking down a former landlord.' },
]

export function profile(id) {
  const base = profiles[(id * 7 + 4) % profiles.length]
  // Some neighbors want an extra visit before trying a shared space.
  if (base.shelter > 0 && preferenceFor(id).quiet) {
    return {...base, shelter:base.shelter+1}
  }
  return base
}
export const canMove = person => person.visits >= profile(person.id).housing
export function acceptsBed(person, features = []) {
  const path = profile(person.id)
  if (path.requires) return features.includes(path.requires)
  return person.visits >= path.shelter || (features.includes('private') && !!path.privateRoom)
}
export const needsSupport = person => !canMove(person) ||
  (!person.sheltered && !profile(person.id).requires && !acceptsBed(person))

export function assignBeds(roster, shelters) {
  // Prefer less specialized beds. If a site is full, look for a chain of
  // transfers that keeps everyone indoors while freeing a compatible bed.
  const sites = shelters.map(site => ({...site, occupants:[]}))
    .sort((a,b) => a.features.length - b.features.length)
  function place(person, seen) {
    const options = sites.filter(site => !seen.has(site) &&
      (acceptsBed(person, site.features) || (person.legacyBed && person.shelterId === site.id)))
    const free = options.find(site => site.occupants.length < site.beds)
    if (free) {
      free.occupants.push(person)
      return true
    }
    for (const site of options) {
      if (seen.has(site)) continue
      seen.add(site)
      const index = site.occupants.findIndex(other => place(other, seen))
      if (index >= 0) {
        site.occupants[index] = person
        return true
      }
    }
    return false
  }
  // Current residents have priority, then the longest-waiting neighbors.
  for (const person of roster) if (person.sheltered) place(person, new Set())
  for (const person of roster) if (!person.sheltered) place(person, new Set())
  const assigned = new Map()
  for (const site of sites) for (const p of site.occupants) assigned.set(p.id, site.id)
  return roster.map(p => ({...p, sheltered:assigned.has(p.id), shelterId:assigned.get(p.id) ?? null}))
}

export function initialRoster(need, moved, shelters, legacy = false) {
  const beds = shelters.flatMap(site => Array(site.beds).fill(site.id))
  const people = Array.from({length:need}, (_, index) => {
    const id = moved + index
    const sheltered = legacy && index < beds.length
    const person = {id, visits:sheltered ? profile(id).shelter || 0 : 0, sheltered, joined:0}
    if (sheltered && !acceptsBed(person)) return {...person, legacyBed:true, shelterId:beds[index]}
    return person
  })
  return assignBeds(people, shelters)
}

export const VISITS_PER_TEAM = 8
export function outreachList(roster, teams, month, priority) {
  const active = teams.filter(t => t.type === 'outreach' && t.ready <= month).length
  // Finish ongoing visits first. A player may put one neighbor at the front.
  const rank = p => p.id === priority ? 0 : p.visits ? 1 : p.sheltered ? 3 : 2
  return roster.filter(needsSupport).sort((a,b) => rank(a) - rank(b) || a.id - b.id)
    .slice(0, active * VISITS_PER_TEAM)
}
