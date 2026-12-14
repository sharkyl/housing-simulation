import test from 'node:test'
import assert from 'node:assert/strict'
import { demographics, newResident, stepResident } from './residents.js'
import { journeys, routines, destination, places } from './streetMotion.js'
import { approvalFor, startDistrict, ledger, limit, districtTurn, TERM } from './districtEngine.js'
import { recommendation } from './districtAdvice.js'

test('adult profiles are stable, match survey margins, and include overlapping experiences',()=>{
  const group=Array.from({length:100},(_,id)=>demographics(id))
  const count=f=>group.filter(f).length
  assert.deepEqual(group[45],demographics(45))
  assert.equal(count(p=>p.age<25),4)
  assert.equal(count(p=>p.age>=50),44)
  assert.equal(count(p=>p.gender==='Man'),69)
  assert.equal(count(p=>p.gender==='Woman'),30)
  assert.equal(count(p=>p.symptoms),66)
  assert.equal(count(p=>p.substance),24)
  assert.ok(count(p=>p.substance && p.symptoms)>0)
  assert.ok(count(p=>p.substance && !p.symptoms)>0)
})

test('ordinary daytime fatigue leads to a break, exhaustion permits a nap, and company changes where a person goes',()=>{
  const p={...newResident(3),hunger:0,contact:0,restless:0,fatigue:70}
  assert.equal(stepResident(p).activity,'sit')
  assert.equal(stepResident({...p,fatigue:90}).activity,'sleep')
  assert.ok(stepResident(p,true).stress<stepResident(p).stress)
  assert.ok(stepResident({...p,contact:50},false,true).contact<50)
  const options=places(startDistrict())
  const choose=social=>destination({...p,activity:'sit',social},options,new Set(),new Set([1]))
  assert.equal(choose('company').tile,1)
  assert.notEqual(choose('quiet').tile,1)
})

test('assigned beds match evening destinations, outdoor sleepers stay put, and guests walk back at dawn',()=>{
  let game=startDistrict()
  for(let i=0;i<TERM;i++){
    const morning=journeys(null,game)
    const people=routines({},game,{},true)
    assert.equal(Object.keys(people).length,game.roster.length)
    const dusk=journeys(morning,game,true)
    const night=routines(people,game,dusk.trips,false,true)
    const sleepers=Object.values(night).filter(p=>p.overnight)
    assert.equal(sleepers.length,ledger(game).outside)
    assert.equal(new Set(sleepers.map(p=>p.stop.key)).size,sleepers.length)
    for(const p of sleepers) {
      assert.equal(p.activity,'sleep')
      assert.ok(p.walking)
      night[p.id]={...p,walking:false}
    }
    const later=routines(night,game,{},false,true)
    for(const p of sleepers) assert.equal(later[p.id].stop,p.stop)
    const dawn=journeys({...dusk,trips:{}},game,false)
    for(const p of game.roster){
      if(p.sheltered){
        assert.equal(dusk.trips[p.id].to,p.shelterId)
        assert.equal(dawn.trips[p.id].from,p.shelterId)
        assert.equal(dawn.trips[p.id].to,null)
      } else assert.ok(!dusk.trips[p.id])
    }
    const awake=routines(later,game,dawn.trips)
    for(const p of sleepers) assert.equal(awake[p.id].activity,'walk')
    game=districtTurn(game,{kind:'advance'})
    if(game.ballot) game=districtTurn(game,{kind:'vote',index:1})
  }
})

test('approval rewards progress and has no shelter occupancy penalty',()=>{
  const base={outside:30,previous:30,prevented:0,moved:1,cash:100}
  const rating=overrides=>approvalFor({...base,...overrides}).change
  assert.ok(rating({previous:35})>0)
  assert.ok(rating({prevented:3})>rating({}))
  assert.ok(rating({moved:4})>rating({}))
  assert.ok(rating({outside:70})<rating({}))
  assert.equal(rating({sheltered:40}),rating({sheltered:16}))
})

test('following available advice can win a full term and doing nothing still loses',()=>{
  function term(follow){
    let game=startDistrict()
    while(game.month<TERM){
      const tip=recommendation(game,ledger(game),ledger(game,game.month+1))
      if(follow && tip?.type){
        const action={kind:tip.view==='programs'?'team':'build',type:tip.type,id:tip.id,features:tip.features}
        assert.equal(limit(game,action),'')
        game=districtTurn(game,action)
      }
      game=districtTurn(game,{kind:'advance'})
      if(game.ballot) game=districtTurn(game,{kind:'vote',index:game.ballot===14 || (game.ballot===4 && game.cash<32)?1:0})
      assert.ok(game.cash>=0)
    }
    return game
  }
  const managed=term(true),idle=term(false)
  assert.ok(managed.popularity>=55 && idle.popularity<55 && idle.popularity>0)
  assert.ok(managed.moved>idle.moved && ledger(managed).outside<ledger(idle).outside)
})
