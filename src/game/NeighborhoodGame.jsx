import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Moon, ArrowRight, BedDouble, Building2, Clock, Heart, Landmark, Store, Users, Wallet, X } from 'lucide-react'
import HomelessPolicyGame from './HomelessPolicyGame'
import DistrictMap from './DistrictMap'
import { arrivals, ballots, buildings, districtTurn, ledger, limit, lotName, nextOpening, restoreDistrict, marketBonus, plan, programs, shelterOptions, startDistrict, TERM, tiles } from './districtEngine'
import { acceptsBed } from './housingPaths'
import { advice, recommendation } from './districtAdvice'
import { ResidentCard, useResidents } from './Residents.jsx'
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
  return <section className="dc-decision" aria-label="Council vote"><h2>{ballot.title}</h2><p>{ballot.detail}</p>
    {ballot.choices.map((c,i)=><button key={c.effect} disabled={c.cost>0 && game.cash<c.cost} onClick={()=>act({kind:'vote',index:i})}><b>{c.label}</b><span>{c.hint}</span></button>)}</section>
}
function TeamPanel({game,act,suggested}){
  return <div className="dc-teams"><p>{3-game.teams.length} teams free · Train one at a time</p>
    {Object.entries(programs).map(([type,p])=>{
      const action={kind:'team',type}, why=limit(game,action)
      return <div key={type} className={suggested===type?'dc-program dc-suggested':'dc-program'}><h3>{p.name}</h3><span>{p.effect}</span><small>{cash(p.cost)} to start · {p.months} mo to launch · {cash(p.upkeep)}/mo</small>
        <button disabled={!!why} onClick={()=>act(action)}>{why || 'Assign team'}</button></div>
    })}
    {game.teams.map((t,i)=><div className="dc-team" key={i}><span>{programs[t.type].name} · {t.ready>game.month?'ready in '+(t.ready-game.month)+' mo':'active'}</span><button onClick={()=>act({kind:'release',index:i})}>Release</button></div>)}</div>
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
      : shelter ? <><p><b>{occupants.length} of {beds}</b> beds reserved for tonight.</p>
        {!!helped && <p>{helped} {helped===1?'guest needs':'guests need'} the extra services here to stay indoors.</p>}</>
      : <p>Open market · {cash(b.income+marketBonus(game,site.id))} income per month.</p>}
    {shelter && <p className="dc-spec">{wait>0 && b.capacity+' beds · '}{cash(b.upkeep)}/mo upkeep</p>}
    </div>
}

function BuildPanel({game,type,setType,selected,act,open,options}){
  const [features,setFeatures]=useState(options || [])
  const used=game.sites.find(v=>v.id===selected)
  if (used) {
    const guest=game.roster.find(p=>p.shelterId===used.id)
    return <><SiteDetails game={game} site={used}/>
      {guest && <button className="dc-choice" onClick={()=>open('person',guest.id)}>Meet a guest <ArrowRight size={16}/></button>}
    </>
  }
  const b=plan(type,selected,features)
  const income=b.income+(type==='market'?marketBonus(game,selected):0)
  const action={kind:'build',type,id:selected,features:b.features}
  const blocked=limit(game,action)
  const shelter=type==='shelter'
  return <><div className="dc-tools">{Object.entries(buildings).map(([key,item])=>{
    const Icon=icons[key], project=plan(key,selected)
    return <button key={key} aria-pressed={key===type} onClick={()=>setType(key)}><i style={{background:item.color}}><Icon size={20}/></i><span><b>{key==='shelter'?'Shelter':item.name}</b><small>{cash(project.cost)} · {project.months-(key==='homes'&&game.fastHomes?1:0)} mo</small></span></button>
  })}</div>
    <div className="dc-inspect">
      <h3>{b.name}{shelter && ' · '+b.capacity+' beds'}</h3><p>{purpose[type]}</p>
      {shelter ? <ShelterOptions game={game} features={features} setFeatures={setFeatures}/>
        : <p className="dc-spec">{type==='homes'?b.capacity+' permanent homes. Up to 4 move-ins a month.':'+$3k per adjoining occupied apartment building, up to $6k.'}</p>}
      <div className="dc-facts"><span>Opens in <b>{b.months-(type==='homes'&&game.fastHomes?1:0)} mo</b></span><span>Income <b>+{cash(income)}/mo</b></span><span>Upkeep <b>{cash(b.upkeep)}/mo</b></span></div>
      <button className="dc-primary" disabled={!!blocked} onClick={()=>act(action)}>{blocked ? cash(b.cost)+' · '+blocked : 'Build for '+cash(b.cost)}</button>
    </div></>
}

