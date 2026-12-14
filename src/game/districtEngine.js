import { acceptsBed, assignBeds, canMove, initialRoster, needsSupport, outreachList, VISITS_PER_TEAM } from './housingPaths.js'
import { newResident } from './residents.js'

// Fictional district-scale game rules. Cash and monthly flows are in thousands of dollars.
export const TERM = 18
export const buildings = {
  shelter: { name: 'Night shelter', cost: 55, months: 1, capacity: 12, income: 3, upkeep: 9, color: '#e79c62' },
  homes: { name: 'Apartments', cost: 100, months: 3, capacity: 12, income: 8, upkeep: 5, color: '#70a8a0' },
  market: { name: 'Market hall', cost: 72, months: 2, capacity: 0, income: 14, upkeep: 4, color: '#cf887e' },
}
export const shelterOptions = {
  pets: {name:'Pet-friendly', cost:10, upkeep:1, benefit:'Keep pets with their people'},
  private: {name:'Private rooms', cost:22, upkeep:3, benefit:'Offer privacy and secure storage'},
  allDay: {name:'24-hour access', cost:16, upkeep:2, benefit:'Let night workers sleep by day'},
}
export const programs = {
  outreach: { name: 'Street outreach', cost: 16, months: 1, upkeep: 4, effect: `Visit up to ${VISITS_PER_TEAM} neighbors each month. Repeat visits build trust and help with applications.` },
  rent: { name: 'Rent assistance', cost: 18, months: 2, upkeep: 5, effect: 'Prevents up to 2 arrivals per month.' },
  work: { name: 'Workforce training', cost: 24, months: 4, upkeep: 4, effect: 'Prevents up to 3 arrivals per month with an open market, or 1 without.' },
}
const grid = ['pp.r..p','a..r..p','.a.r.a.','rrrrrrr','p..r..p','p..r..a','pp.r.pp']
export const tiles = grid.flatMap((row,y) => [...row].map((char,x) => ({
  x,y,id:y*7+x, kind: char === 'p' ? 'park' : char === 'r' || x===3 || y===3 ? 'road' : char === 'a' ? 'block' : 'lot',
  transit: x === 2 || x === 4 || y === 2 || y === 4,
})))
export const lotName = id => String.fromCharCode(65 + tiles[id].y) + (tiles[id].x + 1)
export function plan(type, id, requested = []) {
  const b = buildings[type], prime = tiles[id]?.transit
  const project = { ...b, cost:b.cost + (prime ? 15 : 0), capacity:b.capacity + (prime && b.capacity ? 4 : 0), income:b.income + (prime && type === 'market' ? 4 : 0) }
  if (type === 'shelter') {
    project.features = Object.keys(shelterOptions).filter(key => requested.includes(key))
    for (const key of project.features) {
      project.cost += shelterOptions[key].cost
      project.upkeep += shelterOptions[key].upkeep
    }
    if (project.features.includes('allDay')) project.name = '24-hour shelter'
    else if (project.features.includes('private')) project.name = 'Private-room shelter'
    else if (project.features.includes('pets')) project.name = 'Pet-friendly shelter'
  }
  return project
}
export function marketBonus(s,id){
  const lot=tiles[id]
  const neighbors=s.sites.filter(site=>{
    const other=tiles[site.id]
    return site.type==='homes' && site.occupied>0 && Math.abs(other.x-lot.x)+Math.abs(other.y-lot.y)===1
  })
  return Math.min(2,neighbors.length)*3
}
export const ballots = {
  4: { title:'The winter shelter vote', detail:'Cold nights are coming. Which promise will you make?',
    choices:[{label:'Lease a winter hall',hint:'Pay $32k now for 12 beds over four months.',cost:32,effect:'winter'}, {label:'Protect the reserve',hint:'Keep the cash. Lose 3 popularity points.',cost:0,effect:'reserve'}] },
  9: { title:'What belongs on the waterfront?',detail:'The state will fund one project.',
    choices:[{label:'Take the housing grant',hint:'Collect $45k. The next apartment project opens a month sooner.',cost:0,effect:'grant'}, {label:'Fund job placements',hint:'Training teams prevent one more arrival each month. Gain 5 popularity.',cost:0,effect:'jobs'}] },
  14:{ title:'The county needs beds',detail:'A neighboring district offers to share your shelter.',
    choices:[{label:'Share six beds',hint:'Receive $48k now. Reserve six beds for the county through election day.',cost:0,effect:'county'}, {label:'Keep beds local',hint:'Keep capacity and gain 3 popularity points.',cost:0,effect:'local'}] },
}
export const rentals = tiles.filter(t => t.kind === 'block')
export function restoreDistrict(state) {
  if (state.roster?.every(p => 'shelterId' in p)) return state
  const {shelters} = ledger(state)
  if (!state.roster) return {...state, roster:initialRoster(state.need, state.moved, shelters, true)}
  // Older terms tracked occupancy without recording which building was used.
  const beds = shelters.flatMap(site => Array(site.beds).fill(site.id))
  let index = 0
  const roster = state.roster.map(p => {
    if (!p.sheltered) return p
    const shelterId = beds[index++]
    return acceptsBed(p) ? p : {...p, legacyBed:true, shelterId}
  })
  return {...state, roster:assignBeds(roster, shelters)}
}
export function startDistrict() {
  const sites = [{id:29,type:'shelter',ready:0,occupied:0}]
  const {shelters} = ledger({month:0, sites, teams:[], need:34})
  return { month:0, roster:initialRoster(34, 0, shelters), cash:200, popularity:64, need:34, sites,
    teams:[], moved:0, prevented:0, ballot:null, winterUntil:0, fastHomes:false, jobs:false, county:false,
    approvalChange:0, report:'Two crews are ready. Pick a building, then choose its lot.', changes:[] }
}
export function ledger(s, month=s.month) {
  const shelters = []
  let income=21, upkeep=0, vacancies=0, markets=0
  for(const site of s.sites.filter(v=>v.ready<=month)){
    const b=plan(site.type,site.id,site.features)
    income+=b.income; upkeep+=b.upkeep
    if(site.type==='shelter') shelters.push({id:site.id, beds:b.capacity, features:b.features})
    if(site.type==='homes') vacancies+=b.capacity-site.occupied
    if(site.type==='market'){ markets++; income+=marketBonus(s,site.id) }
  }
  for(const team of s.teams) if(team.ready<=month) upkeep+=programs[team.type].upkeep
  if (month <= s.winterUntil && s.winterUntil > 0) shelters.push({id:'winter', beds:12, features:[]})
  // The county reserves beds at the original district night shelter.
  if (s.county) shelters[0].beds -= 6
  const beds = shelters.reduce((total,site) => total + site.beds, 0)
  const sheltered = s.roster ? assignBeds(s.roster, shelters).filter(p=>p.sheltered).length : Math.min(s.need,beds)
  return {income,upkeep,net:income-upkeep,beds,shelters,vacancies,markets,sheltered,outside:s.need-sheltered}
}
export function limit(s,action) {
  if(s.month>=TERM || s.ballot) return 'Finish the council decision first.'
  if(s.cash<=0) return 'Treasury empty. Advance a month to collect revenue.'
  if(action.kind==='build'){
    if(!buildings[action.type] || tiles[action.id]?.kind!=='lot' || s.sites.some(v=>v.id===action.id)) return 'Choose an empty lot.'
    if(s.sites.filter(v=>v.ready>s.month).length>=2) return 'Both crews are building.'
    if(s.cash<plan(action.type,action.id,action.features).cost) return 'Insufficient funds for this lot.'
  } else if(action.kind==='team'){
    if(!programs[action.type]) return 'Choose a program.'
    if(s.teams.length>=3) return 'All three teams are assigned.'
    if(s.teams.some(v=>v.ready>s.month)) return 'One team can train at a time.'
    if(s.teams.filter(v=>v.type===action.type).length>=2) return 'This program has both teams.'
    if(s.cash<programs[action.type].cost) return 'Insufficient startup funds.'
  }
  return ''
}
export function arrivals(month) { return [6,7,8,9,10,9,8,7,6,7,8,9][(month-1)%12] }
function canPlaceOrder(s) {
  return Object.keys(programs).some(type => !limit(s, {kind:'team', type})) ||
    tiles.some(tile => tile.kind === 'lot' && Object.keys(buildings).some(type =>
      !limit(s, {kind:'build', type, id:tile.id})))
}

