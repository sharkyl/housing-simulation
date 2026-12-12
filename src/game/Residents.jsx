import React, { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { activities, arrive, residence, stepResident } from './residents'
import { tiles } from './districtEngine'

const roads = tiles.filter(tile => tile.kind === 'road')

function Person({ person }) {
  const { activity, tent, coat, skin } = person
  const sitting = ['sit', 'eat', 'read', 'pitch'].includes(activity)
  const sleeping = activity === 'sleep'
  return <g strokeLinejoin="round" strokeLinecap="round">
    <ellipse cx="0" cy="0" rx={tent || sleeping ? 9 : 5} ry="1.9" fill="#253f42" opacity=".32"/>
    {(tent || activity === 'pitch') && <g className={activity === 'pitch' ? 'dc-pitch' : ''}>
      <path d="M-10 -1L-5 -10 3 -12 9 -3 0 0Z" fill="#f3bd6d" stroke="#5e4939" strokeWidth=".7"/>
      <path d="M-5 -10L0 0 -10 -1Z" fill="#cb794d"/>
      <path d="M-5 -8L-2 0 -8 -1Z" fill="#563f37"/>
      <path d="M-5 -10L3 -12" stroke="#fff0c5" strokeWidth="1"/>
    </g>}
    {sleeping ? <g transform={tent ? 'translate(2 1)' : undefined}>
      <rect x="-7" y="-3.6" width="15" height="4" rx="1.8" fill="#f7e9ce"/>
      <circle cx="-5" cy="-3" r="2.1" fill={skin}/>
      <path d="M-3 -5Q4 -6 8 -3L8 0H-3Z" fill={coat}/>
      <text x="4" y={tent ? -12 : -6} fontSize="6" fontWeight="bold" fill="#233d4b">z</text>
    </g> : <g transform={tent ? 'translate(5 1)' : undefined}>
      {sitting ? <path d="M-1 -3L3 -3 4 0M-1 -2L-3 0" fill="none" stroke="#26394b" strokeWidth="1.9"/> :
        <g stroke="#253b49" strokeWidth="1.6"><path className="dc-stride" d="M0 -5L-2 0"/><path className="dc-stride dc-other" d="M0 -5L2 0"/></g>}
      <g transform={sitting ? 'translate(0 2)' : undefined}>
        <rect x="-2.6" y="-10" width="5.2" height="6" rx="1.7" fill={coat}/>
        <circle cy="-11.5" r="2.55" fill={skin}/>
        <path d="M-2.5 -11Q-3 -15 1 -14.3Q3 -14 2.5 -12L-1 -12.6L-2 -11Z" fill="#3c3432"/>
        <path d="M-1.4 -8L1 -5.5 3 -6" fill="none" stroke={skin} strokeWidth="1.25"/>
        {activity === 'read' && <path d="M.5 -8L3 -7 6 -8.5 6 -5 3 -4 .5 -5Z" fill="#fff8dc" stroke="#315564" strokeWidth=".55"/>}
        {activity === 'eat' && <g className="dc-meal"><path d="M.5 -7h5q-2 5-5 0" fill="#fff4ce"/><ellipse cx="3" cy="-7" rx="2.5" ry=".8" fill="#f29d35"/></g>}
      </g>
    </g>}
  </g>
}

function StreetResident({ person, selected, onPick }) {
  const { id, name, activity } = person
  const tile = roads[(id * 7) % roads.length]
  const slot = Math.floor(id / roads.length) % 12
  // Spread the first residents across opposite sidewalks, then fill in between.
  const u = [0.24, -0.24, 0][slot % 3]
  const v = [-0.34, 0.34, -0.12, 0.12][slot % 4]
  const x = tile.x + (tile.x === 3 ? v : u)
  const y = tile.y + (tile.x === 3 ? u : v)
  return <g className="dc-person" transform={`translate(${340+(x-y)*43} ${65+(x+y)*20+3})`}
    role="button" aria-label={name + ' · ' + activities[activity][0]} aria-pressed={selected}
    onClick={() => onPick(id)}>
    <g className={activity === 'walk' ? 'dc-stroll' : ''} style={{'--slope':tile.x === 3 ? '-4px' : '4px', animationDuration:(5/person.pace)+'s'}}>
      <title>{name + ' · ' + activities[activity][0]}</title>
      <circle cy="-6" r="9" fill={selected ? '#fff5b8' : 'transparent'} stroke={selected ? '#99681d' : 'none'}/>
      <Person person={person}/>
    </g>
  </g>
}

export function ResidentLayer({ first, total, selected, onPick, people }) {
  return Array.from({length:total-first}, (_, index) => {
    const id = first + index
    return <StreetResident key={id} person={people[id] || arrive(id)} selected={id === selected} onPick={onPick}/>
  })
}

export function useResidents(game, outside, paused) {
  const total = game.need + game.moved
  const first = total - outside
  const [selected, onPick] = useState(null)
  const [people, setPeople] = useState({})
  useEffect(() => {
    if (paused || !outside) return
    const timer = window.setInterval(() => {
      if (document.hidden) return
      setPeople(previous => {
        const next = {}
        for (let id = first; id < total; id++) next[id] = stepResident(previous[id] || arrive(id))
        return next
      })
    }, 1400)
    return () => window.clearInterval(timer)
  }, [paused, first, total, outside])
  return { first, total, people, selected, onPick }
}

export function ResidentCard({ game, residents }) {
  const { first, total, people, selected, onPick } = residents
  if (selected === null) return null
  const person = people[selected] || arrive(selected)
  const status = residence(selected, game, total - first)
  const [label, thought] = status === 'home' ? ['Moved home', 'I have a place to call my own.']
    : status === 'shelter' ? ['In shelter', 'I have a bed for tonight.'] : activities[person.activity]
  const move = direction => {
    if (selected < first) onPick(first)
    else onPick(first + (selected - first + direction + total - first) % (total - first))
  }
  return <div className="dc-resident-card">
    <svg aria-hidden="true" viewBox="-13 -20 26 24"><Person person={status === 'street' ? person : {...person,activity:'sit',tent:false}}/></svg>
    <div><b>{person.name} · {label}</b><small>{person.preference.trait}</small><p>“{thought}”</p></div>
    {total > first && <><button aria-label="Previous resident" onClick={()=>move(-1)}><ChevronLeft size={16}/></button>
      <button aria-label="Next resident" onClick={()=>move(1)}><ChevronRight size={16}/></button></>}
    <button aria-label="Close resident details" onClick={()=>onPick(null)}><X size={16}/></button>
  </div>
}
