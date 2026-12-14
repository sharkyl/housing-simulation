import React, { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { activities, arrive, stepResident } from './residents.js'
import { acceptsBed, canMove, histories, needsSupport, outreachList, profile } from './housingPaths.js'
import { lotName, tiles, TERM } from './districtEngine'

const roads = tiles.filter(tile => tile.kind === 'road')

function Person({ person }) {
  const { activity, coat, skin } = person
  const sitting = ['sit', 'eat'].includes(activity)
  const sleeping = activity === 'sleep'
  return <g strokeLinejoin="round" strokeLinecap="round">
    <ellipse cx="0" cy="0" rx={sleeping ? 9 : 5} ry="1.9" fill="#253f42" opacity=".32"/>
    {sleeping ? <g>
      <rect x="-7" y="-3.6" width="15" height="4" rx="1.8" fill="#f7e9ce"/>
      <circle cx="-5" cy="-3" r="2.1" fill={skin}/>
      <path d="M-3 -5Q4 -6 8 -3L8 0H-3Z" fill={coat}/>

    </g> : <g>
      {sitting ? <path d="M-1 -3L3 -3 4 0M-1 -2L-3 0" fill="none" stroke="#26394b" strokeWidth="1.9"/> :
        <g stroke="#253b49" strokeWidth="1.6"><path className="dc-stride" d="M0 -5L-2 0"/><path className="dc-stride dc-other" d="M0 -5L2 0"/></g>}
      <g transform={sitting ? 'translate(0 2)' : undefined}>
        <rect x="-2.6" y="-10" width="5.2" height="6" rx="1.7" fill={coat}/>
        <circle cy="-11.5" r="2.55" fill={skin}/>
        <path d="M-2.5 -11Q-3 -15 1 -14.3Q3 -14 2.5 -12L-1 -12.6L-2 -11Z" fill="#3c3432"/>
        <path d="M-1.4 -8L1 -5.5 3 -6" fill="none" stroke={skin} strokeWidth="1.25"/>
        {activity === 'call' && <><path d="M0 -7L4 -8 2 -11" stroke={skin} strokeWidth="1.3" fill="none"/><rect x="1.7" y="-13" width="1.7" height="4" rx=".5" fill="#162f42"/></>}
        {activity === 'eat' && <g className="dc-meal"><path d="M.5 -7h5q-2 5-5 0" fill="#fff4ce"/><ellipse cx="3" cy="-7" rx="2.5" ry=".8" fill="#f29d35"/></g>}
      </g>
    </g>}
  </g>
}

function streetPosition(id) {
  const tile = roads[(id * 7) % roads.length]
  const slot = Math.floor(id / roads.length) % 12
  // Spread the first residents across opposite sidewalks, then fill in between.
  const u = [0.24, -0.24, 0][slot % 3]
  const v = [-0.34, 0.34, -0.12, 0.12][slot % 4]
  const x = tile.x + (tile.x === 3 ? v : u)
  const y = tile.y + (tile.x === 3 ? u : v)
  return {x:340+(x-y)*43, y:65+(x+y)*20+3, tile}
}

function StreetResident({ person, selected, onPick, visiting }) {
  const { id, name, activity } = person
  const {x,y,tile} = streetPosition(id)
  return <g className="dc-person" transform={`translate(${x} ${y})`}
    role="button" aria-label={name + ' · ' + activities[activity][0]} aria-pressed={selected}
    tabIndex={0} onKeyDown={event=>{
      if (event.key==='Enter' || event.key===' ') {
        event.preventDefault()
        event.stopPropagation()
        onPick(id)
      }
    }} onClick={() => onPick(id)}>
    <g className={activity === 'walk' ? 'dc-stroll' : ''} style={{'--slope':tile.x === 3 ? '-4px' : '4px', animationDuration:(5/person.pace)+'s'}}>
      <title>{name + ' · ' + activities[activity][0]}</title>
      <circle cy="-6" r="9" fill={selected ? '#fff5b8' : 'transparent'} stroke={selected ? '#99681d' : 'none'}/>
      {visiting && <g transform="translate(7 -2)">
        <path d="M-2 0l1 -5h2l1 5" stroke="#253b49" strokeWidth="1.6" fill="none"/>
        <rect x="-3" y="-11" width="6" height="7" rx="1.5" fill="#ffbb42" stroke="#694922" strokeWidth=".5"/>
        <path d="M-3 -7H3" stroke="#fffce8" strokeWidth="1.3"/>
        <circle cy="-12.5" r="2.4" fill="#915840"/>
      </g>}
      <Person person={person}/>
    </g>
  </g>
}

// The causeway and the rental entrances meet the same two streets.
function Arrival({ entry, index, destination }) {
  const block = tiles[entry.origin]
  const start = block ? [340+(block.x-block.y)*43, 70+(block.x+block.y)*20] : [700, 18]
  const corner = block ? [340+(block.x-3)*43, 65+(block.x+3)*20] : [469,125]
  const end = streetPosition(entry.id)
  const target = destination || [end.x,end.y]
  const route = [start,corner,[340,185],target].map(point=>point.join(' ')).join(' L')
  return <g pointerEvents="none" className="dc-arrival" style={{animationDelay:(index * 0.14)+'s'}}>
    <animateMotion path={'M'+route} dur="3.8s" begin="indefinite" fill="freeze"
      ref={node=>{if(node && !node.hasAttribute('data-started')){
        node.setAttribute('data-started','true')
        node.beginElementAt?.(index * 0.14)
      }}}/>
    <circle cy="-6" r="9" fill="#ffe39a" opacity=".8"/>
    <Person person={{...arrive(entry.id),activity:'walk'}}/>
  </g>
}

export function ResidentLayer({ roster, selected, onPick, people, arrivals, visits }) {
  return <>
    {roster.filter(p=>!p.sheltered && !arrivals.some(a=>a.id===p.id)).map(({id})=>
      <StreetResident key={id} person={people[id] || arrive(id)} selected={id === selected}
        visiting={visits.has(id)} onPick={onPick}/>)}
    {arrivals.map((entry,index)=>{
      const resident = roster.find(p=>p.id===entry.id)
      const tile = tiles[resident?.shelterId]
      const destination = resident?.sheltered && tile ? [340+(tile.x-tile.y)*43,70+(tile.x+tile.y)*20] : null
      return <Arrival key={entry.id} entry={entry} index={index} destination={destination}/>
    })}
  </>
}

export function useResidents(game, paused, flash) {
  const {roster, month} = game
  const [people, setPeople] = useState({})
  const [animatedMonth,setAnimatedMonth] = useState(month)
  const entering = flash && flash.month !== animatedMonth
  useEffect(()=>{
    if (!entering) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setAnimatedMonth(month)
      return
    }
    const timer = window.setTimeout(()=>setAnimatedMonth(month), 3800 + 140 * flash.arrivals.length)
    return ()=>window.clearTimeout(timer)
  },[entering,month,flash])
  useEffect(() => {
    if (paused || !roster.length) return
    const timer = window.setInterval(() => {
      if (document.hidden) return
      setPeople(previous => {
        const next = {}
        for (const {id,sheltered} of roster) if (!sheltered) next[id] = stepResident(previous[id] || arrive(id))
        return next
      })
    }, 1400)
    return () => window.clearInterval(timer)
  }, [paused, roster])
  const upcoming = outreachList(roster,game.teams,month+1,game.priority)
  const visits = new Set(upcoming.map(p=>p.id))
  return {roster,month,people,visits,arrivals:entering ? flash.arrivals : []}
}

