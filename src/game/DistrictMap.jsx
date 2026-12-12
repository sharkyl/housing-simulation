import React from 'react'
import { buildings, lotName, tiles } from './districtEngine'

const diamond='0,-20 43,0 0,20 -43,0'
const roads=tiles.filter(t=>t.kind==='road')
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
function Structure({type,building}){
  if(building) return <g><House size={21} height={7} left="#a99578" right="#897a66" roof="#decb9d"/><path d="M-10 0v-39h35m-35 0l-8 8h40l-7-8m-14 0l10 8m3 0v14" fill="none" stroke="#a86a29" strokeWidth="2.5"/><path d="M-14 0v-33" stroke="#dca846" strokeWidth="3"/></g>
  if(type==='homes') return <><House height={48} left="#7ab7aa" right="#458d86" roof="#e2e5cf"/><g transform="translate(1 -48)"><House size={8} height={4} windows={false} left="#9caeaa" right="#819791" roof="#becdc2"/></g></>
  if(type==='market') return <><House height={25} left="#df9b8a" right="#b86e63" roof="#f4c4ac"/><g transform="matrix(1 .47 0 1 -24 -10)">{[0,1,2,3,4].map(i=><rect key={i} x={i*5} width="5" height="5" fill={i%2?'#fcdfb5':'#a34d43'}/>)}</g></>
  if(type==='shelter') return <><House height={17} left="#ddad6a" right="#b48556" roof="#fad391"/><path d="M-24 -17l11 -15 35 14 -22 11Z" fill="#668694" stroke="#465e67"/></>
  return <House size={19} height={34} left="#bac4bb" right="#90a5a1" roof="#e5dac2"/>
}
function Walkers({tile,count}){
  const index=roads.findIndex(t=>t.id===tile.id)
  return Array.from({length:count},(_,i)=>{
    if(i*7%roads.length!==index) return null
    const along=tile.x===3?-1:1, offset=(i%5-2)*2, k=(i*11%29)-14
    return <g key={i} transform={`translate(${k} ${along*k*.46+offset})`} className="dc-walker">
      <g><animateTransform attributeName="transform" type="translate" values={`-8 ${-along*4};8 ${along*4};-8 ${-along*4}`} dur={(4+i%4)+'s'} begin={-i+'s'} repeatCount="indefinite"/>
      <path d="M-1 0v-2m2 2v-2" stroke="#384f52" strokeWidth="1.3"/><rect x="-1.8" y="-6" width="3.6" height="4.6" rx="1" fill={['#a65440','#476a96','#7c5269','#f2bd63'][i%4]}/><circle cy="-7.2" r="1.6" fill={i%2?'#aa765b':'#d2aa87'}/></g></g>
  })
}
export default function DistrictMap({game,selected,onSelect,outside,tool}){
  return <svg className="dc-map" viewBox="0 0 680 365" role="group" aria-label="Buildable district map">
    <defs><pattern id="dc-water" width="40" height="18" patternUnits="userSpaceOnUse"><path d="M4 10q3 2 7 0m16-6h4" fill="none" stroke="#ecf6eb" strokeWidth="1.5" opacity=".55"/></pattern></defs>
    <rect width="680" height="365" fill="#bad9d5"/><rect width="680" height="365" fill="url(#dc-water)"/>
    <path d="M39 185l301 140 301-140v10L340 336 39 196Z" fill="#859d8d"/>
    {ordered.map(t=>{
      const site=game.sites.find(v=>v.id===t.id),lot=t.kind==='lot',picked=selected===t.id
      const accessible=lot?{role:'button',tabIndex:0,'aria-pressed':picked,'aria-label':lotName(t.id)+' '+(site?buildings[site.type].name:(t.transit?'Transit lot':'Standard lot')),onClick:()=>onSelect(t.id),onKeyDown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(t.id)}}}:{}
      return <g key={t.id} transform={`translate(${340+(t.x-t.y)*43} ${65+(t.x+t.y)*20})`} {...accessible} className={lot?'dc-lot':''}>
        <polygon className="dc-ground" points={diamond} fill={picked?'#f9db80':t.kind==='road'?'#849597':lot&&!site?(t.transit?'#d0d9ab':'#e1dfbd'):t.kind==='park'?'#a7c49b':'#c6c8ae'} stroke="#9fac9e" strokeWidth=".8"/>
        {t.kind==='road' && <><path d={t.x===3?'M-21 10l42-20':'M-21 -10l42 20'} stroke="#e2d9bc" strokeDasharray="6 5"/><Walkers tile={t} count={outside}/></>}
        {t.kind==='park' && <><Tree x={-9} y={-3}/><Tree x={9} y={3}/></>}
        {t.kind==='block' && <Structure/>}
        {site && <Structure type={site.type} building={site.ready>game.month}/>}
        {lot&&!site && <><polygon points="0,-14 29,0 0,14 -29,0" stroke={picked?'#745721':'#81977d'} fill="none" strokeDasharray="3 3"/>
          <text y="3" textAnchor="middle" fontSize="9" fill="#4e6557" fontWeight="700">{picked&&tool?'+':lotName(t.id)}</text></>}
        {picked && tool && !site && <g opacity=".54" pointerEvents="none"><Structure type={tool}/></g>}
        {picked && <polygon points={diamond} fill="none" stroke="#8a591c" strokeWidth="2.6" pointerEvents="none"/>}
      </g>
    })}
  </svg>
}
