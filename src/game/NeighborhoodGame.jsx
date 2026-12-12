import React, { useEffect, useReducer, useRef, useState } from 'react'
import { ArrowRight, BedDouble, Building2, Hammer, Heart, Landmark, Store, Users, Wallet } from 'lucide-react'
import HomelessPolicyGame from './HomelessPolicyGame'
import DistrictMap from './DistrictMap'
import { arrivals, ballots, buildings, districtTurn, ledger, limit, lotName, nextOpening, restoreDistrict, marketBonus, plan, programs, shelterOptions, startDistrict, TERM, tiles } from './districtEngine'
import { acceptsBed } from './housingPaths'
import { Advisor, Welcome } from './DistrictGuide'
import './neighborhood.css'

const purpose = {
  shelter: 'Get people indoors while they look for a home.',
  homes: 'Give residents a permanent home and free up shelter beds for others.',
  market: 'Fund services with tax revenue and connect trainees with jobs.',
}

const icons={shelter:BedDouble, homes:Building2, market:Store}
const cash=n=>(n<0?'−':'')+'$'+Math.abs(n)+'k'
const signed=n=>(n>0?'+':'')+cash(n)
const date=month=>new Date(2027,month,1).toLocaleDateString('en-US',{month:'short',year:'numeric'})
const saveKey = 'bay-district-term-v1'
function loadDistrict(){
  try {
    const saved = JSON.parse(window.localStorage.getItem(saveKey))
    if(saved && Number.isInteger(saved.month) && saved.month >= 0 && saved.month <= TERM &&
       Number.isFinite(saved.cash) && Number.isFinite(saved.popularity) &&
       Array.isArray(saved.sites) && Array.isArray(saved.teams)) return restoreDistrict(saved)
  } catch { /* Storage can be unavailable in private browsing. */ }
  return startDistrict()
}
function Council({game,act}){
  const ballot=ballots[game.ballot]
  return <section className="dc-decision" aria-label="Council vote"><Landmark size={24}/><small>COUNCIL VOTE</small><h2>{ballot.title}</h2><p>{ballot.detail}</p>
    {ballot.choices.map((c,i)=><button key={c.effect} disabled={c.cost>0 && game.cash<c.cost} onClick={()=>act({kind:'vote',index:i})}><b>{c.label}</b><span>{c.hint}</span></button>)}</section>
}
function TeamPanel({game,act}){
  return <div className="dc-teams"><p>{3-game.teams.length} of 3 teams available · One training slot</p>
    {Object.entries(programs).map(([type,p])=>{
      const action={kind:'team',type}, why=limit(game,action)
      return <div key={type} className="dc-program"><h3>{p.name}</h3><span>{p.effect}</span><small>{cash(p.cost)} to start · {p.months} mo to launch · {cash(p.upkeep)}/mo</small>
        <button disabled={!!why} onClick={()=>act(action)}>{why || 'Assign team'}</button></div>
    })}
    {game.teams.map((t,i)=><div className="dc-team" key={i}><span>{programs[t.type].name} · {t.ready>game.month?'ready in '+(t.ready-game.month)+' mo':'active'}</span><button disabled={game.cash<=0} onClick={()=>act({kind:'release',index:i})}>Release</button></div>)}</div>
}
function ShelterOptions({game, features, setFeatures}) {
  const outside = game.roster.filter(p=>!p.sheltered)
  const willing = outside.filter(p=>acceptsBed(p,features)).length
  return <div className="dc-options" role="group" aria-label="Shelter options">
    {Object.entries(shelterOptions).map(([key, option])=>{
      const checked = features.includes(key)
      return <label key={key}>
        <input type="checkbox" checked={checked} onChange={()=>setFeatures(checked ? features.filter(f=>f!==key) : [...features,key])}/>
        <span><b>{option.name}</b><small>+{cash(option.cost)} · +{cash(option.upkeep)}/mo</small>
          <em>{option.benefit}</em></span>
      </label>
    })}
    <p aria-live="polite"><b>{willing} of {outside.length}</b> outside would take a bed here today.</p>
  </div>
}

