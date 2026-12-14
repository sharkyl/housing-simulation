import React from 'react'
import { Bay, ClockTower, Plot } from './Harbor'
import { buildings, lotName, shelterOptions, tiles } from './districtEngine'

import { ResidentLayer } from './Residents.jsx'
const diamond='0,-20 43,0 0,20 -43,0'
const ordered=[...tiles].sort((a,b)=>a.x+a.y-b.x-b.y || a.x-b.x)
function House({size=23,height=31,left='#bd7361',right='#a45c51',roof='#f2cbab',windows=true}){
  const w=size,h=height,d=w*.47
  return <g stroke="#394f51" strokeWidth=".9" strokeLinejoin="round">
    <path fill={left} d={`M${-w} 0 L0 ${d} V${d-h} L${-w} ${-h} Z`} />
    <path fill={right} d={`M0 ${d} L${w} 0 V${-h} L0 ${d-h} Z`} />
    <path fill={roof} d={`M${-w-1} ${-h} l${w+1} ${-d} ${w+1} ${d} -${w+1} ${d} Z`} />
    {windows && [-1,1].map(side=><g key={side} transform={`matrix(${side} -.47 0 1 0 ${d})`} stroke="none">
      {Array.from({length:Math.max(1,Math.floor(h/10))},(_,row)=>
        [0,1,2].map(col=><rect key={row*3+col} x={3+col*w*.29} y={4-h+row*9} width={w*.17} height="4.8" fill={(row+col)%3===0?'#f4db9d':'#45686c'} />))}
    </g>)}
  </g>
}
function Tree({x=0,y=0}){
  return <g transform={`translate(${x} ${y})`}><ellipse rx="9" ry="3" fill="#587560" opacity=".32"/><path d="M0 0v-14" stroke="#745c49" strokeWidth="2.5"/><path d="M-8 -9Q-10 -17 -2 -25Q2 -29 7 -18Q13 -7 2 -7Z" fill="#50846f"/><path d="M-7 -12Q-8 -18 -2 -24Q2 -27 3 -21L0 -12Z" fill="#81a579"/></g>
}
function Structure({type,building,features=[]}){
  if(building) return <g><House size={21} height={7} left="#a99578" right="#897a66" roof="#decb9d"/><path d="M-10 0v-39h35m-35 0l-8 8h40l-7-8m-14 0l10 8m3 0v14" fill="none" stroke="#a86a29" strokeWidth="2.5"/><path d="M-14 0v-33" stroke="#dca846" strokeWidth="3"/></g>
  if(type==='homes') return <><House height={48} left="#7ab7aa" right="#458d86" roof="#e2e5cf"/><g transform="translate(1 -48)"><House size={8} height={4} windows={false} left="#9caeaa" right="#819791" roof="#becdc2"/></g></>
  if(type==='market') return <><House height={25} left="#df9b8a" right="#b86e63" roof="#f4c4ac"/><g transform="matrix(1 .47 0 1 -24 -10)">{[0,1,2,3,4].map(i=><rect key={i} x={i*5} width="5" height="5" fill={i%2?'#fcdfb5':'#a34d43'}/>)}</g></>
  if(type==='shelter') return <>
    <House height={features.includes('private')?25:17} left="#edb464" right="#b97a46" roof="#fad391"/>
    <g transform={features.includes('private')?'translate(0 -8)':undefined}>
      <path d="M-24 -17l11 -15 35 14 -22 11Z" fill="#426978" stroke="#374f5b"/>
      <path d="M-13 -32L11 -34 24 -17 0 -7Z" fill="#609099" stroke="#374f5b"/>
      <path d="M-24 -17l12 -15 12 25" stroke="#ffebbc" fill="none" strokeWidth="1.4"/>
    </g>
    <path d="M8 7V-3L14 -6V4Z" fill={features.includes('allDay')?'#ffdc79':'#5d423a'}/>
    {features.includes('pets') && <path d="M-26 4V-2L-21 -6 -15 0V7Z" fill="#bd5936" stroke="#723f31"/>}
  </>
  return <g>

    <House size={21} height={39} left="#d69d85" right="#a97464" roof="#f6dbb9"/>
    <path d="M-20 -25L0 -15 20 -25M-20 -14L0 -4 20 -14" fill="none" stroke="#ffdfbb" strokeWidth="1.7"/>
    <path d="M1 9v-9l6 -3v9Z" fill="#405951"/>
  </g>
}
function actionProps(label, activate) {
  return {
    role:'button', tabIndex:0, 'aria-label':label, className:'dc-place',
    onClick:activate,
    onKeyDown:event=>{
      if (event.key==='Enter' || event.key===' ') {
        event.preventDefault()
        event.stopPropagation()
        activate()
      }
    },
  }
}

