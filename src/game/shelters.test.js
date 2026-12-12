import test from 'node:test'
import assert from 'node:assert/strict'
import { districtTurn, ledger, plan, restoreDistrict, startDistrict, TERM } from './districtEngine.js'
import { acceptsBed, assignBeds, canMove, profile } from './housingPaths.js'

const build = features => ({kind:'build', type:'shelter', id:2, features})
const advance = state => districtTurn(state, {kind:'advance'})
const all = ['pets','private','allDay']

test('build and operating costs start at the right times and change who comes inside', () => {
  for (const [features, cost, upkeep, outside] of [
    [[],70,9,20], [['pets'],80,10,15], [['private'],92,12,11],
    [['allDay'],86,11,16], [all,118,15,5],
  ]) {
    const ordered = districtTurn(startDistrict(), build(features))
    assert.equal(ordered.cash, 200-cost)
    assert.equal(ledger(ordered).upkeep, 9)
    assert.equal(ledger(ordered).outside, 18)
    const open = advance(restoreDistrict(JSON.parse(JSON.stringify(ordered))))
    assert.equal(ledger(open).outside, outside)
    assert.equal(ledger(open).upkeep, 9+upkeep)
    assert.equal(open.cash, 200-cost+27-9-upkeep)
    assert.equal(ledger(open).beds, 32)
  }
  const short = {...startDistrict(), cash:117}
  assert.equal(districtTurn(short, build(all)), short)
  assert.equal(plan('shelter',5,all).cost, 103)
  assert.equal(plan('shelter',5,['pets','pets','unknown']).cost, 65)
  assert.deepEqual(plan('homes',2,all), plan('homes',2))
})

test('outreach can make a shared room acceptable, while privacy does not complete paperwork', () => {
  const person = startDistrict().roster.find(p=>profile(p.id).privateRoom)
  assert.equal(acceptsBed(person), false)
  assert.equal(acceptsBed(person,['private']), true)
  assert.equal(canMove(person), false)
  assert.equal(acceptsBed({...person, visits:3}), true)
})

test('a flexible guest can switch sites so a dog owner can take the only suitable bed', () => {
  const roster = startDistrict().roster
  const flexible = roster.find(p=>acceptsBed(p))
  const owner = roster.find(p=>profile(p.id).requires==='pets')
  const sites = [{id:2,features:['pets'],beds:1}, {id:4,features:['allDay'],beds:1}]
  const placed = assignBeds([flexible,owner], sites)
  assert.deepEqual(placed.map(p=>p.shelterId), [4,2])
  assert.equal(assignBeds([flexible,owner], sites.slice(0,1))[0].sheltered, true)
  assert.equal(assignBeds([owner], sites.slice(1))[0].sheltered, false)
})

test('old terms retain their residents and beds', () => {
  const state = startDistrict()
  const roster = state.roster.map(({shelterId,...p})=>p)
  assert.deepEqual(restoreDistrict({...state,roster}), state)
  assert.equal(ledger(restoreDistrict({...state,roster:undefined})).sheltered, 16)
})

test('each guest has a compatible bed through outreach, winter expiry and county reservations', () => {
  let state = districtTurn(startDistrict(), build(all))
  state = districtTurn(state, {kind:'team',type:'outreach'})
  for (let m=1; m<=TERM; m++) {
    state = advance(state)
    if (state.ballot) state = districtTurn(state,{kind:'vote', index:0})
    const book = ledger(state)
    assert.equal(book.beds, 32 + (m>=4 && m<=8 ? 12 : 0) - (m>=14 ? 6 : 0))
    assert.equal(book.sheltered, state.roster.filter(p=>p.sheltered).length)
    for (const site of book.shelters) {
      const guests = state.roster.filter(p=>p.shelterId===site.id)
      assert.ok(guests.length <= site.beds)
      assert.ok(guests.every(p=>acceptsBed(p,site.features)))
    }
    assert.ok(state.roster.every(p=>!p.sheltered || book.shelters.some(s=>s.id===p.shelterId)))
  }
})
