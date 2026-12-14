import { tiles } from './districtEngine.js'
import { arrive, stepResident } from './residents.js'

const roads = tiles.filter(tile=>tile.kind==='road')
const bridge = {x:768,y:-13}
export const project = (x,y) => ({x:340+(x-y)*43, y:65+(x+y)*20})
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)
const offset = (point,x,y) => ({x:point.x+x,y:point.y+y})
const atTile = id => project(tiles[id].x,tiles[id].y)

export function streetPosition(id) {
  const tile = roads[(id*7)%roads.length]
  const slot = Math.floor(id/roads.length)%12
  const u = [0.24,-0.24,0][slot%3]
  const v = [-0.34,0.34,-0.12,0.12][slot%4]
  return project(tile.x+(tile.x===3?v:u),tile.y+(tile.x===3?u:v))
}

// Sidewalks meet at the corners of each block. Precompute paths once so
// large crowds can share this network without searching on every frame.
const corners=Array.from({length:64},(_,i)=>project(i%8-.5,Math.floor(i/8)-.5))
const costs=corners.map((_,i)=>corners.map((_,j)=>{
  const dx=Math.abs(i%8-j%8), dy=Math.abs((i>>3)-(j>>3))
  if (dx+dy===0) return 0
  if (dx+dy!==1) return Infinity
  const lane=dx ? i>>3 : i%8
  return lane===3 || lane===4 ? 1 : 1.17
}))
const via=costs.map(row=>row.map((_,j)=>j))
for(let k=0;k<64;k++) for(let i=0;i<64;i++) for(let j=0;j<64;j++) {
  const through=costs[i][k]+costs[k][j]
  if (through<costs[i][j]) {
    via[i][j]=via[i][k]
    costs[i][j]=through
  }
}

// Inverse projection keeps entrances on the right block even where adjacent
// streets look closer in screen space.
function nearCorners(point) {
  const x=(point.x-340)/86, y=(point.y-65)/40
  const u=x+y+.5, v=y-x+.5
  const col=Math.min(6,Math.max(0,Math.floor(u)))
  const row=Math.min(6,Math.max(0,Math.floor(v)))
  return [0,1,8,9].map(delta=>{
    const id=8*row+col+delta
    return {id,cost:Math.hypot(u-id%8,v-(id>>3))}
  }).filter(c=>c.cost<=1.02)
}

export function sidewalkPath(start,end) {
  const points=[start]
  const a=nearCorners(start), b=nearCorners(end)
  let first,last,best=Infinity
  for(const source of a) for(const target of b) {
    const cost=source.cost+costs[source.id][target.id]+target.cost
    if(cost<best) {
      best=cost
      first=source.id
      last=target.id
    }
  }
  if(first!==undefined) {
    for(let id=first;id!==last;id=via[id][last]) points.push(corners[id])
    points.push(corners[last])
  }
  points.push(end)
  return points.filter((p,i)=>i===0 || i===points.length-1 || (distance(p,points[i-1])>1 && distance(p,end)>1))
}

function doorway(id) {
  if (id==='bridge') return project(3,0)
  return offset(atTile(id==='winter'?0:id),8,7)
}

export function route(id,trip,start) {
  const from=trip.from===null ? start || streetPosition(id) : doorway(trip.from)
  const to=trip.to===null ? streetPosition(id) : doorway(trip.to)
  // Someone redirected mid-crossing must finish walking down the causeway.
  const shore=doorway('bridge')
  const crossing=from.x>shore.x && Math.abs(from.y-shore.y-(from.x-shore.x)*(bridge.y-shore.y)/(bridge.x-shore.x))<.01
  const points=sidewalkPath(crossing?doorway('bridge'):from,to)
  if(crossing) points.unshift(from)
  if(trip.from==='bridge') points.unshift(bridge)
  if(trip.to==='bridge') points.push(bridge)
  return points
}

export const benchParks=[1,13,28,34,43,47]
export const foodCart=35
const lookouts=[6,42,48]
function stops(ids,spots,place,label) {
  return ids.flatMap(id=>spots.map(([x,y],i)=>({
    key:place+'-'+id+'-'+i, point:offset(atTile(id),x,y), place, label, tile:id
  })))
}
const benches=stops(benchParks,[[-9,5],[2,10]],'bench','the park bench')
const waterfront=stops(lookouts,[[-10,4],[4,8],[18,2]],'pier','the waterfront')
const cart=stops([foodCart],[[-17,5],[-5,12],[9,11],[21,4]],'cart','the food cart')
const quiet=stops(benchParks,[[20,0],[-22,-2]],'shade','a quiet spot')
const square=stops([0],[[-18,9],[8,13],[22,6]],'square','City Hall')
const sidewalks=roads.flatMap(t=>[-1,1].flatMap(side=>[-.32,0,.32].map(u=>({
  key:'sidewalk-'+t.id+'-'+side+'-'+u, place:'sidewalk', tile:t.id, label:'the sidewalk',
  point:project(t.x+(t.x===3?side*.38:u),t.y+(t.x===3?u:side*.38))
}))))