function Sheet({title, side, close, children}) {
  const ref = useRef(null)
  useEffect(()=>{
    const node=ref.current
    node.showModal()
    return ()=>node.close()
  },[])
  return <dialog ref={ref} className={'dc-sheet '+side} aria-labelledby="dc-heading"
    onCancel={close} onClick={e=>{if (e.target===e.currentTarget) close()}}>
    <div>
      <header><h2 id="dc-heading">{title}</h2><button aria-label="Back to map" onClick={close}><X size={20}/></button></header>
      {children}
    </div>
  </dialog>
}

function CityHall({game,book,next,open,act,automatic,toggle,watch,phase,tipAction}){
  const tip=advice(game,book,next)
  const opening=nextOpening(game)
  const first=game.roster.find(p=>!p.sheltered) || game.roster[0]
  return <>
    <section className="dc-hall">
      <h3>Bay District · {TERM-game.month} months to election</h3>
      <p>{automatic?'One day and night lasts a minute. Time pauses here.':'Time is paused. Choose Next month when you’re ready.'}</p>
      <p>Find homes and finish with 55% approval and no debt.</p>
      <p>{book.sheltered} beds reserved · {book.beds-book.sheltered} beds open · {arrivals(game.month+1)} at risk next month</p>
    </section>
    {tip && (tipAction?.text===tip && tipAction.view!=='hall' ? <button className="dc-choice dc-tip" onClick={tipAction.follow}>Advisor · {tip} <ArrowRight size={16}/></button> : <p className="dc-tip"><b>Advisor</b> · {tip}</p>)}
    {phase==='day' && <button className="dc-choice" onClick={watch}>{automatic?'Skip to sunset':'See tonight'} <Moon size={16}/></button>}
    <button className="dc-choice" onClick={()=>open('programs')}>Outreach &amp; prevention <ArrowRight size={16}/></button>
    {first && <button className="dc-choice" onClick={()=>open('person',first.id)}>Meet residents <ArrowRight size={16}/></button>}
    <button className="dc-choice" onClick={toggle}>{automatic?'Pause automatic months':'Resume automatic months'} <Clock size={16}/></button>
    <button className="dc-choice" onClick={()=>open('guide')}>How to play &amp; city books <ArrowRight size={16}/></button>
    {opening?.months>1 && <button className="dc-choice" onClick={()=>act({kind:'wait'})}>Wait {opening.months} months · {opening.reason}</button>}
  </>
}

function Guide({next,restart,showFull}){
  const [confirm,setConfirm]=useState(false)
  return <section className="dc-guide">
    <p><b>Choose a plot</b> to build. Green lots cost $15k more and add four beds or homes, or $4k in monthly market income.</p>
    <p><b>Meet a neighbor</b> to learn what would help. Tap a rental building to send outreach or help people stay housed.</p>
    <p><b>Tap the clock tower</b> to pause, check your budget or skip ahead. Each minute shows one day and night. At sunset people with a bed head indoors. The rest find a place to sleep outside. A new month begins after dawn. Time stops while you make decisions or leave this tab. You have 18 months to win 55% approval without going into debt.</p>
    <details><summary>City books &amp; election rules</summary>
      <p>Next month brings in {cash(next.income)} and costs {cash(next.upkeep)}. Buildings start earning and charging upkeep when they open.</p>
      <p>Approval rises with 18 or fewer people without beds, holds steady at 19–26 and falls by 1–3 points above 26. A drop in people outside earns 2 points. Otherwise, preventing 3 arrivals or housing 4 earns 1 point. Gains cap at 4. Debt costs 3 points and freezes new orders. You can still release teams.</p>
      <p>Each month one person plus one per 12 occupied beds can find a home elsewhere, up to three in total. Residents can move straight into housing.</p>
    </details>
    <details><summary>Who lives here &amp; sources</summary>
      <p>These are fictional adults. Each group of 100 reflects selected California survey results. In the survey, 4% were 18–24, 44% were 50 or older, 69% were cisgender men, 30% cisgender women and 1% transgender, nonbinary or gender nonconforming.</p>
      <p>66% reported current mental health symptoms and 24% reported current problems related to substance use. These can overlap. No diagnosis or treatment is required for housing.</p>
      <p>We shuffle these traits independently. Personal routines, feelings, costs and approval scores are game rules. The district doesn’t predict local outcomes.</p>
      <p><a href="https://homelessness.ucsf.edu/our-impact/studies/california-statewide-study-people-experiencing-homelessness" target="_blank" rel="noreferrer">UCSF California study ↗</a> · <a href="https://homelessness.ucsf.edu/BehavioralHealth" target="_blank" rel="noreferrer">Behavioral health findings ↗</a></p>
      <p><a href="https://www.usich.gov/federal-strategic-plan/improve-effectiveness-homelessness-response-systems" target="_blank" rel="noreferrer">USICH shelter and outreach guidance ↗</a> · <a href="https://sites.nd.edu/james-sullivan/files/2023/04/SCC_homelessness_prevention-8-1.pdf" target="_blank" rel="noreferrer">Santa Clara prevention trial ↗</a></p>
    </details>
    <a className="dc-choice" href="/">← Housing Sim</a>
    <button className="dc-choice" onClick={showFull}>Full policy simulator ↗</button>
    {confirm ? <p>Start over from January? <button onClick={restart}>Restart term</button> <button onClick={()=>setConfirm(false)}>Keep playing</button></p>
      : <button onClick={()=>setConfirm(true)}>Start over</button>}
  </section>
}

