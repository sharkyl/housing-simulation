import React from 'react'
import { Clock, Dog, Key } from 'lucide-react'
import { buildings, lotName, shelterOptions, tiles } from './districtEngine'

import { ResidentLayer, ResidentCard, useResidents } from './Residents.jsx'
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
const signs = {pets:Dog, private:Key, allDay:Clock}
function Structure({type,building,features=[]}){
  if(building) return <g><House size={21} height={7} left="#a99578" right="#897a66" roof="#decb9d"/><path d="M-10 0v-39h35m-35 0l-8 8h40l-7-8m-14 0l10 8m3 0v14" fill="none" stroke="#a86a29" strokeWidth="2.5"/><path d="M-14 0v-33" stroke="#dca846" strokeWidth="3"/></g>
  if(type==='homes') return <><House height={48} left="#7ab7aa" right="#458d86" roof="#e2e5cf"/><g transform="translate(1 -48)"><House size={8} height={4} windows={false} left="#9caeaa" right="#819791" roof="#becdc2"/></g></>
  if(type==='market') return <><House height={25} left="#df9b8a" right="#b86e63" roof="#f4c4ac"/><g transform="matrix(1 .47 0 1 -24 -10)">{[0,1,2,3,4].map(i=><rect key={i} x={i*5} width="5" height="5" fill={i%2?'#fcdfb5':'#a34d43'}/>)}</g></>
  if(type==='shelter') return <><House height={17} left="#ddad6a" right="#b48556" roof="#fad391"/><path d="M-24 -17l11 -15 35 14 -22 11Z" fill="#668694" stroke="#465e67"/>
    {!!features.length && <g transform={'translate('+(-7*features.length)+' -32)'}>
      <rect width={features.length*14} height="15" rx="4" fill="#fff8de" stroke="#4a5f60"/>
      {features.map((key,i)=>{
        const Icon = signs[key]
        return <Icon key={key} x={1+14*i} y={1.5} size={12} strokeWidth={2.4} color="#254846"/>
      })}
    </g>}</>
  return <g>
    <title>Private rental apartments</title>
    <House size={21} height={39} left="#d69d85" right="#a97464" roof="#f6dbb9"/>
    <path d="M-20 -25L0 -15 20 -25M-20 -14L0 -4 20 -14" fill="none" stroke="#ffdfbb" strokeWidth="1.7"/>
    <path d="M1 9v-9l6 -3v9Z" fill="#405951"/>
  </g>
}
export default function DistrictMap({game,selected,onSelect,tool,paused,act,onPrograms,flash,onRules}){
  const residents = useResidents(game, paused, flash)
  return <>
    <header><h2>District map</h2>
      <button className="dc-meet" onClick={onRules}>City books &amp; election rules</button>
      {game.roster.length > 0 && <button className="dc-meet" onClick={()=>residents.onPick((game.roster.find(p=>!p.sheltered) || game.roster[0]).id)}>Meet residents</button>}
    </header>
    <div className="dc-map-wrap">
    <svg className="dc-map" viewBox="0 0 680 365" role="group" aria-label="Buildable district map">
    <defs><pattern id="dc-water" width="40" height="18" patternUnits="userSpaceOnUse"><path d="M4 10q3 2 7 0m16-6h4" fill="none" stroke="#ecf6eb" strokeWidth="1.5" opacity=".55"/></pattern></defs>
    <rect x="-680" y="-365" width="2040" height="1095" fill="#bad9d5"/><rect x="-680" y="-365" width="2040" height="1095" fill="url(#dc-water)"/>
    <path d="M39 185l301 140 301-140v10L340 336 39 196Z" fill="#859d8d"/>
    <path d="M469 125L1162 -196" stroke="#678286" strokeWidth="17"/>
    <path d="M469 125L1162 -196" stroke="#9aa9a8" strokeWidth="13"/>
    <path d="M469 125L1162 -196" stroke="#ffedc5" strokeDasharray="6 6"/>
    {ordered.map(t=>{
      const site=game.sites.find(v=>v.id===t.id),lot=t.kind==='lot',picked=selected===t.id
      const accessible=lot?{role:'button',tabIndex:0,'aria-pressed':picked,'aria-label':lotName(t.id)+' '+(site?site.features?.length ? 'Shelter · '+site.features.map(key=>shelterOptions[key].name).join(' · ') : buildings[site.type].name:(t.transit?'Transit lot':'Standard lot')),onClick:()=>onSelect(t.id),onKeyDown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(t.id)}}}:{}
      return <g key={t.id} transform={`translate(${340+(t.x-t.y)*43} ${65+(t.x+t.y)*20})`} {...accessible} className={lot?'dc-lot':''}>
        <polygon className="dc-ground" points={diamond} fill={picked?'#f9db80':t.kind==='road'?'#849597':lot&&!site?(t.transit?'#d0d9ab':'#e1dfbd'):t.kind==='park'?'#a7c49b':'#c6c8ae'} stroke="#9fac9e" strokeWidth=".8"/>
        {t.kind==='road' && <><path d={t.x===3?'M-21 10l42-20':'M-21 -10l42 20'} stroke="#e2d9bc" strokeDasharray="6 5"/></>}
        {t.kind==='park' && <><Tree x={-9} y={-3}/><Tree x={9} y={3}/></>}
        {t.kind==='block' && <Structure/>}
        {site && <Structure type={site.type} features={site.features} building={site.ready>game.month}/>}
        {lot&&!site && <><polygon points="0,-14 29,0 0,14 -29,0" stroke={picked?'#745721':'#81977d'} fill="none" strokeDasharray="3 3"/>
          <text y="3" textAnchor="middle" fontSize="9" fill="#4e6557" fontWeight="700">{picked&&tool?'+':lotName(t.id)}</text></>}
        {picked && tool && !site && <g opacity=".54" pointerEvents="none"><Structure type={tool}/></g>}
        {picked && <polygon points={diamond} fill="none" stroke="#8a591c" strokeWidth="2.6" pointerEvents="none"/>}
      </g>
    })}
    <ResidentLayer {...residents}/>
  </svg>
  <ResidentCard game={game} residents={residents} act={act} onPrograms={onPrograms}/>
  </div>
  </>
}