function SiteDetails({game, site}) {
  const b = plan(site.type,site.id,site.features)
  const wait = site.ready - game.month
  const shelter = site.type==='shelter'
  const beds = shelter && ledger(game).shelters.find(v=>v.id===site.id)?.beds
  const occupants = game.roster.filter(p=>p.shelterId===site.id)
  const helped = occupants.filter(p=>!acceptsBed(p)).length
  return <div className="dc-inspect"><small>LOT {lotName(site.id)}</small><h3>{b.name}</h3>
    {shelter && <p>{b.features.length ? b.features.map(k=>shelterOptions[k].name).join(' · ') : 'Shared rooms · Overnight only'}</p>}
    {wait>0 ? <p>Opens in {wait} {wait===1?'month':'months'}.</p>
      : site.type==='homes' ? <p>{site.occupied} of {b.capacity} homes occupied.</p>
      : shelter ? <><p><b>{occupants.length} of {beds}</b> beds occupied.</p>
        {!!helped && <p>{helped} {helped===1?'guest needs':'guests need'} the extra services here to stay indoors.</p>}</>
      : <p>Open market · {cash(b.income+marketBonus(game,site.id))} income per month.</p>}
    {shelter && <p className="dc-spec">{wait>0 && b.capacity+' beds · '}{cash(b.upkeep)}/mo upkeep</p>}
    <p>Choose an empty lot to build.</p></div>
}