// Separate bedrolls along the perimeter of each block. Never put someone
// in the intersection, a doorway or inside a construction project.
const edges=tiles.filter(t=>t.kind!=='road').flatMap(t=>stops([t.id],
  [[-29,4],[29,4],[0,16],[-29,-4],[29,-4]],'edge','a sheltered corner'))
const verges=roads.flatMap(t=>[-1,1].flatMap(side=>[-.23,.23].map(u=>({
  key:'verge-'+t.id+'-'+side+'-'+u,place:'verge',tile:t.id,label:'the sidewalk',
  point:project(t.x+(t.x===3?side*.42:u),t.y+(t.x===3?u:side*.42))
}))))
const parkRest=stops([...benchParks,...lookouts],[[-19,6],[18,5],[0,15]],'park','the park')
function nightStops(game) {
  const sites=new Set(game.sites.filter(s=>s.ready>game.month).map(s=>s.id))
  const open=edges.filter(s=>!sites.has(s.tile) && tiles[s.tile].kind!=='park')
  return [...parkRest,...open,...verges]
}
function nearby(point,other) {
  return Math.abs(point.x-other.x)<19 && Math.abs(point.y-other.y)<6
}
function sleepSpot(person,spots,taken) {
  const start=person.stop?.point || streetPosition(person.id)
  const score=s=>distance(start,s.point)+(s.place==='park'?-50:s.place==='verge'?90:0)
    + (taken.some(t=>t.tile===s.tile) ? person.social==='company'?-70:person.social==='quiet'?130:20 : 0)
  let best=Infinity, choice
  for (const spot of spots) {
    if(taken.some(t=>nearby(t.point,spot.point))) continue
    const cost=score(spot)
    if(cost<best) { best=cost; choice=spot }
  }
  return choice || spots.find(s=>!taken.includes(s)) || spots[person.id%spots.length]
}

export function places(game) {
  const markets=game.sites.filter(s=>s.type==='market' && s.ready<=game.month)
  const stalls=stops(markets.map(s=>s.id),[[-20,6],[-8,12],[5,14],[18,8]],'market','the market')
  return {
    eat:[stalls,cart,benches],
    sit:[benches,waterfront],
    sleep:[quiet],
    call:[square,waterfront,benches],
    walk:[waterfront,benches,square],
  }
}

export function destination(person, options, taken, occupied=new Set()) {
  const {id,activity,stop}=person
  const start=stop?.point || streetPosition(id)
  const seed=id*19+(person.outings||0)*11
  for (const group of [...options[activity],sidewalks]) {
    const available=group.filter(s=>!taken.has(s.key) && s.tile!==stop?.tile && distance(start,s.point)>42)
    if (!available.length) continue
    const company=person.social==='company'
    if(person.social!=='flexible' && activity!=='eat') {
      const preferred=available.filter(s=>occupied.has(s.tile)===company)
      if(preferred.length) available.splice(0,available.length,...preferred)
    }
    available.sort((a,b)=>distance(start,a.point)-distance(start,b.point))
    const range=person.preference.drive==='restless' || activity==='walk' ? available.length : Math.min(5,available.length)
    return available[seed%range]
  }
  return {...sidewalks[seed%sidewalks.length],point:streetPosition(seed)}
}

// Only count people who have actually met, not walkers with reservations.
export function companions(people,trips) {
  const groups=new Map(), friends=new Map()
  for(const p of Object.values(people)){
    if(!p.stop || p.walking || trips[p.id] || p.social==='quiet' || !['sit','walk'].includes(p.activity)) continue
    const group=groups.get(p.stop.tile) || []
    group.push(p)
    groups.set(p.stop.tile,group)
  }
  for(const group of groups.values()) for(const p of group){
    const other=group.find(neighbor=>neighbor!==p)
    if(other) friends.set(p.id,other.stop.point.x-p.stop.point.x)
  }
  return friends
}