function Headlines({news}) {
  return <div><small>Newsflash · {date(news.month)}</small><h3>{news.headline}</h3><p>{news.summary}</p></div>
}

export default function NeighborhoodGame(props){
  const [practice] = useState(()=>new URLSearchParams(window.location.search).get('practice') === '1')
  const [game,dispatch]=useReducer(districtTurn,null,practice ? startDistrict : loadDistrict)
  const [panel,setPanel]=useState(null)
  const [type,setType]=useState('shelter')
  const [automatic,setAutomatic]=useState(()=>{
    try { return practice || window.localStorage.getItem('bay-district-clock') !== 'manual' }
    catch { return true }
  })
  function toggle(){
    setAutomatic(!automatic)
    if (!practice) {
      try { window.localStorage.setItem('bay-district-clock',automatic?'manual':'auto') }
      catch { /* The setting still applies to this session. */ }
    }
  }
  const [notice,setNotice]=useState(null)
  const [full,setFull]=useState(()=>new URLSearchParams(window.location.search).get('autostart')==='1')
  const finished=game.month===TERM
  const decision=game.ballot?'council':finished?'results':null
  const flash=notice?.monthly ? game.news : null
  const kind=panel?.kind || (notice?.monthly && decision)
  const paused=!!kind || full || !!decision
  const [phase,setPhase]=useState('day')
  const [sunset,setSunset]=useState(null)
  const evening=['dusk','night','late'].includes(phase)
  const residents=useResidents(game,paused,evening)
  const [showTip,setShowTip]=useState(false)
  const advised=useRef(-1)
  const advance=useCallback(()=>{
    dispatch({kind:'advance'})
    setNotice({monthly:true})
  },[])
  const [book,next]=useMemo(()=>[ledger(game),ledger(game,game.month+1)],[game])
  const tip=useMemo(()=>recommendation(game,book,next),[game,book,next])
  const tipAction=tip && {...tip,follow:()=>{
    open(tip.view,tip.id,tip)
  }}
  // A single brief recommendation at the start and when pressure builds.
  // Leave the same advice in the tower after the map clears.
  useEffect(()=>{
    if(!tip || paused || notice || game.month===advised.current || (book.outside<18 && tip.type!=='market' && game.cash+next.net>=0)) return
    const start=window.setTimeout(()=>{
      advised.current=game.month
      setShowTip(true)
    },game.month===0?3500:600)
    const end=window.setTimeout(()=>setShowTip(false),game.month===0?13500:10500)
    return ()=>{window.clearTimeout(start);window.clearTimeout(end);setShowTip(false)}
  },[game,book,tip,paused,notice])
  function open(view,id,suggestion) {
    setNotice(null)
    setPanel({kind:decision || view,id,suggestion})
    if(view==='lot') setType(suggestion?.type || 'shelter')
  }
  function close(){
    setPanel(null)
    setNotice(null)
  }
  function act(action){
    if(action.kind==='restart') {
      advised.current=-1
      setSunset(null)
      setPhase('day')
    }
    dispatch(action)
    if (action.kind==='prioritize') return
    setPanel(null)
    setNotice(action.kind==='restart' ? null : {monthly:['advance','wait'].includes(action.kind)})
  }
  useEffect(()=>{
    if (!notice || kind) return
    const timer=window.setTimeout(()=>setNotice(null), notice.monthly?8000:4200)
    return ()=>window.clearTimeout(timer)
  },[notice,kind])
  useEffect(()=>{
    if (practice) return
    try { window.localStorage.setItem(saveKey,JSON.stringify(game)) } catch { /* Storage is optional. */ }
  },[game,practice])
  useEffect(()=>{
    if (kind || full) return
    const keydown=e=>{
      if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return
      if (e.key==='Escape') close()
      if (e.key===' ' || e.key==='?') {
        e.preventDefault()
        open(e.key===' '?'hall':'guide')
      }
    }
    window.addEventListener('keydown',keydown)
    return ()=>window.removeEventListener('keydown',keydown)
  },[kind,full,decision])

  if(full) return <><button className="dc-back" onClick={()=>setFull(false)}>← Return to Bay District</button><HomelessPolicyGame {...props}/></>
  const selected=kind==='person'?panel.id:null
  const people={...residents, selected, onPick:id=>open('person',id)}
  const lot=kind==='lot'?tiles[panel.id]:null
  const site=lot && game.sites.find(s=>s.id===lot.id)
  const title=lot ? lotName(lot.id)+' · '+(site?'Site details':lot.transit?'Transit lot':'Standard lot') :
    {hall:'City Hall',programs:'Programs',person:'Meet your neighbors',council:'Council vote',results:'Election day',guide:'How to play'}[kind]
  const side=lot ? (lot.x>lot.y?'dc-left':'dc-right') : ''
  const crews=2-game.sites.filter(s=>s.ready>game.month).length
  const restart=()=>act({kind:'restart'})
  return <main className="dc-game" data-light={phase} aria-label={practice?'Bay District practice · unsaved':'Bay District'}>
    <DistrictMap game={game} residents={people} panel={panel} tool={type} open={open} ticking={automatic && !paused} advance={advance} onLight={setPhase} sunset={sunset}/>
    {showTip && tipAction && !kind && !notice && <aside className="dc-flash dc-advisor">
      <button onClick={tipAction.follow}><span><small>City advisor · {book.outside} without a bed</small>{tip.text}</span><ArrowRight size={18}/></button>
      <button aria-label="Dismiss advice" onClick={()=>setShowTip(false)}><X size={17}/></button>
    </aside>}
    {notice && !kind && <aside className="dc-flash" role="status" onClick={close}>
      {flash ? <><Headlines news={flash}/><p>{book.outside} without a bed · {cash(game.cash)} · {game.popularity}% approval ({game.approvalChange>0?'+':''}{game.approvalChange})</p></>
        : <><b>{game.report}</b><p>{automatic?'Time is running. Tap the clock tower to pause or skip ahead.':'Tap the clock tower to advance a month.'}</p></>}
    </aside>}
    {kind && <Sheet key={kind} title={title} side={side} close={close}>
      <div className="dc-stats">
        <span><Wallet/>{cash(game.cash)}</span><span><Heart/>{game.popularity}% approval</span><span><Users/>{book.outside} without a bed</span>
      </div>
      <div className="dc-date"><span>{date(game.month)}{practice?' · Practice':''}</span>
        <span>{signed(next.net)} next month{lot&&!site?' · '+crews+'/2 crews free':''}</span></div>
      {kind==='hall' && <CityHall game={game} book={book} next={next} open={open} act={act} automatic={automatic} toggle={toggle} phase={phase} tipAction={tipAction} watch={()=>{setSunset({month:game.month,turn:automatic ? .48 : .6});close()}}/>}
      {kind==='lot' && <BuildPanel game={game} type={type} setType={setType} selected={lot.id} options={panel.suggestion?.features} act={act} open={open}/>}
      {kind==='programs' && <TeamPanel game={game} act={act} suggested={panel.suggestion?.type}/>}
      {kind==='person' && <ResidentCard game={game} residents={people} act={act} onPrograms={()=>open('programs')}/>}
      {kind==='guide' && <Guide next={next} restart={restart} showFull={()=>{close();setFull(true)}}/>}
      {decision && game.news && <div className="dc-tip"><Headlines news={game.news}/></div>}
      {kind==='council' && <Council game={game} act={act}/>}
      {kind==='results' && <section className="dc-decision">
        <h2>{game.popularity>=55&&game.cash>=0?'You won another term.':'The district voted for change.'}</h2>
        <p>{game.moved} residents moved home. Your teams prevented {game.prevented} arrivals.</p>
        <button onClick={restart}>Start a new term</button><a href="/">← Housing Sim</a>
      </section>}
      {!decision && <footer>
        {kind==='hall' ? <button onClick={close}>Back to map</button>
          : <button onClick={()=>open('hall')}><Landmark size={16}/> City Hall</button>}
        <button onClick={()=>act({kind:'advance'})}><Clock size={16}/> Next month</button>
      </footer>}
    </Sheet>}
  </main>
}
