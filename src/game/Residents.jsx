import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { arrive, feeling, support } from './residents.js'
import { acceptsBed, canMove, histories, needsSupport, outreachList, profile } from './housingPaths.js'
import { lotName, TERM } from './districtEngine'
import { activityLabel, companions, journeys, pathMotion, route, routines, sidewalkPath, streetPosition } from './streetMotion.js'

// Keep all joints mounted. The hips lower before the upper body reclines,
// and the reverse sequence lets someone sit up before taking a step.
function Person({ person, wave=false }) {
  const {activity, coat, skin} = person
  return <g className={'dc-figure pose-'+activity+(wave?' dc-wave':'')} strokeLinejoin="round" strokeLinecap="round">
    <ellipse className="dc-shadow" rx="5" ry="1.65" fill="#253f42" opacity=".32"/>
    <rect className="dc-bedding" x="-9" y="-2" width="18" height="3" rx="1.5" fill="#fff0cd"/>
    <g className="dc-hips">
      {[-1,1].map(side=><g key={side} className={side===1?'dc-leg front':'dc-leg back'}>
        <g className="dc-stride" stroke="#26394b" strokeWidth="1.7">
          <path d="M0 0V2.7"/>
          <g className="dc-shin">
            <path d="M0 2.7V5.1"/>
            <path d="M0 5.1h1" stroke="#4d392f" strokeWidth="1.4"/>
          </g>
        </g>
      </g>)}
      <g className="dc-torso">
        <rect x="-2.6" y="-5.5" width="5.2" height="6" rx="1.8" fill={coat}/>
        <circle cy="-7" r="2.55" fill={skin}/>
        <path d="M-2.5 -6.5Q-3 -10.5 1 -9.8Q3 -9.5 2.5 -7.5L-1 -8.1L-2 -6.5Z" fill={person.age>=58?'#99918a':'#3c3432'}/>
        <g className="dc-arm">
          <path d="M0 -3.7L2.4 -2.5" stroke={coat} strokeWidth="2"/>
          <path d="M2.4 -2.5L4.4 -3" stroke={skin} strokeWidth="1.4"/>
          <rect className="dc-phone" x="4" y="-4" width="1.6" height="3.4" rx=".5" fill="#162f42"/>
        </g>
        <g className="dc-bowl"><path d="M1 -2h5q-2 5-5 0" fill="#fff4ce"/><ellipse cx="3.5" cy="-2" rx="2.5" ry=".8" fill="#f29d35"/></g>
      </g>
    </g>
    <g className="dc-blanket">
      <path d="M-4 -5Q3 -7 8 -3L8 0H-4Z" fill={['#db9272','#8abbd1','#baa4d4','#ecb35d','#83c6aa','#e299ad'][person.id%6]}/>
      <path d="M-3 -5V-.5M5 -4V-.5" fill="none" stroke="#fff2cf" strokeWidth=".85" opacity=".8"/>
    </g>
  </g>
}

// Draw pedestrians behind the facade on the far sidewalk. The outer group
// stays in map coordinates while the inner group follows the route.
function depth(node,point,buildings) {
  const front=buildings.find(b=>Math.abs(b.x-point.x)<b.width+7 && b.y>point.y && b.y-point.y<b.height+16)
  const layer=node.parentNode
  if(front) {
    const clip='url(#dc-facade-'+front.id+')'
    if(layer.getAttribute('clip-path')!==clip) layer.setAttribute('clip-path',clip)
  } else if(layer.hasAttribute('clip-path')) layer.removeAttribute('clip-path')
}