export default function DistrictMap({game, residents, panel, tool, open, ticking, advance}) {
  const hall = () => open('hall')
  // The construction sign retires as soon as the player builds anywhere.
  const example = game.sites.length===1 ? 32 : null
  return <svg className="dc-map" viewBox="0 -37 680 397" role="group" aria-label="Bay District. Choose a plot to build, a neighbor to meet, or the clock tower for City Hall.">
    <g onClick={hall}><Bay/></g>
    {ordered.map(t=>{
      const site=game.sites.find(v=>v.id===t.id)
      const lot=t.kind==='lot', tower=t.id===0, rental=t.kind==='block'
      const picked=lot && panel?.kind==='lot' && panel.id===t.id
      const building=site?.features?.length ? 'Shelter · '+site.features.map(key=>shelterOptions[key].name).join(' · ') : buildings[site?.type]?.name
      const label = tower ? 'City Hall · Pause time, manage programs or skip to next month'
        : rental ? 'Private rentals · Rent assistance and outreach'
        : site ? lotName(t.id)+' · '+building
        : lotName(t.id)+(t.transit?' Transit lot':' Standard lot')+' · Build here'
      const activate = lot ? ()=>open('lot',t.id) : rental ? ()=>open('programs') : hall
      const props = lot || tower || rental ? actionProps(label,activate) : {onClick:hall}
      return <g key={t.id} transform={`translate(${340+(t.x-t.y)*43} ${65+(t.x+t.y)*20})`} {...props}>
        {props.role && <title>{label}</title>}
        <polygon className="dc-ground" points={diamond} fill={t.kind==='road'?'#829397':lot&&!site?'#f4e6c6':t.kind==='park'?'#9cbf7e':'#dbc9a6'} stroke={t.kind==='road'?'#829397':'#93a57b'} strokeWidth=".7"/>
        {t.kind==='road' && t.id!==24 && <g transform={t.x===3?'scale(-1 1)':undefined}>
          <path d="M-22 -10L21 10" stroke="#fff0c6" strokeWidth="1.2" strokeDasharray="6 6"/>
          <path d="M-38 -2L5 18M-5 -18L38 2" stroke="#d9d3bd" strokeWidth="4.8"/>
          {Math.abs(t.x+t.y-6)===1 && <path d="M-13 6L13 -6" stroke="#fff8e3" strokeWidth="6" strokeDasharray="2 2"/>}
        </g>}
        {t.kind==='park' && !tower && <><Tree x={-9} y={-3}/><Tree x={10} y={4}/></>}
        {lot&&!site && <Plot tile={t} sign={t.id===example && !picked}/>}
        {(site||rental||tower) && <ellipse cy="3" cx="4" rx="26" ry="9" fill="#4c6449" opacity=".23"/>}
        <g className="dc-model">
          {tower && <ClockTower month={game.month} ticking={ticking} advance={advance}/>}
          {rental && <Structure/>}
          {site && <Structure type={site.type} features={site.features} building={site.ready>game.month}/>}
        </g>
        {lot&&!site && <g className={picked?'dc-preview selected':t.id===example && !panel && !game.month?'dc-preview dc-example':'dc-preview'} pointerEvents="none">
          <Structure type={picked?tool:'shelter'}/>
        </g>}
        {props.role && <polygon className={picked?'dc-outline selected':'dc-outline'} points={diamond} pointerEvents="none"/>}
      </g>
    })}
    <ResidentLayer {...residents}/>
  </svg>
}