export function ResidentCard({ game, residents, act, onPrograms }) {
  const { roster, people, selected, onPick, visits } = residents
  if (selected === null) return null
  const person = people[selected] || arrive(selected)
  const record = roster.find(p=>p.id===selected)
  const path = profile(selected)
  const history = histories[path.story]
  const label = !record ? 'Moved home' : record.sheltered ? 'In shelter' : activities[person.activity][0]
  const order = [...roster.filter(p=>!p.sheltered), ...roster.filter(p=>p.sheltered)]
  const move = direction => {
    const index = order.findIndex(p=>p.id===selected)
    onPick(order[index < 0 ? 0 : (index + direction + order.length) % order.length].id)
  }
  const needsVisit = record && needsSupport(record)
  const team = game.teams.some(t=>t.type==='outreach')
  const shelter = !record ? '' : record.sheltered
    ? record.shelterId === 'winter' ? 'Staying at the winter hall.' : 'Staying at '+lotName(record.shelterId)+'.'
    : path.requires === 'pets' ? 'Needs a pet-friendly bed.'
    : path.requires === 'allDay' ? 'Needs 24-hour access.'
    : acceptsBed(record) ? 'Waiting for a bed.'
    : path.privateRoom ? 'Would take a private room now or a shared bed after outreach.'
    : 'Getting to know the shelter team.'
  return <div className="dc-profile">
    <div className="dc-resident-card">
      <svg aria-hidden="true" viewBox="-13 -20 26 24"><Person person={record && !record.sheltered ? person : {...person, activity:'sit'}}/></svg>
      <div><b>{person.name} · {label}</b><p>{path.detail}</p><small>{person.preference.trait}</small></div>
      {order.length > 0 && <><button aria-label="Previous resident" onClick={()=>move(-1)}><ChevronLeft size={16}/></button>
        <button aria-label="Next resident" onClick={()=>move(1)}><ChevronRight size={16}/></button></>}

    </div>
    {record && <div className="dc-path">
      <p>{shelter} {canMove(record) ? 'Application ready.' : 'Needs help with a housing application.'}</p>
      {needsVisit && <p>Building trust · {record.visits} of {Math.max(record.sheltered ? 0 : path.shelter || 0,path.housing)} visits {visits.has(selected) && game.month<TERM && '· Next visit scheduled'}</p>}
      {needsVisit && game.month<TERM && !game.ballot && (team
        ? <button disabled={game.cash<=0} onClick={()=>act({kind:'prioritize',id:selected})}>{game.priority===selected?'Remove priority':'Prioritize for outreach'}</button>
        : <button onClick={onPrograms}>Find an outreach team</button>)}
    </div>}
    <details key={selected}><summary>Real story behind this fictional neighbor</summary>
      <p>{history.text} <a href={history.url} target="_blank" rel="noreferrer">{history.source} ↗</a></p>
    </details>
  </div>
}