function StreetResident({ companion, buildings, person, selected, onPick, visiting, trip, finish, paused, wave }) {
  const { id, name, pace } = person
  const target=person.walking && !trip ? person.stop : null
  const activity=trip || target ? 'walk' : !person.stop || person.activity==='walk'?'stand':person.activity
  const leaving=trip && trip.to!==null
  const element=useRef(null)
  const position=useRef(!trip && !target ? person.stop?.point : null)
  const nearby=useRef(buildings)
  useLayoutEffect(()=>{
    nearby.current=buildings
    if(position.current) depth(element.current,position.current,buildings)
  },[buildings])
  const stopped=useRef(paused)
  const previous=useRef(activity)
  useLayoutEffect(()=>{stopped.current=paused},[paused])
  useLayoutEffect(()=>{
    const node=element.current
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const start=position.current || streetPosition(id)
    node.style.setProperty('--stride','0deg')
    const rising=previous.current==='sleep'?1050:previous.current==='walk'?0:480
    previous.current=activity
    function place(point,opacity=1){
      const dx=point.x-position.current?.x
      if(Math.abs(dx)>.04) node.style.setProperty('--facing',dx<0?'-1':'1')
      depth(node,point,nearby.current)
      position.current=point
      node.setAttribute('transform','translate('+point.x+' '+point.y+')')
      node.style.opacity=opacity
    }
    if (!trip && !target) {
      node.style.setProperty('--facing',companion<0?'-1':'1')
      place(start)
      return
    }
    // A second turn can redirect a neighbor already on the way indoors.
    // In that case, continue from the last drawn frame, even if the roster
    // now lists a building as the origin.
    const entering=trip && trip.from!==null && !position.current
    const points=trip ? route(id,entering?trip:{...trip,from:null},start) : sidewalkPath(start,target.point)
    if (reduced) {
      place(points.at(-1))
      finish(id,trip,target)
      return
    }
    const motion=pathMotion(points)
    const duration=trip || person.overnight ? Math.min(7800,Math.max(1200,motion.length*16/pace)) : Math.max(1600,motion.length*36/pace)
    const steps=Math.max(2,Math.round(motion.length/(trip?13:7)))
    let elapsed=-(rising+(trip?.delay || (person.overnight?id%8*220:0)))
    let last=performance.now(), frame
    place(points[0],entering?0:1)
    function step(now){
      if (!stopped.current && !document.hidden) elapsed+=Math.max(0,Math.min(80,now-last))
      last=now
      const t=Math.max(0,Math.min(1,elapsed/duration))
      const alpha=Math.min(1,entering?t*10:1,leaving?(1-t)*10:1)
      if (!stopped.current) {
        // Fade the stride at both ends, and plant both feet while stationary.
        const weight=Math.min(1,t*8,(1-t)*8)
        const angle=weight*25*Math.sin(t*steps*Math.PI)
        node.style.setProperty('--stride',angle+'deg')
        place(motion.at(t),alpha)
      }
      if (t<1) frame=requestAnimationFrame(step)
      else finish(id,trip,target)
    }
    frame=requestAnimationFrame(step)
    return ()=>cancelAnimationFrame(frame)
  },[id,activity,trip,target,pace,finish,person.overnight,companion])

  const label = name+' · '+(trip?.bed ? 'Heading to shelter' : trip?'Walking':activityLabel(person) || 'Getting ready')
  const interaction = leaving ? {pointerEvents:'none','aria-hidden':true} : {
    role:'button',tabIndex:0,'aria-label':label,'aria-pressed':selected,
    onClick:()=>onPick(id),
    onKeyDown:event=>{
      if (event.key==='Enter' || event.key===' ') {
        event.preventDefault()
        event.stopPropagation()
        onPick(id)
      }
    },
  }
  return <g><g className="dc-person" ref={element} {...interaction}>
    <title>{label} · Meet this neighbor</title>
    <circle cy="-6" r="10" fill={selected ? '#fff5b8' : 'transparent'} stroke={selected ? '#99681d' : 'none'}/>
    {visiting && !trip && <g transform="translate(7 -2)">
      <path d="M-2 0l1 -5h2l1 5" stroke="#253b49" strokeWidth="1.6" fill="none"/>
      <rect x="-3" y="-11" width="6" height="7" rx="1.5" fill="#ffbb42" stroke="#694922" strokeWidth=".5"/>
      <path d="M-3 -7H3" stroke="#fffce8" strokeWidth="1.3"/>
      <circle cy="-12.5" r="2.4" fill="#915840"/>
    </g>}
    <g className="dc-facing"><Person person={{...person,activity}} wave={(wave || !!companion) && !target}/></g>
  </g></g>
}

export function ResidentLayer({ evening, buildings, roster, selected, onPick, people, visits, trips, finish, paused, month }) {
  const outside=roster.filter(p=>!evening || !p.sheltered).map(p=>p.id)
  const ids=new Set([...outside,...Object.keys(trips).map(Number)])
  const greeter=month===0?outside[0]:null
  const friends=evening?new Map():companions(people,trips)
  return <g className={paused?'dc-paused':''}>
    {Array.from(ids,id=><StreetResident key={id} buildings={buildings} companion={friends.get(id)} person={people[id] || arrive(id)} selected={id===selected}
      visiting={!evening && visits.has(id)} onPick={onPick} trip={trips[id]} finish={finish}
      paused={paused} wave={id===greeter}/>)}
  </g>
}