function BuildPanel({game,type,setType,selected,act}){
  const [features,setFeatures]=useState([])
  const used=game.sites.find(v=>v.id===selected)
  const b=plan(type,selected,features)
  const income=b.income+(type==='market'&&selected!==null?marketBonus(game,selected):0)
  const action={kind:'build',type,id:selected,features:b.features}
  const blocked=selected===null?'Select an empty lot':limit(game,action)
  const shelter=type==='shelter'
  return <><div className="dc-tools">{Object.entries(buildings).map(([key,item])=>{
    const Icon=icons[key]
    return <button key={key} aria-pressed={key===type} onClick={()=>setType(key)}><i style={{background:item.color}}><Icon size={20}/></i><span><b>{key==='shelter'?'Shelter':item.name}</b><small>{cash(item.cost)}+ · {item.months} mo</small></span></button>
  })}</div>
  {used ? <SiteDetails game={game} site={used}/> :
    <div className="dc-inspect"><small>{selected===null?'PROJECT PREVIEW':'LOT '+lotName(selected)+' · '+(tiles[selected].transit?'TRANSIT FRONTAGE':'STANDARD LOT')}</small>
      <h3>{b.name}{shelter && ' · '+b.capacity+' beds'}</h3><p>{purpose[type]}</p>
      {shelter ? <ShelterOptions game={game} features={features} setFeatures={setFeatures}/>
        : <p className="dc-spec">{type==='homes'?b.capacity+' permanent homes. Up to 4 move-ins a month.':'+$3k per adjoining occupied apartment building, up to $6k.'}</p>}
      <div className="dc-facts"><span>Opens in <b>{b.months-(type==='homes'&&game.fastHomes?1:0)} mo</b></span><span>Income <b>+{cash(income)}/mo</b></span><span>Upkeep <b>{cash(b.upkeep)}/mo</b></span></div>
      <button className="dc-primary" disabled={!!blocked} onClick={()=>{act(action);setFeatures([])}}>{blocked ? (selected===null?'From ':'')+cash(b.cost)+' · '+blocked : 'Build for '+cash(b.cost)}</button>
    </div>}</>
}
export default function NeighborhoodGame(props){
  const [practice] = useState(()=>new URLSearchParams(window.location.search).get('practice') === '1')
  const [game,dispatch]=useReducer(districtTurn,null,practice ? startDistrict : loadDistrict)
  const [seenMonth,setSeenMonth]=useState(game.month)
  const flash = game.news && game.month !== seenMonth ? game.news : null
  function act(action) {
    setSeenMonth(action.kind === 'restart' ? 0 : game.month)
    dispatch(action)
  }
  useEffect(() => {
    if (!flash) return
    const banner = document.querySelector('.dc-flash')
    if (banner?.getBoundingClientRect().top < 0) banner.scrollIntoView({block:'start'})
    const timer = window.setTimeout(()=>setSeenMonth(flash.month), 11000)
    return () => window.clearTimeout(timer)
  }, [flash])
  const [type,setType]=useState('shelter'),[tab,setTab]=useState('build'),[selected,setSelected]=useState(null)
  const [full,setFull]=useState(()=>new URLSearchParams(window.location.search).get('autostart')==='1')
  const [welcome, setWelcome] = useState(() => {
    try { return !window.localStorage.getItem('bay-district-welcome-v1') }
    catch { return true }
  })
  function closeWelcome() {
    setWelcome(false)
    try { window.localStorage.setItem('bay-district-welcome-v1', 'seen') } catch { /* Browsing without storage. */ }
  }
  const [termKey, setTermKey] = useState(0)
  const rules = useRef(null)
  const [confirmReset,setConfirmReset]=useState(false)
  useEffect(()=>{
    if (practice) return
    try { window.localStorage.setItem(saveKey,JSON.stringify(game)) } catch { /* The current term still runs in memory. */ }
  },[game,practice])
  if(full) return <><button className="dc-back" onClick={()=>setFull(false)}>← Return to Bay District</button><HomelessPolicyGame {...props}/></>
  const book=ledger(game), next=ledger(game,game.month+1), finished=game.month===TERM, won=game.popularity>=55&&game.cash>=0
  const opening=nextOpening(game)
  const crews=2-game.sites.filter(v=>v.ready>game.month).length
  const restart=()=>{rules.current.close();setTermKey(key=>key+1);act({kind:'restart'});setSelected(null);setTab('build');setType('shelter');setConfirmReset(false)}
  return <main className="dc-game">
    {welcome && <Welcome onClose={closeWelcome}/>}
    <nav className="dc-nav"><a href="/">← Housing Sim</a><button onClick={()=>setWelcome(true)}>How to play</button><button onClick={()=>setFull(true)}>Full policy simulator ↗</button></nav>
    <header className="dc-title"><div><small className={practice ? 'dc-practice' : ''}>{practice ? 'PRACTICE · UNSAVED' : 'CITY MANAGEMENT'}</small><h1>Bay District</h1></div><span>{date(game.month)}<small>{finished?'Election day':'Election in '+(TERM-game.month)+' mo'}</small></span></header>
    <section className="dc-meters" aria-label="City dashboard">
      <div><Wallet/><span><b>Treasury</b><strong>{cash(game.cash)}</strong><small>{signed(next.net)} next month</small></span></div>
      <div><Heart/><span><b>Popularity</b><strong>{game.popularity}%</strong><small>{game.month>0 ? (game.approvalChange>0?'+':'')+game.approvalChange+' last month' : '55% to win'}</small><meter min="0" max="100" value={game.popularity} aria-label="Popularity"/></span></div>
      <div><Users/><span><b>Sleeping outside</b><strong>{book.outside}</strong><small>{book.sheltered} in shelter · {book.beds-book.sheltered} open {book.beds-book.sheltered===1?'bed':'beds'}</small></span></div>
    </section>
    <dialog className="dc-welcome dc-rules" ref={rules} aria-labelledby="dc-rules-title" onClose={()=>setConfirmReset(false)}>
      <h2 id="dc-rules-title">City books &amp; election rules</h2>
      <p>Win the election with at least 55% popularity and a solvent treasury. Advance time when your orders are ready.</p>
        <p>Next month: {cash(next.income)} in taxes and grants, {cash(next.upkeep)} in operating costs. Buildings start earning and charging upkeep when they open.</p>
        <p>Popularity rises with 18 or fewer people outside and falls above 18. More than 32 people relying on shelter costs 3 points a month. Debt costs another 4 points per month and freezes new orders.</p>
        <p>Outreach teams help with applications and shelter visits. Residents can move straight into housing. Each month, up to one person plus one per 12 occupied beds can find a home elsewhere, up to three in total.</p>
        {!finished && (confirmReset ? <p>Start over from January? <button onClick={restart}>Restart term</button> <button onClick={()=>setConfirmReset(false)}>Keep playing</button></p> : <p><button onClick={()=>setConfirmReset(true)}>Start over</button></p>)}
      <button className="dc-primary" onClick={()=>rules.current.close()}>Back to the map</button>
    </dialog>
    <div className="dc-layout"><section className="dc-board">
      {flash ? <section className="dc-flash" key={game.month} role="status">
        <div><small>NEWSFLASH · {date(game.month)}</small><h3>{flash.headline}</h3><p>{flash.summary}</p></div>
        <button onClick={()=>setSeenMonth(game.month)} aria-label="Dismiss newsflash">×</button>
      </section> : null}
      <Advisor hidden={!!flash} key={'advisor-'+termKey} game={game} book={book} next={next}/>
      <DistrictMap key={'map-'+termKey} paused={welcome} game={game} tool={type} act={act} flash={flash} onPrograms={()=>{setTab('programs');document.querySelector('.dc-panel')?.scrollIntoView({block:'nearest'})}} selected={selected} onSelect={id=>{setSelected(id);setTab('build')}} onRules={()=>rules.current.showModal()}/>
      <div className="dc-legend"><span><Hammer size={14}/>{crews}/2 crews free</span><span><i/> Standard lot</span><span className="dc-transit"><i/> Transit lot</span><span className="dc-rental"><i/> Private rentals</span>{game.teams.some(t=>t.type==='outreach') && <span>▼ Outreach visit</span>}</div>
      <div className="dc-month"><div><small>{game.month?'MONTHLY DISPATCH':'FIRST MOVE'}</small><p role="status">{flash && game.report===flash.summary ? (book.outside && book.beds>book.sheltered ? 'Open beds don’t suit everyone. Check residents’ needs.' : flash.local+' lost a rental here · '+(flash.arrivals.length-flash.local)+' came into the district') : game.report}</p></div>
      {opening?.months>1 && <button className="dc-wait" onClick={()=>act({kind:'wait'})}>Wait {opening.months} months<small>{opening.reason}</small></button>}
      {!finished&&<button className="dc-primary" disabled={!!game.ballot} onClick={()=>act({kind:'advance'})}>Next month <ArrowRight size={16}/></button>}</div>
    </section><aside className="dc-panel">
      {finished?<section className="dc-decision"><Landmark/><small>ELECTION RESULTS</small><h2>{won?'You won another term.':'The district voted for change.'}</h2>
        <p>{game.popularity}% approval · {cash(game.cash)} in reserve</p><p>{game.moved} residents moved home. Your teams prevented {game.prevented} arrivals.</p><p>Target: 55% popularity and a solvent treasury.</p><button onClick={restart}>Start a new term</button></section>:
        game.ballot?<Council game={game} act={act}/>:<><div className="dc-tabs">{['build','programs'].map(k=><button key={k} aria-pressed={tab===k} onClick={()=>setTab(k)}>{k==='build'?'Construction':'Programs'}</button>)}</div>
        {tab==='build'?<BuildPanel game={game} type={type} selected={selected} setType={key=>{setType(key);if(game.sites.some(site=>site.id===selected))setSelected(null)}} act={act}/>:<TeamPanel game={game} act={act}/>}</>}
    </aside></div>
    {!finished&&<footer>Next month: {arrivals(game.month+1)} residents at risk before prevention. <span>Election target: 55% popularity · Stay solvent</span></footer>}
  </main>
}
