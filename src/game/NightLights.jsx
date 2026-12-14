import React from 'react'
import { tiles } from './districtEngine.js'
import { project, foodCart, benchParks } from './streetMotion.js'

// Match the two isometric faces of House. A different set of windows stays
// lit after midnight in each building. All light passes ignore map input.
function Windows({id,site}) {
  const w=site?23:21
  const h=!site?39:site.type==='homes'?48:site.type==='market'?25:site.features?.includes('private')?25:17
  return [-1,1].map(side=><g key={side} transform={`matrix(${side} -.47 0 1 0 ${w*.47})`}>
    {Array.from({length:Math.floor(h/10)},(_,row)=>[0,1,2].map(col=>{
      const seed=(id*31+row*7+col*11+side*5)%17
      if (seed<3 || (site?.type==='market' && row===1 && side===-1)) return null
      return <rect key={row*3+col} className={'dc-bulb '+(seed<8?'dc-porch':'dc-room')}
        style={{transitionDelay:(seed%7)*.38+'s'}} x={3+col*w*.29} y={4-h+row*9} rx=".4" width={w*.17} height="4.8"
        fill={seed%2?'#ffcc70':'#fff1ab'}/>
    }))}
  </g>)
}
function Lamp({x,y}) {
  return <g transform={`translate(${x} ${y})`} className="dc-lantern">
    <ellipse cy="1" rx="30" ry="12" fill="url(#dc-pool)"/>
    <circle cy="-19" r="15" fill="url(#dc-pool)"/>
    <path d="M-2 -17L-3 -22H3L2 -17Z" fill="#fff3b7"/>
  </g>
}
export const NightLights=React.memo(function NightLights({game,facades}) {
  return <g pointerEvents="none" aria-hidden="true">
    <defs>
      <radialGradient id="dc-pool">
        <stop stopColor="#ffce70" stopOpacity=".68"/><stop offset="1" stopColor="#ffbe57" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id="dc-sundown" x2="1" y2=".45">
        <stop stopColor="#ffb24f"/><stop offset=".55" stopColor="#df7271"/><stop offset="1" stopColor="#633c86"/>
      </linearGradient>
    </defs>
    <rect className="dc-golden" x="-900" y="-1100" width="2480" height="2500" fill="url(#dc-sundown)"/>
    <rect className="dc-shade" x="-900" y="-1100" width="2480" height="2500" fill="#071534"/>
    {tiles.map(tile=>{
      const {id}=tile
      const site=game.sites.find(s=>s.id===id && s.ready<=game.month)
      const {x,y}=project(tile.x,tile.y)
      const lit=site || tile.kind==='block'
      const park=tile.kind==='park' && id && id!==foodCart && !benchParks.includes(id)
      // A taller building on the next diagonal can hide the lower windows.
      const front=facades.find(b=>b.x===x && b.y===y+40)
      return <g key={id} clipPath={front?`url(#dc-facade-${front.id})`:undefined}>
        <g transform={`translate(${x} ${y})`}>
        {lit && <>
          <ellipse cx="8" cy="10" rx="24" ry="8" fill="url(#dc-pool)" className="dc-lantern"/>
          <Windows id={id} site={site}/>
          {site?.type==='shelter' && <path className="dc-porch dc-bulb" d="M8 7V-3L14 -6V4Z" fill="#ffdf91"/>}
        </>}
        {park ? <Lamp x={-21} y={0}/>:null}
        {id===0 && <g className="dc-lantern">
          <circle cy="-40" r="31" fill="url(#dc-pool)" opacity=".55"/>
          <path d="M7 7V-3Q11 -13 15 -7V3Z" fill="#ffe097"/>
          <ellipse cy="12" rx="29" ry="10" fill="url(#dc-pool)"/>
        </g>}
        {tile.kind==='road' && Math.abs(tile.x+tile.y-6)===2 &&
          <Lamp x={tile.x===3?17:-17} y={8}/>}
        </g>
      </g>
    })}
  </g>
})
