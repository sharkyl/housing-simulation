import React from 'react'
import { buildings } from './districtEngine.js'

function Crane({height}) {
  return <g strokeLinejoin="round" strokeLinecap="round">
    <path d={`M-27 0V-${height}h6V0Z`} fill="#ffd871" stroke="#774825"/>
    {Array.from({length:Math.floor(height/7)},(_,i)=>
      <path key={i} transform={`translate(-27 ${-7*i})`} d="M0 0L6 -7H0L6 0" stroke="#b16625" strokeWidth=".9" fill="none"/>)}
    <g transform={`translate(0 ${-height})`}>
      <path d="M-36 0L-24 -10L27 0" fill="none" stroke="#415555"/>
      <path d="M-36 0H29V4H-36Z" fill="#ffcd54" stroke="#995924"/>
      <path d="M-35 0l4 4 4 -4 4 4 4 -4 4 4 4 -4 4 4 4 -4 4 4 4 -4 4 4 4 -4 4 4 4 -4 4 4 4 -4" fill="none" stroke="#bc7227"/>
      <path d="M-37 4H-29V11H-37Z" fill="#546773" stroke="#394649"/>
      <path d="M-21 4H-14V12H-21Z" fill="#6a9da4" stroke="#744321" strokeWidth="1.5"/>
      <g className="dc-trolley">
        <rect y="3" x="-3" width="6" height="3" fill="#35484c"/>
        <path className="dc-cable" d="M0 5V14" stroke="#35484c"/>
        <g className="dc-load">
          <path d="M-6 4L0 0L6 4" stroke="#465355" fill="none"/>
          <path d="M-8 4H8V7H-8Z" fill="#eab069" stroke="#8b4d2c"/>
          <path d="M-5 4V7M5 4V7" stroke="#67442e" strokeWidth="1.3"/>
        </g>
      </g>
    </g>
  </g>
}

function Floor({level,delay,color,onRaise}) {
  return <g transform={`translate(0 ${-8*level})`}>
    <g className={delay===null?'':'dc-framing'} onAnimationStart={()=>onRaise(level+1)}
      style={delay===null?undefined:{animationDelay:delay+'s'}}>
      <path d="M-20 0V-8L0 1V9ZM0 9V1L20 -8V0Z" fill={color} fillOpacity=".64"/>
      <path d="M-20 0V-8M-10 4.5V-3.5M0 9V1M10 4.5V-3.5M20 0V-8" stroke="#655748" strokeWidth="2"/>
      <path d="M-21 -8L0 1L21 -8V-6L0 3L-21 -6Z" fill="#8f8072" stroke="#6a5d50" strokeWidth=".6"/>
      <path d="M-21 -8L0 -17L21 -8L0 1Z" fill="#e9dcc2" stroke="#8d8067" strokeWidth=".8"/>
    </g>
  </g>
}

export default function Construction({site,month,center}) {
  const project=buildings[site.type]
  const start=site.started ?? site.ready-project.months
  const levels=site.type==='homes'?5:site.type==='market'||site.features?.includes('private')?3:2
  const progress=elapsed=>Math.ceil(levels*elapsed/(site.ready-start))
  const previous=progress(month-start)
  const visible=progress(month-start+1)
  // The far sidewalk passes behind each floor as soon as its frame rises.
  // Skipped months and reduced motion can complete floors without animating.
  const [raised,setRaised]=React.useState(0)
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const h=8*(reduced?visible:Math.max(raised,previous))
  return <g>
    <clipPath id={'dc-facade-'+site.id}>
      <path transform={`translate(${center.x} ${center.y})`} clipRule="evenodd"
        d={`M-900 -500H900V500H-900Z M-21 0V-${h}L0 -${h+9}L21 -${h}V0L0 9Z`}/>
    </clipPath>
    <path d="M-24 0L0 -11L24 0L0 11Z" fill="#af9978" stroke="#836844"/>
    {Array.from({length:visible},(_,i)=>
      <Floor key={i} level={i} color={project.color} onRaise={setRaised} delay={i<previous?null:1+(i-previous)*5}/>)}
    <Crane height={8*visible+36}/>
    <g transform="translate(0 13)">
      <g className="dc-builder">
        <path d="M-1 0V-5H1V0" stroke="#2f4856" strokeWidth="1.6" fill="none"/>
        <rect x="-2.5" y="-9" width="5" height="5" fill="#ed7c32"/>
        <path d="M-2.5 -6H2.5" stroke="#fff6cf"/>
        <circle cy="-10" r="2.5" fill="#9d5a39"/>
        <path d="M-3 -11Q-2 -16 2 -13L3 -11Z" stroke="#f7c343" fill="#ffdc48"/>
      </g>
    </g>
    <g transform="translate(19 6)">
      <path d="M-3 0H4L0 -8Z" fill="#e86936" stroke="#89402c" strokeWidth=".6"/>
      <path d="M-1.3 -3H1.7" stroke="#fff"/>
    </g>
  </g>
}
