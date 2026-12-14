import React, { useLayoutEffect, useRef, useState } from 'react'

// Everything in the bay uses the same 43:20 projection as the district.
function Sailboat({x,y,scale=1,color}) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <ellipse cy="3" rx="21" ry="4" fill="#226e80" opacity=".25"/>
    <path className="dc-wake" d="M-28 2q7 2 13 1M6 6q11 1 18 -2M-17 8h10" stroke="#d2f5ec" fill="none"/>
    <g className="dc-bob" style={{animationDelay:-(x%5)+'.2s',animationDuration:(3+scale)+ 's'}}>
      <path d="M-18 -3L-9 -6 19 -4 5 2 -12 1Z" fill="#9b6143"/>
      <path d="M-18 -3Q1 0 19 -4L12 2Q-5 7 -15 1Z" fill="#fffbdf" stroke="#335762" strokeWidth=".8"/>
      <path d="M-15 0Q1 4 15 -1" fill="none" stroke={color} strokeWidth="1.5"/>
      <path d="M-2 -4V-35" stroke="#425d62" strokeWidth="1.3"/>
      <path d="M-3 -32Q-15 -19 -17 -7L-3 -5Z" fill={color}/>
      <path d="M0 -30L15 -7 -1 -5Q5 -14 0 -30Z" fill="#fffae4"/>
      <path d="M-2 -35l-9 2 9 2Z" fill="#e56641"/>
      <circle className="dc-beacon" cx="-2" cy="-35" r="1.9" fill="#fff4ba"/>
    </g>
  </g>
}

export function Bay(){
  return <g aria-hidden="true">
    <defs>
      <radialGradient id="dc-sea">
        <stop offset=".43" stopColor="#9dd7c9"/><stop offset=".78" stopColor="#7cbec1"/><stop offset="1" stopColor="#69acb6"/>
      </radialGradient>
      <pattern id="dc-wave" width="112" height="74" patternUnits="userSpaceOnUse">
        <path d="M3 10q4 2 8 0t8 0M55 50q4 2 8 0t7 0M80 24h5M92 21h8M19 68h10M41 31h11M37 34h4" fill="none" stroke="#eaffef" strokeLinecap="round" strokeWidth="1.2" opacity=".32"/>
        <path d="M58 55h17M8 16h5M83 28h13M18 46h7" stroke="#276f81" strokeWidth="1.5" opacity=".12"/>
      </pattern>
      <pattern id="dc-stone" width="11" height="6" patternUnits="userSpaceOnUse" patternTransform="skewY(25)">
        <path d="M0 0H11M0 0V3H11M5 3V6" stroke="#355e60" strokeWidth=".6" fill="none" opacity=".35"/>
      </pattern>
    </defs>
    <rect x="-900" y="-1100" width="2480" height="2500" fill="#69acb6"/>
    <ellipse cx="340" cy="179" rx="535" ry="341" fill="url(#dc-sea)"/>
    <rect className="dc-tide" x="-900" y="-1100" width="2480" height="2500" fill="#18487b"/>
    <path d="M340 32L675 188 340 364 6 188Z" fill="#b7e6cc" opacity=".42"/>
    <path d="M340 44L657 192 340 349 22 192Z" fill="#fff8d6" opacity=".37"/>
    <rect className="dc-ripples" x="-900" y="-1100" width="2480" height="2500" fill="url(#dc-wave)"/>
    <path d="M39 193L340 334 641 193 643 202 341 345 39 200Z" fill="#397a7b" opacity=".45"/>
    <path d="M39 185L340 325 641 185v12L340 337 39 197Z" fill="#9da995" stroke="#4a7772" strokeWidth=".7"/>
    <rect className="dc-tide" x="-900" y="-1100" width="2480" height="2500" fill="#18487b"/>
    <path d="M340 325L641 185v12L340 337Z" fill="#718e87"/>
    <path d="M39 185L340 325 641 185v12L340 337 39 197Z" fill="url(#dc-stone)"/>
    <path d="M39 186L340 326 641 186" stroke="#fff0cb" strokeWidth="2" fill="none"/>
    <path d="M469 132L1162 -189" stroke="#457c82" strokeWidth="20" opacity=".7"/>
    {Array.from({length:10},(_,i)=><path key={i} transform={`translate(${500+i*32} ${117-i*14.82})`} d="M0 0v10l4 2V0" fill="#506f74"/>)}
    <path d="M469 125L1162 -196" stroke="#f6dfb3" strokeWidth="21"/>
    <path d="M469 125L1162 -196" stroke="#7b8d91" strokeWidth="17"/>
    <path d="M469 125L1162 -196" stroke="#ffedc5" strokeDasharray="6 6"/>
    <Sailboat x={109} y={78} scale={1.12} color="#ce573d"/>
    <Sailboat x={554} y={304} scale={.88} color="#e79839"/>
    <Sailboat x={410} y={-62} scale={.72} color="#ae4b33"/>
    <Sailboat x={237} y={391} scale={.8} color="#28667b"/>
    {[[171,26],[155,34],[185,37],[578,97],[590,89],[126,288],[146,285]].map(([x,y])=>
      <path className="dc-gull" key={x} d={`M${x} ${y}q4 -2 6 2q2 -3 6 -2`} fill="none" stroke="#fffce6" strokeWidth="1.5" strokeLinecap="round"/>)}
    {[[98,240],[178,283],[497,289],[593,243],[50,134],[558,115]].map(([x,y])=>
      <g key={x} transform={`translate(${x} ${y})`}><ellipse rx="5" ry="1.4" fill="#e4fff0"/><g className="dc-bob" style={{animationDelay:-(x%4)+'s'}}><circle className="dc-beacon" cy="-8" r="1.6" fill="#fff7c4"/><path d="M-2.5 0L-1 -7H1L2.5 0Z" fill="#d85642"/><path d="M-2 -3H2" stroke="#fffcde" strokeWidth="1.4"/></g></g>)}
  </g>
}

