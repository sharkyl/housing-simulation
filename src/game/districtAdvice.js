import { TERM, limit, plan, tiles, lotName, ledger, programs } from './districtEngine.js'
import { assignBeds, needsSupport, profile } from './housingPaths.js'

// Offer an affordable next step. Re-evaluate the actual roster and shelter
// matches after every turn so a tip doesn't promise unusable beds.
export function recommendation(game, book, next) {
  if(game.ballot || game.month>=TERM) return null
  const outside=game.roster.filter(p=>!p.sheltered)
  const program=(text,type)=>({text,view:'programs',type})
  // Count the upkeep of every order in the pipeline. Do not count income
  // from an unopened building until its actual opening month.
  const forecast=Array.from({length:TERM-game.month},(_,i)=>ledger(game,game.month+i+1).net)
  const reserve=(cost,net,delay)=>{
    let balance=game.cash-cost
    for(let i=1;i<=TERM-game.month;i++){
      balance+=forecast[i-1]+(i>=delay?net:0)
      if(balance<0) return false
    }
    return true
  }
  const available=type=>!limit(game,{kind:'team',type}) && reserve(programs[type].cost,-programs[type].upkeep,programs[type].months)
  const has=type=>game.teams.some(t=>t.type===type)
  const pending=game.sites.filter(s=>s.ready>game.month)
  const site=(type,features=[])=>{
    const lots=tiles.filter(t=>t.kind==='lot' && !limit(game,{kind:'build',type,id:t.id,features}))
      .filter(t=>{
        const p=plan(type,t.id,features)
        return reserve(p.cost,p.income-p.upkeep,p.months)
      })
    const tile=lots.find(t=>t.transit) || lots[0]
    if(!tile) return null
    const project=plan(type,tile.id,features)
    if(game.month+project.months-(type==='homes' && game.fastHomes?1:0)>TERM) return null
    return {view:'lot',type,id:tile.id,features,project}
  }
  if(game.cash+next.net<0 && game.teams.length)
    return program('Payroll will leave us in debt. Release a team to cut monthly costs.')
  if(game.month===0 && game.sites.length===1 && !game.teams.length)
    return {view:'lot',id:32,type:'shelter',features:['private'],text:'18 people need a bed tonight. Try private rooms on the green lot and check who would come inside.'}
  const future=ledger(game,game.month+4).net
  if(future<6 && !pending.some(s=>s.type==='market')) {
    const market=site('market')
    if(market) return {...market,text:`Keep services funded. A market at ${lotName(market.id)} adds at least $${market.project.income-market.project.upkeep}k a month once open.`}
    if(future<0 && !reserve(0,0,0) && game.teams.length)
      return program('Monthly expenses are draining the budget. Release a team before funds run out.')
  }
  if(!book.outside) return null
  const mismatch=book.beds>book.sheltered
  const waiting=outside.filter(needsSupport).length
  if(waiting>=4 && !has('outreach') && available('outreach') && (mismatch || book.vacancies))
    return program(`${waiting} people outside need help with trust or paperwork. Send outreach back for repeat visits.`,'outreach')
  if(book.outside>=12 && !has('rent') && available('rent') && game.month+2<=TERM)
    return program('Keep people in their homes. Rent assistance takes two months to start, so act early.','rent')
  if(book.outside>=18 || (game.winterUntil && game.month===game.winterUntil)) {
    const homes=site('homes')
    if(homes && !pending.some(p=>p.type==='homes') && book.vacancies<4 && (book.sheltered>=24 || game.fastHomes || game.month>5)) {
      return {...homes,text:`Build ${homes.project.capacity} permanent homes at ${lotName(homes.id)}. People can move straight from the street or free up a bed.`}
    }
    if(!homes && game.cash<100 && next.net>0 && game.cash+next.net>=100 && book.sheltered>=24 && game.month<=TERM-4)
      return {view:'hall',text:'Save this month’s income. Next month you can afford permanent homes on a standard lot.'}
    if(!pending.some(p=>p.type==='shelter')) {
      const options=['private','pets','allDay'].map(feature=>{
        const count=outside.filter(p=>feature==='private'?profile(p.id).privateRoom:profile(p.id).requires===feature).length
        return {feature,count}
      }).sort((a,b)=>b.count-a.count)
      for(const features of [[options[0].feature],[]]){
        const choice=site('shelter',features)
        if(!choice) continue
        const extra={id:choice.id,features,beds:choice.project.capacity}
        const gain=assignBeds(game.roster,[...book.shelters,extra]).filter(p=>p.sheltered).length-book.sheltered
        if(gain<4) continue
        const name={private:'Private rooms',pets:'Pet-friendly beds',allDay:'24-hour beds'}[features[0]] || 'Shared beds'
        return {...choice,text:`${name} at ${lotName(choice.id)} could bring ${gain} more people indoors with today’s roster. Check upkeep before building.`}
      }
    }
    if(waiting>=4 && !has('outreach') && available('outreach'))
      return program('Offer repeat visits to help neighbors finish applications and find a place that works for them.','outreach')
    if(!has('work') && book.markets && available('work') && game.month+4<=TERM)
      return program('Our market has jobs. Start workforce training to help more people keep their homes.','work')
    if(available('rent') && game.month+2<=TERM)
      return program('Another rent team can help up to two more neighbors stay housed each month.','rent')
    if(pending.length) return {view:'lot',id:pending[0].id,text:`A project opens in ${pending[0].ready-game.month} mo. Check its progress before spending more.`}
    const market=site('market')
    if(market && next.net<12) return {...market,text:'Funds are tight. A market can pay for services and connect trainees to jobs.'}
    if(outside.length) return {view:'person',id:outside[0].id,text:'Check what’s keeping a neighbor outside. A shared room doesn’t work for everyone.'}
  }
  return null
}

export function advice(game, book, next) {
  if (game.winterUntil && game.month===game.winterUntil)
    return 'Our winter lease ends next month. We’ll lose 12 beds.'
  if (game.month >= TERM - 2) return 'Check the opening date before you spend. The election is almost here.'
  return recommendation(game,book,next)?.text || (game.fastHomes ? 'The grant cuts a month off our next apartment build.' : null)
}