// A need stays pending during the walk. Eating, resting and other activity
// clocks only run after arrival. Reserve seats for people already en route.
export function routines(previous,game,trips,initial=false,evening=false) {
  const next={}, options=places(game)
  const outside=game.roster.filter(p=>!(evening && p.sheltered) && !trips[p.id])
  const taken=new Set(outside.map(({id})=>previous[id]?.stop?.key))
  const occupied=new Set(outside.map(({id})=>previous[id]?.stop?.tile))
  const friends=evening?null:companions(previous,trips)
  const spots=evening?nightStops(game):[]
  const sleeping=evening?outside.map(p=>previous[p.id]).filter(p=>p?.overnight).map(p=>p.stop):[]
  for (const {id,visits,sheltered} of game.roster) {
    const prior=previous[id]
    if (trips[id] || (evening && sheltered)) {
      if (prior) next[id]={...prior,indoors:true,walking:false,overnight:false,stop:null}
      continue
    }
    if (evening) {
      if(prior?.overnight) {
        next[id]=prior.walking ? prior : {...prior,fatigue:Math.max(0,prior.fatigue-7),stress:Math.max(0,prior.stress-2)}
      } else {
        const person=prior || arrive(id)
        const stop=sleepSpot(person,spots,sleeping)
        sleeping.push(stop)
        next[id]={...person,stop,activity:'sleep',walking:true,overnight:true,indoors:false}
      }
      continue
    }
    if(prior?.overnight || prior?.indoors) {
      const person={...prior,activity:'walk',remaining:4,overnight:false,indoors:false,
        fatigue:prior.indoors?5:prior.fatigue,stress:prior.indoors?Math.max(0,prior.stress-15):prior.stress}
      const stop=destination(person,options,taken,occupied)
      taken.add(stop.key)
      occupied.add(stop.tile)
      next[id]={...person,stop,walking:true}
      continue
    }
    if (prior?.walking) {
      next[id]=prior
      continue
    }
    const person=prior?stepResident(prior,visits>0,friends.has(id)):arrive(id)
    if (!prior || prior.remaining<=1) {
      const stop=destination(person,options,taken,occupied)
      taken.add(stop.key)
      occupied.add(stop.tile)
      next[id]={...person,stop,outings:(person.outings||0)+1,
        remaining:Math.max(initial?2:3,person.remaining),
        walking:!initial || person.activity==='walk' || id%3===0 && id%2===0}
    } else next[id]=person
  }
  return next
}

export function activityLabel(person) {
  if (!person?.stop) return null
  if(person.overnight) return person.walking?'Finding a place to sleep':'Sleeping outside'
  const action={eat:'Eating at',sit:'Sitting at',walk:'Visiting',call:'Calling from',sleep:'Resting at'}
  return (person.walking?'Walking to':action[person.activity])+' '+person.stop.label
}

// Interpolate by distance, easing only at departure and arrival. A short
// corner and a long bridge crossing should have the same walking speed.
export function pathMotion(points) {
  const lengths = points.map((point,i)=>i?distance(point,points[i-1]):0)
  const length = lengths.reduce((a,b)=>a+b,0)
  function at(t) {
    if (t<=0) return points[0]
    if (t>=1) return points.at(-1)
    const ramp = Math.min(t,1-t,.12)
    let remaining = length * (t<.12 ? ramp*ramp/.24 : t>.88 ? .88-ramp*ramp/.24 : t-.06) / .88
    for (let i=1; i<points.length; i++) {
      if (lengths[i] && remaining<=lengths[i]) {
        const f=remaining/lengths[i], a=points[i-1], b=points[i]
        return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f}
      }
      remaining -= lengths[i]
    }
    return points.at(-1)
  }
  return {length,at}
}

// Keep the same actor when its destination changes. A news banner closing
// must never be able to end a walk, and reopening a save must not replay it.
export function journeys(previous,game,evening=false) {
  const before=new Map(previous?.roster.map(p=>[p.id,p]))
  const after=new Map(game.roster.map(p=>[p.id,p]))
  const advancing=previous && game.month>previous.month
  const incoming=advancing ? game.news?.arrivals || [] : []
  const trips=previous && game.month>=previous.month ? {...previous.trips} : {}
  if (previous && game.month>=previous.month) {
    for (const p of previous.roster) {
      const next=after.get(p.id)
      const wasInside=previous.evening && p.sheltered
      const inside=evening && next?.sheltered
      if (!next || (inside && (!wasInside || next.shelterId!==p.shelterId))) {
        trips[p.id]={from:wasInside?p.shelterId:null,
          to:next?.shelterId ?? game.news?.homes?.[p.id] ?? 'bridge',bed:!!inside,delay:inside?(p.id%9)*240:0}
      } else if (wasInside && !inside) {
        trips[p.id]={from:p.shelterId,to:null,delay:(p.id%11)*230}
      }
    }
    for (const [index,p] of incoming.entries()) {
      if (before.has(p.id)) continue
      const next=after.get(p.id)
      trips[p.id]={from:p.origin ?? 'bridge', to:next ? (evening?next.shelterId:null) : game.news.homes?.[p.id] ?? 'bridge', delay:index*190}
    }
  }
  return {roster:game.roster,month:game.month,trips,evening}
}