export function useResidents(game, paused, evening) {
  const {roster, month} = game
  const [people,setPeople]=useState(()=>routines({},game,{},true))
  const [scene,setScene]=useState(()=>journeys(null,game,evening))
  if (scene.roster!==roster || scene.evening!==evening) {
    setScene(journeys(scene,game,evening))
    if (month<scene.month) setPeople(routines({},game,{},true))
  }
  const currentTrips=useRef(scene.trips)
  useLayoutEffect(()=>{currentTrips.current=scene.trips},[scene.trips])
  const lastEvening=useRef(evening)
  useLayoutEffect(()=>{
    if(lastEvening.current===evening) return
    lastEvening.current=evening
    const trips=currentTrips.current
    setPeople(previous=>routines(previous,game,trips,false,evening))
  },[game,evening])
  const finish=useCallback((id,trip,target)=>{
    if (target) {
      setPeople(current=>current[id]?.stop===target
        ? {...current,[id]:{...current[id],walking:false}}
        : current)
      return
    }
    setScene(current=>{
      if (current.trips[id]!==trip) return current
      const trips={...current.trips}
      delete trips[id]
      return {...current,trips}
    })
  },[])
  useEffect(()=>{
    if (paused || !roster.length) return
    const timer = window.setInterval(() => {
      if (document.hidden) return
      const trips=currentTrips.current
      setPeople(previous=>routines(previous,game,trips,false,evening))
    }, 1400)
    return () => window.clearInterval(timer)
  }, [paused, game, evening])
  const upcoming = outreachList(roster,game.teams,month+1,game.priority)
  const visits = new Set(upcoming.map(p=>p.id))
  return {...scene,people,visits,finish,paused}
}

export function ResidentCard({ game, residents, act, onPrograms }) {
  const { roster, people, selected, onPick, visits } = residents
  if (selected === null) return null
  const person = people[selected] || arrive(selected)
  const record = roster.find(p=>p.id===selected)
  const path = profile(selected)
  const history = histories[path.story]
  const trip=residents.trips[selected]
  const inside=record?.sheltered && residents.evening && !trip
  const label = !record ? 'Moved home' : trip?.bed ? 'Heading to shelter' : trip ? 'Walking' : inside ? 'Sleeping indoors' : activityLabel(person) || 'Getting ready'
  const order = [...roster.filter(p=>!p.sheltered), ...roster.filter(p=>p.sheltered)]
  const move = direction => {
    const index = order.findIndex(p=>p.id===selected)
    onPick(order[index < 0 ? 0 : (index + direction + order.length) % order.length].id)
  }
  const needsVisit = record && needsSupport(record)
  const team = game.teams.some(t=>t.type==='outreach')
  const shelter = !record ? '' : record.sheltered
    ? record.shelterId === 'winter' ? 'Bed at the winter hall.' : 'Bed reserved at '+lotName(record.shelterId)+'.'
    : path.requires === 'pets' ? 'Needs a pet-friendly bed.'
    : path.requires === 'allDay' ? 'Needs 24-hour access.'
    : acceptsBed(record) ? 'Waiting for a bed.'
    : path.privateRoom ? 'Would take a private room now or a shared bed after outreach.'
    : 'Getting to know the shelter team.'
  return <div className="dc-profile">
    <div className="dc-resident-card">
      <svg aria-hidden="true" viewBox="-13 -20 26 24"><Person person={{...person,activity:inside?'sleep':trip || person.walking?'walk':person.activity}}/></svg>
      <div><b>{person.name} · {label}</b><p>{person.age} · {person.gender} · {inside?'Resting':feeling(person)}</p>
        <small>{{company:'Likes company',quiet:'Prefers quiet',flexible:'Enjoys a mix of company and solitude'}[person.social]} · {person.preference.trait}</small></div>
      {order.length > 0 && <><button aria-label="Previous resident" onClick={()=>move(-1)}><ChevronLeft size={16}/></button>
        <button aria-label="Next resident" onClick={()=>move(1)}><ChevronRight size={16}/></button></>}

    </div>
    <div className="dc-bio"><p>{path.detail}</p>{support(person) && <p>{support(person)}</p>}</div>
    {record && <div className="dc-path">
      <p>{shelter} {canMove(record) ? 'Application ready.' : 'Needs help with a housing application.'}</p>
      {needsVisit && <p>Building trust · {record.visits} of {Math.max(record.sheltered ? 0 : path.shelter || 0,path.housing)} visits {visits.has(selected) && game.month<TERM && '· Next visit scheduled'}</p>}
      {needsVisit && game.month<TERM && !game.ballot && (team
        ? <button disabled={game.cash<=0} onClick={()=>act({kind:'prioritize',id:selected})}>{game.priority===selected?'Remove priority':'Prioritize for outreach'}</button>
        : <button onClick={onPrograms}>Find an outreach team</button>)}
    </div>}
    <details key={selected}><summary>Related true story · separate from this fictional profile</summary>
      <p>{history.text} <a href={history.url} target="_blank" rel="noreferrer">{history.source} ↗</a></p>
    </details>
  </div>
}
