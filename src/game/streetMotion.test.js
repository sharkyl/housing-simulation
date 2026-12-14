import test from 'node:test'
import assert from 'node:assert/strict'
import { districtTurn, startDistrict, TERM } from './districtEngine.js'
import { journeys, pathMotion, route, streetPosition, sidewalkPath, places, routines } from './streetMotion.js'

test('a trip to a shelter can interrupt a walk between blocks without teleporting',()=>{
  for (let id=0;id<150;id++) {
    const stop=places(startDistrict()).sit[0][id%12]
    const points=sidewalkPath(streetPosition(id),stop.point)
    const leg=pathMotion(points)
    assert.deepEqual(leg.at(1),stop.point)
    for(let i=2;i<points.length-1;i++){
      assert.equal(Math.abs(points[i].x-points[i-1].x),43)
      assert.equal(Math.abs(points[i].y-points[i-1].y),20)
    }
    const mid=leg.at(.43)
    const next=pathMotion(route(id,{from:null,to:29},mid))
    assert.deepEqual(mid,next.at(0))
  }
})

test('neighbors reserve distinct places, arrive before resting, and eat at open markets',()=>{
  let game=districtTurn(startDistrict(),{kind:'build',type:'market',id:32})
  const market=game.sites.find(s=>s.type==='market')
  assert.equal(market.started,0)
  assert.equal(market.ready,2)
  let people=routines({},game,{},true)
  const visits=new Set(),blocks=new Map()
  for(let tick=0;tick<90;tick++){
    if(tick===10 || tick===20) game=districtTurn(game,{kind:'advance'})
    const seats=new Set()
    const next=routines(people,game,{})
    for(const p of Object.values(next)){
      assert.ok(!seats.has(p.stop.key))
      seats.add(p.stop.key)
      if(people[p.id]?.walking) assert.equal(p,people[p.id])
      if(p.stop.place==='market'){
        assert.ok(game.month>=2)
        assert.equal(p.activity,'eat')
        assert.equal(p.stop.tile,32)
      }
      if(!blocks.has(p.id)) blocks.set(p.id,new Set())
      blocks.get(p.id).add(p.stop.tile)
      visits.add(p.activity+'-'+p.stop.place)
      // Simulate arrival between ticks after some time in transit.
      if(tick%3===2) next[p.id]={...p,walking:false}
    }
    people=next
  }
  for(const visit of ['eat-cart','eat-market','sit-bench','walk-pier','sleep-shade']) assert.ok(visits.has(visit),visit)
  // Exclude residents who moved into permanent housing early in the test.
  for(const person of Object.values(people)) assert.ok(blocks.get(person.id).size>=3)
})

test('routes ease in and out without position jumps or overshoot',()=>{
  for (const from of ['bridge',7,41,'winter',null]) {
    for (const to of ['bridge',2,29,'winter',null]) {
      const points=route(11,{from,to})
      const {at,length}=pathMotion(points)
      assert.deepEqual(at(0),points[0])
      assert.deepEqual(at(1),points.at(-1))
      let last=at(0)
      for (let i=1;i<=100;i++) {
        const p=at(i/100)
        const delta=Math.hypot(p.x-last.x,p.y-last.y)
        assert.ok(delta<=length*(i===1 || i===100 ? .001 : .012)+.00001)
        last=p
      }
    }
  }
})

test('repeated turns retain ongoing walks, use actual home destinations and never replay a save',()=>{
  let game=districtTurn(startDistrict(),{kind:'build',type:'homes',id:2})
  let scene=journeys(null,game)
  let apartments=0
  while(game.month<TERM) {
    const previous=scene
    game=districtTurn(game,{kind:'advance'})
    scene=journeys(scene,game)
    for (const p of game.news.arrivals) {
      assert.equal(scene.trips[p.id].from,p.origin??'bridge')
    }
    for (const id of Object.keys(game.news.homes)) {
      apartments++
      assert.equal(scene.trips[id].to,2)
    }
    for (const p of game.roster) {
      if (!p.sheltered && previous.trips[p.id]?.to===null) assert.equal(scene.trips[p.id],previous.trips[p.id])
    }
    if (game.ballot) {
      game=districtTurn(game,{kind:'vote',index:0})
      scene=journeys(scene,game)
    }
    for (const [id,trip] of Object.entries(scene.trips)) {
      assert.ok(route(Number(id),trip).every(point=>Number.isFinite(point.x+point.y)))
    }
    assert.deepEqual(journeys(null,game).trips,{})
  }
  assert.equal(apartments,16)
  assert.deepEqual(journeys(scene,startDistrict()).trips,{})
})
