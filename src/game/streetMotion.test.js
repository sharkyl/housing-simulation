import test from 'node:test'
import assert from 'node:assert/strict'
import { districtTurn, startDistrict, TERM } from './districtEngine.js'
import { journeys, pathMotion, route, streetPosition, stroll } from './streetMotion.js'

test('a walk into shelter starts at the exact point a stroll stopped',()=>{
  for (let id=0;id<150;id++) {
    const anchor=streetPosition(id)
    const stop=stroll(id,anchor)
    const leg=pathMotion([anchor,stop])
    const next=pathMotion(route(id,{from:null,to:29},stop))
    assert.deepEqual(leg.at(1),next.at(0))
    assert.ok(Math.abs(stop.y-anchor.y-anchor.slope*(stop.x-anchor.x))<.001)
  }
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