// Account only for visible map time. The same elapsed time drives the clock
// face and the turn, so a pause can never put the two out of sync.
const monthMs = 60000
export function lightAt(turn) {
  return turn<.47?'day':turn<.58?'dusk':turn<.77?'night':turn<.92?'late':'dawn'
}
function useClock(month, ticking, advance, onLight, sunset) {
  const elapsed = useRef(0)
  const [turn, setTurn] = useState(0)
  useLayoutEffect(()=>{
    elapsed.current = 0
    setTurn(0)
  },[month])
  useLayoutEffect(()=>{
    if(sunset?.month===month) {
      elapsed.current=monthMs*sunset.turn
      setTurn(sunset.turn)
    }
  },[sunset,month])
  const phase=lightAt(turn)
  useLayoutEffect(()=>onLight(phase),[phase,onLight])
  useLayoutEffect(()=>{
    if (!ticking) return
    let last, timer
    function update(){
      if (document.hidden) return
      const now = performance.now()
      elapsed.current += now - last
      last = now
      if (elapsed.current >= monthMs) {
        clearInterval(timer)
        advance()
      } else setTurn(elapsed.current / monthMs)
    }
    function visibility(){
      clearInterval(timer)
      if (!document.hidden) {
        last = performance.now()
        timer = window.setInterval(update, 200)
      }
    }
    visibility()
    document.addEventListener('visibilitychange',visibility)
    return ()=>{
      clearInterval(timer)
      document.removeEventListener('visibilitychange',visibility)
    }
  },[month,ticking,advance])
  return turn
}

