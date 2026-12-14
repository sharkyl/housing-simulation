import { tiles } from './districtEngine.js'

const roads = tiles.filter(t => t.kind === 'road')
const center = {x:340,y:185}
const bridge = {x:768,y:-13}
const project = (x,y) => ({x:340+(x-y)*43, y:65+(x+y)*20})
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)

export function streetPosition(id) {
  const tile = roads[(id * 7) % roads.length]
  const slot = Math.floor(id / roads.length) % 12
  const u = [0.24,-0.24,0][slot % 3]
  const v = [-0.34,0.34,-0.12,0.12][slot % 4]
  const alongY = tile.x === 3
  const point = project(tile.x+(alongY?v:u),tile.y+(alongY?u:v))
  return {...point, slope:(alongY?-20:20)/43}
}

// Each walk ends on the same sidewalk. Stop there until the next walk.
export function stroll(id, start) {
  const anchor = streetPosition(id)
  const sign = Math.abs(start.x-anchor.x)<1 ? (id%2?1:-1) : Math.sign(anchor.x-start.x)
  const x = Math.max(197, Math.min(483, anchor.x+sign*(15+id%14)))
  return {x,y:anchor.y+(x-anchor.x)*anchor.slope}
}

function entrance(id) {
  if (id==='bridge') return [bridge, project(3,0)]
  const {x,y} = tiles[id==='winter'?0:id]
  const corner = Math.abs(x-3) < Math.abs(y-3) ? project(3,y) : project(x,3)
  const foot = project(x,y)
  return [{...foot,y:foot.y+6},corner]
}

export function route(id, trip, start) {
  const end = streetPosition(id)
  const from = trip.from===null ? [start || end] : entrance(trip.from)
  const to = trip.to===null ? [end] : entrance(trip.to).reverse()
  const points = [...from,center,...to]
  // Two points on the same arm of the street need no detour downtown.
  const a=from.at(-1), b=to[0]
  if ((a.x-center.x)*(b.x-center.x)>0 && (a.y-center.y)*(b.y-center.y)>0) {
    points.splice(from.length,1)
  }
  return points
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
export function journeys(previous,game) {
  const before=new Map(previous?.roster.map(p=>[p.id,p]))
  const after=new Map(game.roster.map(p=>[p.id,p]))
  const advancing=previous && game.month>previous.month
  const incoming=advancing ? game.news?.arrivals || [] : []
  const trips=previous && game.month>=previous.month ? {...previous.trips} : {}
  if (previous && game.month>=previous.month) {
    for (const p of previous.roster) {
      const next=after.get(p.id)
      if (!next || (!p.sheltered && next.sheltered)) {
        trips[p.id]={from:p.sheltered?p.shelterId:null, to:next?.shelterId ?? game.news?.homes?.[p.id] ?? 'bridge'}
      } else if (p.sheltered && !next.sheltered) {
        trips[p.id]={from:p.shelterId,to:null}
      }
    }
    for (const [index,p] of incoming.entries()) {
      if (before.has(p.id)) continue
      const next=after.get(p.id)
      trips[p.id]={from:p.origin ?? 'bridge', to:next ? next.shelterId : game.news.homes?.[p.id] ?? 'bridge', delay:index*190}
    }
  }
  return {roster:game.roster,month:game.month,trips}
}