export function nextOpening(s) {
  if (s.ballot || s.month >= TERM || canPlaceOrder(s)) return null
  let next = s
  while (next.month < TERM) {
    next = districtTurn(next, {kind:'advance'})
    let reason
    if (next.month === TERM) reason = 'Election day'
    else if (next.ballot) reason = 'Council vote'
    else if (next.changes.length) reason = next.changes.join(' · ')
    else if (next.teams.some(team => team.ready === next.month)) reason = 'Program launch'
    else if (s.winterUntil && next.month === s.winterUntil + 1) reason = 'Winter lease ends'
    else if (s.cash >= 0 && next.cash < 0) reason = 'Treasury in debt'
    else if (canPlaceOrder(next)) reason = 'New order available'
    if (reason) return {state:next, months:next.month - s.month, reason}
  }
  return null
}
// A game balance rule, not an estimate of real voter behavior. Shelter
// placements help by reducing rough sleeping, with no occupancy penalty.
export function approvalFor({outside,previous,prevented,moved,cash}) {
  const pressure=outside<=10?3:outside<=18?2:outside<=26?0:outside<=36?-1:outside<=52?-2:-3
  const progress=outside<previous ? 2 : prevented>=3 || moved>=4 ? 1 : 0
  const change=Math.max(-4,Math.min(4,pressure+progress)-(cash<0?3:0))
  return {pressure,progress,change}
}