const names = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC']
export function ClockTower({month,ticking,advance,onLight,sunset}){
  const turn = useClock(month,ticking,advance,onLight,sunset)
  return <g stroke="#354e4b" strokeLinejoin="round" strokeWidth=".85">
    <path d="M-27 1L0 -12 27 1 0 14Z" fill="#e9d5b7"/>
    <path d="M-23 -24L0 -13V10L-23 0Z" fill="#fff0c9"/>
    <path d="M0 -13L23 -24V0L0 10Z" fill="#ce9b6a"/>
    <path d="M-26 -24L0 -38 26 -24 0 -11Z" fill="#478879"/>
    <path d="M-26 -24L0 -38V-11Z" fill="#80ba9f"/>
    {[-1,1].map(side=><g key={side} transform={`matrix(${side} -.47 0 1 0 10)`}>
      <path d="M7 0V-10A4 4 0 0 1 15 -10V0" fill="#436269"/>
      <path d="M3 -18V-1M19 -18V-1" stroke="#fff8de" strokeWidth="2.3"/>
      <path d="M0 -18H23" stroke="#7e543c" strokeWidth="1.5"/>
    </g>)}
    <path d="M-12 -52L0 -46 12 -52V-24L0 -18 -12 -24Z" fill="#ffe5aa"/>
    <path d="M0 -46L12 -52V-24L0 -18Z" fill="#d4a671"/>
    <path d="M-13 -31L0 -25 13 -31" stroke="#8f613c" strokeWidth="2" fill="none"/>
    <path d="M-16 -51L0 -71 16 -51 0 -43Z" fill="#2f766b"/>
    <path d="M-16 -51L0 -71V-43Z" fill="#76aa8d"/>
    <path d="M0 -71V-83" strokeWidth="1.4"/>
    <path d="M0 -83Q6 -86 15 -82L11 -79 15 -76Q7 -80 0 -76Z" fill="#df6041"/>
    <circle cy="-70" r="2.1" fill="#f8bf54"/>
    <g className="dc-clock" transform="translate(0 -40)">
      <circle r="14.5" fill="#faaf3d" stroke="#604129" strokeWidth="1.3"/>
      <circle r="12.5" fill={turn>.85?'#ffdf8b':'#fffae5'}/>
      {Array.from({length:12},(_,i)=><path key={i} d="M0 -11.4v1.6" transform={`rotate(${30*i})`}/>)}
      <path d="M0 1V-7" strokeLinecap="round" strokeWidth="2.2" transform={`rotate(${(month+2+turn)*30})`}/>
      <path className="dc-minute" d="M0 2V-10" stroke="#c14925" strokeLinecap="round" strokeWidth="1.5" transform={`rotate(${turn*360})`}/>
      <circle r="1.4" fill="#a1452b"/>
    </g>
    <g key={month} className="dc-calendar">
      <rect x="-12" y="-24" width="24" height="11" fill="#214c4a" stroke="#ffdc94" rx="1.6"/>
      <text x="0" y="-15.8" textAnchor="middle" fontSize="7.6" fontWeight="800" fill="#fff5cf" stroke="none">{names[month%12]}</text>
    </g>
  </g>
}

export function Plot({tile,sign}){
  const color = tile.transit ? '#c5d886' : '#ecd197'
  return <g>
    <polygon points="0,-17 37,0 0,17 -37,0" fill={color} stroke="#9f9c69" strokeWidth=".65"/>
    <path d="M-22 -1l8 -4m18 16l7 -3m6 -12l4 2M-6 4l4 2" stroke="#817858" strokeLinecap="round" strokeWidth="1.4" opacity=".24"/>
    <path d="M-26 0l5 -2M0 -12l6 3M21 2l5 -2M-6 9l6 3" stroke="#fff6d3" strokeWidth="1.25" fill="none"/>
    {sign ? <g className="dc-build-sign">
      <path d="M-11 6V-8M11 6V-8" stroke="#805231" strokeWidth="2.3"/>
      <rect x="-17" y="-13" width="34" height="13" rx="1.8" fill="#f9b345" stroke="#754522" strokeWidth="1"/>
      <text y="-3.7" textAnchor="middle" fill="#493324" fontWeight="900" fontSize="8.3">BUILD</text>
    </g> : (tile.id%3===2 || tile.id===8) && <g transform="translate(-8 -4)">
      <path d="M0 3v-10m9 14V-3" stroke="#735835" strokeWidth="1.7"/>
      <path d="M-2 -7L11 -1V3L-2 -3Z" fill="#fff8dc" stroke="#89563d" strokeWidth=".55"/>
      <path d="M0 -6l2 5m3 -3l2 5" stroke="#e16b39" strokeWidth="2"/>
    </g>}
  </g>
}
