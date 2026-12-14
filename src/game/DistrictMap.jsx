import React from 'react'
import { Bay, ClockTower, Plot } from './Harbor'
import { buildings, lotName, shelterOptions, tiles } from './districtEngine'

import { benchParks, foodCart, project } from './streetMotion.js'
import { NightLights } from './NightLights.jsx'
import Construction from './Construction.jsx'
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
function Park({id}){
  if(id===foodCart) return <g>
    <ellipse cy="1" rx="17" ry="5" fill="#547553" opacity=".4"/>
    <path d="M-12 -12H10V-1H-12Z" fill="#40958a" stroke="#385157"/>
    <path d="M10 -12l6 -3v11l-6 3" fill="#286a6a" stroke="#385157"/>
    <path d="M-14 -12l6 -4h25l-6 4Z" fill="#ffedbd" stroke="#81512f"/>
    {[-8,7].map(x=><circle key={x} cx={x} r="2.4" fill="#ffdc99" stroke="#36494a" strokeWidth="1.4"/>)}
    <path d="M-8 -7H7" stroke="#fecc6c" strokeWidth="2"/>
    <path d="M0 -14V-31" stroke="#674732" strokeWidth="1.6"/>
    {[-9,5].map(x=><path key={x} transform={`translate(${x} -14)`} d="M-3 -2H4Q1 4 -3 -2" fill="#fff4cc" stroke="#a26d37"/>)}
    <path d="M-17 -21Q-11 -31 0 -31Q11 -31 17 -21Q1 -15 -17 -21" fill="#fff2ca" stroke="#904436"/>
    <path d="M-17 -21Q-11 -31 0 -31Q-8 -28 -10 -19ZM-4 -18L0 -31L4 -18ZM10 -19Q8 -28 0 -31Q11 -31 17 -21Z" fill="#d74e37"/>
  </g>
  return <>
    <Tree x={7} y={-6}/>
    {benchParks.includes(id) ? <g transform="matrix(1 .46 0 1 -4 7.5)">
      <ellipse rx="15" ry="3.5" fill="#516552" opacity=".35"/>
      <path d="M-11 0V-9M9 0V-9M-8 1V-3M12 1V-3" stroke="#344d48" strokeWidth="1.5"/>
      <path d="M-14 -9H12V-5H-14Z M-14 -4H12L15 -2H-11Z" fill="#d68a4d" stroke="#71432a" strokeWidth=".7"/>
      <path d="M-13 -8H11M-12 -3.4H12" stroke="#ffd48d" strokeWidth=".85"/>
    </g> : <g stroke="#435e55">
      <path d="M-21 0v-16M-19 -16h-4" strokeWidth="1.6"/>
      <path d="M-23 -16L-24 -22H-18L-19 -16Z" fill="#fff4ae"/>
      <path d="M-25 -22L-21 -25L-17 -22Z" fill="#44625a"/>
      <path d="M-17 1V-4L0 -12V-7M-9 -8V-3" fill="none" strokeWidth="1.2"/>
    </g>}
    {[-22,-18,-14].map((x,i)=><circle key={x} cx={x} cy={-4-i%2*2} r="1.3" fill={i===1?'#fa9163':'#fff5ae'}/>)}
  </>
}
function Structure({type,features=[]}){
  if(type==='homes') return <><House height={48} left="#7ab7aa" right="#458d86" roof="#e2e5cf"/><g transform="translate(1 -48)"><House size={8} height={4} windows={false} left="#9caeaa" right="#819791" roof="#becdc2"/></g></>
  if(type==='market') return <>
    <House height={25} left="#df9b8a" right="#b86e63" roof="#f4c4ac"/>
    <path d="M5 8V-4L14 -8V4Z" fill="#374f50"/>
    <g transform="matrix(1 .47 0 1 -24 -13)">
      <rect x="1" y="3" width="23" height="9" fill="#694339"/>
      {[0,1,2,3,4].map(i=><path key={i} transform={`translate(${5*i})`} d="M0 0H5V5Q2.5 8 0 5Z" fill={i%2?'#fcdfb5':'#a33e35'}/>)}
      {['#eb5134','#a9c955','#ffbb38'].map((color,i)=><g key={color} transform={`translate(${8*i})`}>
        <path d="M0 10H8V15H0Z" fill="#c08751" stroke="#885533" strokeWidth=".6"/>
        <circle cx="4" cy="8" r="1.6" fill={color}/><circle cx="2" cy="9.6" r="1.7" fill={color}/><circle cx="6" cy="9.6" r="1.7" fill={color}/>
      </g>)}
    </g>
  </>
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

export default function DistrictMap({game, residents, panel, tool, open, ticking, advance, onLight, sunset}) {
  const facades=React.useMemo(()=>ordered.flatMap(tile=>{
    const site=game.sites.find(s=>s.id===tile.id)
    const center={...project(tile.x,tile.y),id:tile.id}
    if (site?.ready>game.month) return [{...center,height:40,width:21}]
    if (tile.kind==='park' && tile.id!==0) {
      if(tile.id===foodCart) return [{...center,height:31,width:17,
        outline:'M-12 0V-15H-1V-18L-17 -21Q0 -42 17 -21L1 -18V-15H16V-4L10 0Z'}]
      return [{...center,x:center.x+7,y:center.y-6,height:26,width:9,
        outline:'M-8 -9Q-10 -17 -2 -25Q2 -29 7 -18Q13 -7 2 -7H1V0H-1V-7Z'}]
    }
    if (!site && tile.kind!=='block' && tile.id!==0) return []
    const height=tile.id===0?72:site?.type==='homes'?48:site?.type==='market'?25:
      site?.type==='shelter'?(site.features?.includes('private')?31:23):39
    const w=tile.kind==='block'?21:23
    const outline=tile.id===0?'M-23 0V-24L-12 -31V-51L0 -71L12 -51V-31L23 -24V0L0 10Z':
      `M-${w} 0V-${height}L0 -${height+11}L${w} -${height}V0L0 10Z`
    return [{...center,outline,height,width:w}]
  }),[game.sites,game.month])
  const hall = () => open('hall')
  // The construction sign retires as soon as the player builds anywhere.
  const example = game.sites.length===1 ? 32 : null
  return <svg className={residents.paused?'dc-map dc-paused':'dc-map'} viewBox="0 -37 680 397" role="group" aria-label="Bay District. Choose a plot to build, a neighbor to meet, or the clock tower for City Hall.">
    <defs>
      {facades.filter(b=>b.outline).map(b=><clipPath id={'dc-facade-'+b.id} key={b.id}>
        <path transform={`translate(${b.x} ${b.y})`} clipRule="evenodd" d={'M-900 -500H900V500H-900Z '+b.outline}/>
      </clipPath>)}
    </defs>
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
      const center=project(t.x,t.y)
      return <g key={t.id} transform={`translate(${center.x} ${center.y})`} {...props}>
        {props.role && <title>{label}</title>}
        <polygon className="dc-ground" points={diamond} fill={t.kind==='road'?'#829397':lot&&!site?'#f4e6c6':t.kind==='park'?'#9cbf7e':'#dbc9a6'} stroke={t.kind==='road'?'#829397':'#93a57b'} strokeWidth=".7"/>
        {t.kind!=='road' && <polygon points="0,-18.6 40,0 0,18.6 -40,0" fill="none" stroke="#e5d6b4" strokeWidth="2.35"/>}
        {t.kind==='road' && t.id!==24 && <g transform={t.x===3?'scale(-1 1)':undefined}>
          <path d="M-22 -10L21 10" stroke="#fff0c6" strokeWidth="1.2" strokeDasharray="6 6"/>
          <path d="M-38 -2L5 18M-5 -18L38 2" stroke="#d9d3bd" strokeWidth="4.8"/>
          {Math.abs(t.x+t.y-6)===2 && <g transform="translate(-17 8)" stroke="#3c5657">
            <path d="M0 1V-17" strokeWidth="1.6"/><path d="M-2 -17L-3 -22H3L2 -17Z" fill="#ffeabe"/>
            <path d="M-4 -22L0 -25L4 -22Z" fill="#365761"/>
          </g>}
          {Math.abs(t.x+t.y-6)===1 && <path d="M-13 6L13 -6" stroke="#fff8e3" strokeWidth="6" strokeDasharray="2 2"/>}
        </g>}
        {t.kind==='park' && !tower && <Park id={t.id}/>}
        {lot&&!site && <Plot tile={t} sign={t.id===example && !picked}/>}
        {(site||rental||tower) && <ellipse cy="3" cx="4" rx="26" ry="9" fill="#4c6449" opacity=".23"/>}
        <g className="dc-model">
          {tower && <ClockTower month={game.month} ticking={ticking} advance={advance} onLight={onLight} sunset={sunset}/>}
          {rental && <Structure/>}
          {site && (site.ready>game.month ? <Construction site={site} month={game.month} center={center}/> :
            <g className={site.ready===game.month && game.month>0?'dc-opened':''}>
              <Structure type={site.type} features={site.features}/>
            </g>)}
        </g>
        {lot&&!site && <g className={picked?'dc-preview selected':t.id===example && !panel && !game.month?'dc-preview dc-example':'dc-preview'} pointerEvents="none">
          <Structure type={picked?tool:'shelter'}/>
        </g>}
        {props.role && <polygon className={picked?'dc-outline selected':'dc-outline'} points={diamond} pointerEvents="none"/>}
      </g>
    })}
    <NightLights game={game} facades={facades}/>
    <ResidentLayer buildings={facades} {...residents}/>
  </svg>
}