export function districtTurn(s,a){
  if(a.kind==='wait'){
    const opening = nextOpening(s)
    if (!opening) return s
    return {...opening.state, report:opening.reason + ' · ' + opening.state.report}
  }
  if(a.kind==='restart') return startDistrict()
  if(s.month>=TERM) return s
  if(a.kind==='vote'){
    const choice=ballots[s.ballot]?.choices[a.index]
    if(!choice || (choice.cost>0 && choice.cost>s.cash)) return s
    const n={...s, cash:s.cash-choice.cost,ballot:null,report:choice.label+'. '+choice.hint}
    switch(choice.effect){
      case 'winter': n.winterUntil=s.month+4; break
      case 'reserve': n.popularity=Math.max(0,s.popularity-3); break
      case 'grant': n.cash+=45; n.fastHomes=true; break
      case 'jobs': n.jobs=true; n.popularity=Math.min(100,s.popularity+5); break
      case 'county': n.county=true; n.cash+=48; break
      case 'local': n.popularity=Math.min(100,s.popularity+3); break
    }
    n.roster = assignBeds(n.roster, ledger(n).shelters)
    return n
  }
  if(s.ballot) return s
  if(a.kind==='prioritize'){
    const person = s.roster.find(p => p.id === a.id)
    if(!person || !needsSupport(person) || !s.teams.some(t => t.type==='outreach') || s.cash<=0) return s
    return {...s, priority:s.priority === a.id ? null : a.id}
  }
  if(a.kind==='build' || a.kind==='team'){
    if(limit(s,a)) return s
    if(a.kind==='build'){
      const b=plan(a.type,a.id,a.features), quick=a.type==='homes' && s.fastHomes
      const ready=s.month+b.months-(quick?1:0)
      return {...s,cash:s.cash-b.cost,fastHomes:s.fastHomes&&!quick, sites:[...s.sites,{type:a.type,id:a.id,started:s.month,ready,occupied:0,features:b.features}],report:b.name+' on '+lotName(a.id)+' opens in '+(ready-s.month)+' mo.'}
    }
    const p=programs[a.type]
    return {...s,cash:s.cash-p.cost,teams:[...s.teams,{type:a.type,ready:s.month+p.months}],report:p.name+' starts in '+p.months+(p.months===1?' month.':' months.')}
  }
  if(a.kind==='release'){
    if(!s.teams[a.index]) return s
    const teams = s.teams.filter((_,i)=>i!==a.index)
    return {...s,teams,priority:teams.some(t=>t.type==='outreach') ? s.priority : null,report:'Team reassigned. Its operating cost and prevention effect end now.'}
  }
  if(a.kind!=='advance') return s
  const month=s.month+1, book=ledger(s,month), demand=arrivals(month)
  const strength=s.teams.filter(v=>v.ready<=month && v.type!=='outreach').reduce((n,t)=>n+(t.type==='rent'?2:(book.markets?3:1)+(s.jobs?1:0)),0)
  // A portion of each month's need is beyond the reach of either prevention program.
  const prevented=Math.min(strength,demand-2)
  const visits = outreachList(s.roster, s.teams, month, s.priority)
  const visited = new Set(visits.map(p=>p.id))
  const people = s.roster.map(p=>visited.has(p.id) ? {...p, visits:p.visits+1} : p)
  const arrivalsNow = Array.from({length:demand-prevented}, (_,index) => {
    const id = s.moved + s.need + index
    const origin = index % 2 ? null : rentals[(month + index / 2) % rentals.length].id
    return {id, origin, visits:0, sheltered:false, joined:month}
  })
  const offered = assignBeds([...people,...arrivalsNow], book.shelters)
  const occupied = offered.filter(p=>p.sheltered).length
  const ready = offered.filter(canMove)
  let moved = Math.min(ready.length, 1 + Math.min(2,Math.floor(occupied/12)))
  const homes = {}
  const sites = s.sites.map(site=>{
    if(site.type!=='homes' || site.ready>month) return site
    const count = Math.min(4,plan(site.type,site.id).capacity-site.occupied,ready.length-moved)
    for (const person of ready.slice(moved,moved+count)) homes[person.id]=site.id
    moved += count
    return {...site,occupied:site.occupied+count}
  })
  const housed = new Set(ready.slice(0,moved).map(p=>p.id))
  const roster = assignBeds(offered.filter(p=>!housed.has(p.id)),book.shelters)
  const need = roster.length
  const sheltered = roster.filter(p=>p.sheltered).length
  const outside = need - sheltered
  const cash = s.cash + book.net
  const previous=s.roster.filter(p=>!p.sheltered).length
  const approval=approvalFor({outside,previous,prevented,moved,cash})
  const popularity = Math.min(100,Math.max(0,s.popularity+approval.change))
  const opened = s.sites.filter(v=>v.ready===month).map(v=>plan(v.type,v.id,v.features).name+' opened')
  const priority = roster.some(p=>p.id===s.priority && needsSupport(p)) ? s.priority : null
  const gotBed = p => !p.sheltered && roster.some(r=>r.id===p.id && r.sheltered)
  const completedApplication = p => !canMove(p) && canMove({...p, visits:p.visits+1})
  const milestone = p => housed.has(p.id) || gotBed(p) || completedApplication(p)
  const spotlight = visits.find(p=>p.id===s.priority && milestone(p)) ||
    visits.find(p=>housed.has(p.id)) || visits.find(gotBed) || visits.find(completedApplication) || visits[0]
  let headline = opened.join(' · ') || (moved===1 ? 'One neighbor moved home' : moved+' neighbors moved home')
  if (spotlight) {
    const name = newResident(spotlight.id).name
    const current = roster.find(p=>p.id===spotlight.id)
    if (!current) headline = name+' moved home with outreach support'
    else if (!spotlight.sheltered && current.sheltered) headline = name+' accepted a shelter bed'
    else if (completedApplication(spotlight)) headline = name+' finished a housing application'
    else if (!opened.length) headline = 'Outreach checked in with '+name
  }
  const report = [arrivalsNow.length+' newly seeking help',prevented+' kept housing',moved+' moved home']
  if (visits.length) report.push(visits.length+' outreach visits')
  if (opened.length && headline!==opened.join(' · ')) report.unshift(...opened)
  const news = {month, approval, previous, headline, homes, summary:report.join(' · '), arrivals:arrivalsNow, local:arrivalsNow.filter(p=>p.origin!==null).length, visits:[...visited]}
  return {...s,month,cash,need,sites,roster,priority,news,approvalChange:popularity-s.popularity,
    popularity,ballot:ballots[month]?month:null,moved:s.moved+moved,prevented:s.prevented+prevented,
    changes:opened,report:news.summary}
}
