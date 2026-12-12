// Fictional district-scale game rules. Cash and monthly flows are in thousands of dollars.
export const TERM = 18
export const buildings = {
  shelter: { name: 'Night shelter', cost: 55, months: 1, capacity: 12, income: 3, upkeep: 9, color: '#e79c62' },
  homes: { name: 'Apartments', cost: 100, months: 3, capacity: 12, income: 8, upkeep: 5, color: '#70a8a0' },
  market: { name: 'Market hall', cost: 72, months: 2, capacity: 0, income: 14, upkeep: 4, color: '#cf887e' },
}
export const programs = {
  rent: { name: 'Rent assistance', cost: 18, months: 2, upkeep: 5, effect: 'Prevents up to 2 arrivals per month.' },
  work: { name: 'Workforce training', cost: 24, months: 4, upkeep: 4, effect: 'Prevents up to 3 arrivals per month with an open market, or 1 without.' },
}
const grid = ['pp.a..p','p..r..p','.a.r.a.','rrrrrrr','p..r..p','p..r..p','pp.r.pp']
export const tiles = grid.flatMap((row,y) => [...row].map((char,x) => ({
  x,y,id:y*7+x, kind: char === 'p' ? 'park' : char === 'r' || x===3 || y===3 ? 'road' : char === 'a' ? 'block' : 'lot',
  transit: x === 2 || x === 4 || y === 2 || y === 4,
})))
export const lotName = id => String.fromCharCode(65 + tiles[id].y) + (tiles[id].x + 1)
export function plan(type, id) {
  const b = buildings[type], t = tiles[id]
  const prime = t.transit
  return { ...b, cost:b.cost + (prime ? 15 : 0), capacity:b.capacity + (prime && b.capacity ? 4 : 0), income:b.income + (prime && type === 'market' ? 4 : 0) }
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
export function startDistrict() {
  return { month:0, cash:200, popularity:64, need:34, sites:[{id:29,type:'shelter',ready:0,occupied:0}],
    teams:[], moved:0, prevented:0, ballot:null, winterUntil:0, fastHomes:false, jobs:false, county:false,
    approvalChange:0, report:'Two crews are ready. Pick a building, then choose its lot.', changes:[] }
}
export function ledger(s, month=s.month) {
  let income=21, upkeep=0, beds=0, vacancies=0, markets=0
  for(const site of s.sites.filter(v=>v.ready<=month)){
    const b=plan(site.type,site.id)
    income+=b.income; upkeep+=b.upkeep
    if(site.type==='shelter') beds+=b.capacity
    if(site.type==='homes') vacancies+=b.capacity-site.occupied
    if(site.type==='market'){ markets++; income+=marketBonus(s,site.id) }
  }
  for(const team of s.teams) if(team.ready<=month) upkeep+=programs[team.type].upkeep
  beds=Math.max(0,beds+(month<=s.winterUntil && s.winterUntil>0 ? 12 : 0)-(s.county?6:0))
  return {income,upkeep,net:income-upkeep,beds,vacancies,markets,outside:Math.max(0,s.need-beds)}
}
export function limit(s,action) {
  if(s.month>=TERM || s.ballot) return 'Finish the council decision first.'
  if(s.cash<=0) return 'Treasury empty. Advance a month to collect revenue.'
  if(action.kind==='build'){
    if(!buildings[action.type] || tiles[action.id]?.kind!=='lot' || s.sites.some(v=>v.id===action.id)) return 'Choose an empty lot.'
    if(s.sites.filter(v=>v.ready>s.month).length>=2) return 'Both crews are building.'
    if(s.cash<plan(action.type,action.id).cost) return 'Insufficient funds for this lot.'
  } else if(action.kind==='team'){
    if(!programs[action.type]) return 'Choose a program.'
    if(s.teams.length>=3) return 'All three outreach teams are assigned.'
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
    return n
  }
  if(s.ballot) return s
  if(a.kind==='build' || a.kind==='team'){
    if(limit(s,a)) return s
    if(a.kind==='build'){
      const b=plan(a.type,a.id), quick=a.type==='homes' && s.fastHomes
      const ready=s.month+b.months-(quick?1:0)
      return {...s,cash:s.cash-b.cost,fastHomes:s.fastHomes&&!quick, sites:[...s.sites,{type:a.type,id:a.id,ready,occupied:0}],report:b.name+' on '+lotName(a.id)+' opens in '+(ready-s.month)+' mo.'}
    }
    const p=programs[a.type]
    return {...s,cash:s.cash-p.cost,teams:[...s.teams,{type:a.type,ready:s.month+p.months}],report:p.name+' starts in '+p.months+' months.'}
  }
  if(a.kind==='release'){
    if(!s.teams[a.index] || s.cash<=0) return s
    return {...s,teams:s.teams.filter((_,i)=>i!==a.index),report:'Team reassigned. Its operating cost and prevention effect end now.'}
  }
  if(a.kind!=='advance') return s
  const month=s.month+1, book=ledger(s,month), demand=arrivals(month)
  const strength=s.teams.filter(v=>v.ready<=month).reduce((n,t)=>n+(t.type==='rent'?2:(book.markets?3:1)+(s.jobs?1:0)),0)
  // A portion of each month's need is beyond the reach of either prevention program.
  const prevented=Math.min(strength,demand-2)
  let need=s.need+demand-prevented
  const privateMoves=Math.min(need,1+Math.min(2,Math.floor(Math.min(need,book.beds)/12)))
  need-=privateMoves
  let moved=privateMoves
  const sites=s.sites.map(v=>{
    if(v.type!=='homes'||v.ready>month) return v
    const placements=Math.min(4,plan(v.type,v.id).capacity-v.occupied,need)
    need-=placements; moved+=placements
    return {...v,occupied:v.occupied+placements}
  })
  const outside=Math.max(0,need-book.beds), cash=s.cash+book.net
  const shelterPressure=Math.min(need,book.beds)>32 ? 3 : 0
  const approval=(outside<=8?3:outside<=18?1:outside<=28?-1:-4)-shelterPressure+(cash<0?-4:0)
  const opened=s.sites.filter(v=>v.ready===month).map(v=>buildings[v.type].name+' opened')
  return {...s,month,cash,need,sites,approvalChange:approval,popularity:Math.min(100,Math.max(0,s.popularity+approval)),ballot:ballots[month]?month:null,
    moved:s.moved+moved,prevented:s.prevented+prevented,changes:opened,
    report:[...opened,demand-prevented+' arrived',prevented+' avoided losing housing',moved+' moved home'].join(' · ')}
}
