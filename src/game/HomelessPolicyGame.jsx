import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  DollarSign,
  FastForward,
  FileText,
  HeartHandshake,
  HeartPulse,
  Home,
  Layers,
  Landmark,
  Moon,
  Newspaper,
  Pause,
  Play,
  RotateCcw,
  Scale,
  ShieldAlert,
  Sliders,
  Sparkles,
  SkipForward,
  Sun,
  Tent,
  TrendingDown,
  TrendingUp,
  Users,
  X,
} from 'lucide-react'
import {
  DEFAULT_CAMPAIGN_MONTHS,
  DEFAULT_POLICIES,
  PEAK_TAX_LEVEL,
  clamp,
  computeLafferMultiplier,
  createInitialSimState,
  stepSimMonth,
} from './simEngine'
import {
  INTRO_STATEMENT,
  POLICY_DESKS,
  POLICY_DILEMMAS,
  SCENARIOS,
  generateLiveTickerItems,
} from './gameData'
import CityFlowStage from './CityFlowStage'
import './game.css'

const fmtNum = (n) => Math.round(n).toLocaleString('en-US')
const fmtSigned = (n) => {
  const r = Math.round(n)
  return r > 0 ? `+${r.toLocaleString('en-US')}` : r.toLocaleString('en-US')
}
const fmtMoneyM = (m) => {
  const abs = Math.abs(m)
  const sign = m < 0 ? '−' : ''
  if (abs >= 1000) return `${sign}$${(abs / 1000).toFixed(2)}B`
  return `${sign}$${Math.round(abs)}M`
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const formatCalendarDate = (monthIdx) => {
  const yr = 2027 + Math.floor(monthIdx / 12)
  const mo = MONTH_NAMES[monthIdx % 12]
  return `${mo} ${yr}`
}

const DESK_ICONS = {
  housing: Home,
  built: Building2,
  streets: Tent,
  health: HeartPulse,
  governance: Landmark,
}

const HomelessPolicyGame = ({ theme = 'light', onToggleTheme, isStandalone = false }) => {
  const isLight = theme === 'light'

  const [selectedScenarioId, setSelectedScenarioId] = useState(SCENARIOS[0].id)
  const initialBundle = useMemo(() => createInitialSimState(SCENARIOS[0]), [])

  const [simState, setSimState] = useState(initialBundle.state)
  const [policies, setPolicies] = useState(initialBundle.policies)
  const [cfState, setCfState] = useState(() => createInitialSimState(SCENARIOS[0]).state)

  const [isPlaying, setIsPlaying] = useState(false)
  const [speed, setSpeed] = useState(1) // 1 = 1100ms, 2 = 550ms, 4 = 260ms
  const [autoPauseDilemmas, setAutoPauseDilemmas] = useState(true)

  const [showBriefingModal, setShowBriefingModal] = useState(() => {
    if (typeof window === 'undefined') return true
    return new URLSearchParams(window.location.search).get('autostart') !== '1'
  })
  const [activeDesk, setActiveDesk] = useState('housing')
  const [activeDilemma, setActiveDilemma] = useState(null)
  const [resolvedDilemmaIds, setResolvedDilemmaIds] = useState([])
  const [dispatchLog, setDispatchLog] = useState([
    {
      month: 0,
      date: 'Jan 2027',
      tag: 'INAUGURATION',
      tone: 'info',
      text: 'You assume unified stewardship across all levels of government. 7,973 residents are experiencing homelessness tonight.',
    },
  ])
  const [showLogDrawer, setShowLogDrawer] = useState(false)
  const [legacySummaryOpen, setLegacySummaryOpen] = useState(false)
  const [endlessUnlocked, setEndlessUnlocked] = useState(false)
  const [tickerIndex, setTickerIndex] = useState(0)

  // Refs for clean interval stepping without stale closures
  const simRef = useRef(simState)
  const polRef = useRef(policies)
  const cfRef = useRef(cfState)
  const resolvedRef = useRef(resolvedDilemmaIds)
  const endlessRef = useRef(endlessUnlocked)
  const autoPauseRef = useRef(autoPauseDilemmas)

  simRef.current = simState
  polRef.current = policies
  cfRef.current = cfState
  resolvedRef.current = resolvedDilemmaIds
  endlessRef.current = endlessUnlocked
  autoPauseRef.current = autoPauseDilemmas

  const startScenario = useCallback((scenarioId, closeBriefing = true) => {
    const scenario = SCENARIOS.find((s) => s.id === scenarioId) || SCENARIOS[0]
    const playerInit = createInitialSimState(scenario)
    const cfInit = createInitialSimState({ ...scenario, policies: DEFAULT_POLICIES, sandboxUnlimited: false })

    setSelectedScenarioId(scenario.id)
    setSimState(playerInit.state)
    setPolicies(playerInit.policies)
    setCfState(cfInit.state)
    setIsPlaying(false)
    setActiveDilemma(null)
    setResolvedDilemmaIds([])
    setLegacySummaryOpen(false)
    setEndlessUnlocked(false)
    setDispatchLog([
      {
        month: 0,
        date: 'Jan 2027',
        tag: scenario.name.toUpperCase(),
        tone: 'info',
        text: `Stewardship initialized: ${scenario.subtitle}.`,
      },
    ])
    if (closeBriefing) setShowBriefingModal(false)
  }, [])

  const advanceOneMonth = useCallback(() => {
    const currSim = simRef.current
    const currPol = polRef.current
    const currCf = cfRef.current

    // Step Status Quo Counterfactual first so history point records exact paired counterfactual
    const nextCf = stepSimMonth(currCf, DEFAULT_POLICIES, null)
    const nextSim = stepSimMonth(currSim, currPol, nextCf)

    setCfState(nextCf)
    setSimState(nextSim)

    // Append top headline to dispatch log every 2 months or on major swings
    const headlines = generateLiveTickerItems(nextSim, currPol)
    if (headlines.length > 0 && nextSim.month % 2 === 0) {
      const top = headlines[0]
      setDispatchLog((prev) => [
        {
          month: nextSim.month,
          date: formatCalendarDate(nextSim.month),
          tag: top.tag,
          tone: top.tone,
          text: top.text,
        },
        ...prev.slice(0, 39),
      ])
    }

    // Check Campaign Completion (Month 120 = 10 Years) or Severe Political Recall
    if (!endlessRef.current && nextSim.month >= DEFAULT_CAMPAIGN_MONTHS) {
      setIsPlaying(false)
      setLegacySummaryOpen(true)
      return
    }
    if (!nextSim.sandboxUnlimited && nextSim.publicTrust <= 7 && nextSim.month >= 12) {
      setIsPlaying(false)
      setLegacySummaryOpen(true)
      return
    }

    // Check Policy Dilemmas
    const dueDilemma = POLICY_DILEMMAS.find(
      (d) =>
        nextSim.month >= d.minMonth &&
        !resolvedRef.current.includes(d.id) &&
        d.condition(nextSim, currPol),
    )

    if (dueDilemma) {
      setResolvedDilemmaIds((prev) => [...prev, dueDilemma.id])
      setActiveDilemma(dueDilemma)
      if (autoPauseRef.current) {
        setIsPlaying(false)
      }
    }
  }, [])

  // Simulation Loop Interval
  useEffect(() => {
    if (!isPlaying) return undefined
    const delayMs = speed === 4 ? 260 : speed === 2 ? 540 : 1050
    const timer = window.setInterval(() => {
      advanceOneMonth()
    }, delayMs)
    return () => window.clearInterval(timer)
  }, [isPlaying, speed, advanceOneMonth])

  // Rotate live news ticker item every 4.5s
  const liveTickerItems = useMemo(() => generateLiveTickerItems(simState, policies), [simState, policies])
  useEffect(() => {
    const t = window.setInterval(() => {
      setTickerIndex((i) => (i + 1) % Math.max(1, liveTickerItems.length))
    }, 4500)
    return () => window.clearInterval(t)
  }, [liveTickerItems.length])

  // Keyboard shortcuts: Space = Play/Pause (when no modal blocking), Escape = close drawers
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase()
      if (tag === 'input' || tag === 'select' || tag === 'textarea' || tag === 'button') return
      if (e.code === 'Space' && !showBriefingModal && !activeDilemma && !legacySummaryOpen) {
        e.preventDefault()
        setIsPlaying((p) => !p)
      } else if (e.key === 'Escape') {
        setShowLogDrawer(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showBriefingModal, activeDilemma, legacySummaryOpen])

  const handlePolicyChange = (key, value) => {
    setPolicies((prev) => {
      const next = { ...prev, [key]: value }
      // Ensure shallowSharePct + rrhSharePct <= 78% so PSH retains core floor
      if (key === 'shallowSharePct' && next.shallowSharePct + next.rrhSharePct > 78) {
        next.rrhSharePct = Math.max(4, 78 - next.shallowSharePct)
      } else if (key === 'rrhSharePct' && next.shallowSharePct + next.rrhSharePct > 78) {
        next.shallowSharePct = Math.max(0, 78 - next.rrhSharePct)
      }
      return next
    })
  }

  const handleResolveDilemma = (choice) => {
    if (!activeDilemma) return
    const result = choice.apply(simState, policies)
    setPolicies(result.policies)
    setSimState(result.state)
    setDispatchLog((prev) => [
      {
        month: simState.month,
        date: formatCalendarDate(simState.month),
        tag: 'DECISION',
        tone: 'good',
        text: `${activeDilemma.category}: Chose “${choice.label}”.`,
      },
      ...prev.slice(0, 39),
    ])
    setActiveDilemma(null)
  }

  // Derived Scorecards & Comparisons vs. Status Quo Counterfactual
  const totalHomeless = Math.round(simState.unsheltered + simState.sheltered)
  const cfTotalHomeless = Math.round(cfState.unsheltered + cfState.sheltered)
  const homelessDeltaVsStart = totalHomeless - 7973

  const totalHelped =
    simState.totals.peopleHoused + simState.totals.inflowsPrevented + simState.totals.divertedOrReunified
  const cfTotalHelped =
    cfState.totals.peopleHoused + cfState.totals.inflowsPrevented + cfState.totals.divertedOrReunified
  const netAdditionalHelped = totalHelped - cfTotalHelped

  const totalDeaths = simState.totals.overdoseDeaths + simState.totals.exposureDeaths
  const cfTotalDeaths = cfState.totals.overdoseDeaths + cfState.totals.exposureDeaths
  const livesSavedVsCf = cfTotalDeaths - totalDeaths

  const pshSharePct = Math.max(22, 100 - policies.shallowSharePct - policies.rrhSharePct)
  const currentTicker = liveTickerItems[tickerIndex % liveTickerItems.length] || liveTickerItems[0]

  // Chief Policy Advisor Diagnostic Banner (identifies #1 highest-leverage bottleneck)
  const advisorDiagnostic = useMemo(() => {
    if (!simState.sandboxUnlimited && policies.taxLevel > PEAK_TAX_LEVEL + 4) {
      return {
        tone: 'bad',
        desk: 'governance',
        title: 'Past Revenue Peak (t*): Tax Flight Shrinking Budget',
        text: `Your tax level (${policies.taxLevel}) exceeds the mobile-employer peak (${PEAK_TAX_LEVEL}), eroding corporate base health to ${Math.round(simState.techBaseHealth * 100)}% and lowering Prop C receipts.`,
      }
    }
    if (!simState.sandboxUnlimited && simState.propCReserveM < -20) {
      return {
        tone: 'bad',
        desk: 'governance',
        title: 'Structural Budget Deficit Throttling Delivery',
        text: `Annual spending exceeds revenue by ${fmtMoneyM(Math.abs(simState.annualBalanceM))}/yr (Reserve ${fmtMoneyM(simState.propCReserveM)}). Rebalance budgets, unlock CalAIM, or adjust taxes toward t*.`,
      }
    }
    if (simState.medianMoveInDays >= 135 || simState.pshVacancyRate >= 7.6) {
      return {
        tone: 'warn',
        desk: 'governance',
        title: 'Bureaucratic Bottleneck: Paid-For PSH Units Sitting Offline',
        text: `${simState.pshVacancyRate.toFixed(1)}% of PSH units sit offline/vacant with a ${Math.round(simState.medianMoveInDays)}-day median move-in wait. Launching an Operations & Vacancy Blitz unlocks hundreds of placements fast.`,
      }
    }
    if (simState.marketRentIndex >= 103 && policies.zoningReform < 55) {
      return {
        tone: 'warn',
        desk: 'built',
        title: 'Musical Chairs Rent Squeeze Driving High Inflow',
        text: `Median 1BR rent is $${fmtNum(simState.medianRentDollars)}/mo, pushing ${fmtNum(simState.lastFlows.grossCrisisPressure)} households/mo toward crisis. Upzone now — new homes take ~18 months to deliver.`,
      }
    }
    if (simState.lastFlows.returnedFromRrh >= 58) {
      return {
        tone: 'warn',
        desk: 'housing',
        title: 'Rapid Rehousing 21-Month Cliff Returning Tenants to Streets',
        text: `${fmtNum(simState.lastFlows.returnedFromRrh)} households/mo are returning to homelessness as temporary RRH expires. Expand 5-year Shallow Subsidies ($14.2k/yr) to bridge graduates.`,
      }
    }
    if (simState.lastFlows.totalOverdoseDeaths >= 24) {
      return {
        tone: 'warn',
        desk: 'health',
        title: 'Elevated Fentanyl & PSH Overdose Mortality',
        text: `${simState.lastFlows.totalOverdoseDeaths} lives lost this month (${simState.lastFlows.pshOverdoseDeaths} inside PSH). Scaling Low-Barrier MAT (buprenorphine) and Recovery PSH saves lives immediately.`,
      }
    }
    return {
      tone: 'good',
      desk: 'housing',
      title: 'System Gaining Ground — Keep Balancing Flow & Retention',
      text: `Positive exits (${fmtNum(simState.lastFlows.totalPositiveOutflow)}/mo) and upstream prevention are working together. Watch Step-Down churn and reserves against future shocks.`,
    }
  }, [simState, policies])

  const yearNumber = Math.min(10, Math.floor(simState.month / 12) + 1)
  const campaignPct = Math.min(100, (simState.month / DEFAULT_CAMPAIGN_MONTHS) * 100)

  return (
    <div className="gm-root">
      {/* ===================================================================
          STICKY TOP COMMAND HEADER (SimCity-Inspired Civic Control Bar)
          =================================================================== */}
      <header className="gm-topbar">
        <div className="gm-topbar-inner">
          <div className="gm-brand-group">
            <a href={isStandalone ? '/' : '#/'} className="gm-back-link" title="Back to Homeless Policy Concepts">
              ← Site
            </a>
            <div className="gm-title-block">
              <span className="gm-title-main">Managing Homeless Policy</span>
              <span className="gm-scenario-pill">
                {SCENARIOS.find((s) => s.id === selectedScenarioId)?.name}
              </span>
            </div>
          </div>

          {/* Time & Speed Controls */}
          <div className="gm-time-cluster">
            <div className="gm-date-readout">
              <div className="gm-date-top">
                <Clock size={13} />
                <strong>{formatCalendarDate(simState.month)}</strong>
                <span className="gm-year-tag">
                  {endlessUnlocked ? `Month ${simState.month}` : `Yr ${yearNumber}/10`}
                </span>
              </div>
              <div className="gm-progress-track" aria-hidden="true">
                <div className="gm-progress-fill" style={{ width: `${campaignPct}%` }} />
              </div>
            </div>

            <div className="gm-transport-btns" role="group" aria-label="Simulation speed controls">
              <button
                type="button"
                className={`gm-play-btn ${isPlaying ? 'active' : ''}`}
                onClick={() => setIsPlaying((p) => !p)}
                title="Play / Pause simulation (Spacebar)"
              >
                {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                <span>{isPlaying ? 'Pause' : simState.month === 0 ? 'Start' : 'Resume'}</span>
              </button>

              <button
                type="button"
                className="gm-icon-btn"
                onClick={() => {
                  setIsPlaying(false)
                  advanceOneMonth()
                }}
                title="Step forward 1 month"
              >
                <SkipForward size={14} />
                <span>+1 Mo</span>
              </button>

              {[1, 2, 4].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  className={`gm-speed-btn ${speed === sp ? 'active' : ''}`}
                  onClick={() => setSpeed(sp)}
                  title={`${sp}x simulation speed`}
                >
                  {sp}×
                </button>
              ))}

              <button
                type="button"
                className="gm-icon-btn"
                onClick={() => startScenario(selectedScenarioId, false)}
                title="Reset current scenario"
              >
                <RotateCcw size={14} />
              </button>
            </div>
          </div>

          {/* Right Utility Controls */}
          <div className="gm-util-cluster">
            <button
              type="button"
              className="gm-util-btn"
              onClick={() => {
                setIsPlaying(false)
                setShowBriefingModal(true)
              }}
            >
              <BookOpen size={14} />
              <span>Briefing &amp; Scenarios</span>
            </button>

            <button
              type="button"
              className="gm-util-btn"
              onClick={() => setShowLogDrawer((v) => !v)}
              title="Open Civic News & Decision Log"
            >
              <Newspaper size={14} />
              <span>Log ({dispatchLog.length})</span>
            </button>

            <button
              type="button"
              className="theme-toggle-btn"
              onClick={onToggleTheme}
              title={`Switch to ${isLight ? 'dark' : 'light'} theme`}
            >
              {isLight ? <Moon size={14} /> : <Sun size={14} />}
              <span>{isLight ? 'Dark' : 'Light'}</span>
            </button>
          </div>
        </div>

        {/* Live Scrolling / Rotating News Ticker Bar */}
        <div className="gm-ticker-bar">
          <div className="gm-ticker-inner">
            <span className={`gm-ticker-badge tone-${currentTicker?.tone || 'info'}`}>
              {currentTicker?.tag || 'CIVIC WIRE'}
            </span>
            <span className="gm-ticker-text">{currentTicker?.text}</span>

            <div className="gm-ticker-right">
              {activeDilemma && !autoPauseDilemmas && (
                <button
                  type="button"
                  className="gm-urgent-dilemma-pill"
                  onClick={() => setIsPlaying(false)}
                >
                  <AlertTriangle size={13} /> Policy Decision Waiting!
                </button>
              )}
              <label className="gm-autopause-toggle" title="Automatically pause when major policy dilemmas arrive">
                <input
                  type="checkbox"
                  checked={autoPauseDilemmas}
                  onChange={(e) => setAutoPauseDilemmas(e.target.checked)}
                />
                <span>Pause on dilemmas</span>
              </label>
            </div>
          </div>
        </div>
      </header>

      {/* ===================================================================
          MAIN GAME SHELL
          =================================================================== */}
      <main className="gm-shell">
        {/* 6 NORTH-STAR KPI CARDS */}
        <section className="gm-kpi-strip" aria-label="Key civic outcomes">
          {/* 1. Primary Goal: Total People Helped */}
          <div className="panel gm-kpi-card is-goal">
            <div className="gm-kpi-head">
              <span>Goal · People Helped</span>
              <HeartHandshake size={15} />
            </div>
            <div className="gm-kpi-val">{fmtNum(totalHelped)}</div>
            <div className={`gm-kpi-sub ${netAdditionalHelped >= 0 ? 'good' : 'bad'}`}>
              {simState.month === 0
                ? 'Housed + Prevented + Diverted'
                : `${fmtSigned(netAdditionalHelped)} vs. Status Quo`}
            </div>
          </div>

          {/* 2. Total & Unsheltered Homelessness */}
          <div
            className={`panel gm-kpi-card ${
              simState.unsheltered < 2400 ? 'tone-good' : simState.unsheltered > 3900 ? 'tone-bad' : ''
            }`}
          >
            <div className="gm-kpi-head">
              <span>Homeless Tonight</span>
              <Users size={15} />
            </div>
            <div className="gm-kpi-val">{fmtNum(totalHomeless)}</div>
            <div className="gm-kpi-sub">
              <strong>{fmtNum(simState.unsheltered)}</strong> unsheltered ({fmtSigned(homelessDeltaVsStart)} net)
            </div>
          </div>

          {/* 3. Monthly Flow Balance */}
          <div
            className={`panel gm-kpi-card ${
              simState.lastFlows.netHomelessChange <= 0 ? 'tone-good' : 'tone-warn'
            }`}
          >
            <div className="gm-kpi-head">
              <span>Monthly Net Flow</span>
              {simState.lastFlows.netHomelessChange <= 0 ? <TrendingDown size={15} /> : <TrendingUp size={15} />}
            </div>
            <div
              className={`gm-kpi-val ${
                simState.lastFlows.netHomelessChange <= 0 ? 'good' : 'bad'
              }`}
            >
              {fmtSigned(simState.lastFlows.netHomelessChange)}/mo
            </div>
            <div className="gm-kpi-sub">
              +{fmtNum(simState.lastFlows.totalInflowToHomeless)} in · −{fmtNum(simState.lastFlows.totalPositiveOutflow)} exits
            </div>
          </div>

          {/* 4. Overdose & Street Mortality */}
          <div className={`panel gm-kpi-card ${livesSavedVsCf > 10 ? 'tone-good' : ''}`}>
            <div className="gm-kpi-head">
              <span>Overdose &amp; Street Toll</span>
              <HeartPulse size={15} />
            </div>
            <div className="gm-kpi-val">
              {fmtNum(simState.lastFlows.totalOverdoseDeaths + simState.lastFlows.exposureHealthDeaths)}
              <span className="gm-kpi-unit">/mo</span>
            </div>
            <div className={`gm-kpi-sub ${livesSavedVsCf >= 0 ? 'good' : 'bad'}`}>
              {simState.month === 0
                ? `${simState.lastFlows.pshOverdoseDeaths}/mo inside PSH`
                : `${livesSavedVsCf >= 0 ? `${fmtNum(livesSavedVsCf)} lives saved` : `${fmtNum(Math.abs(livesSavedVsCf))} excess`} vs. SQ`}
            </div>
          </div>

          {/* 5. Housing Costs & PSH Throughput */}
          <div className="panel gm-kpi-card">
            <div className="gm-kpi-head">
              <span>Rent &amp; PSH Bottleneck</span>
              <Building2 size={15} />
            </div>
            <div className="gm-kpi-val">${fmtNum(simState.medianRentDollars)}</div>
            <div className="gm-kpi-sub">
              PSH {simState.pshVacancyRate.toFixed(1)}% vacant · {Math.round(simState.medianMoveInDays)}d wait
            </div>
          </div>

          {/* 6. Budget, Reserve & Public Trust */}
          <div
            className={`panel gm-kpi-card ${
              !simState.sandboxUnlimited && simState.propCReserveM < -15 ? 'tone-bad' : ''
            }`}
          >
            <div className="gm-kpi-head">
              <span>Budget &amp; Public Trust</span>
              <DollarSign size={15} />
            </div>
            <div className="gm-kpi-val">
              {simState.sandboxUnlimited ? 'Sandbox' : `${fmtMoneyM(simState.annualBalanceM)}/yr`}
            </div>
            <div className="gm-kpi-sub">
              Rsrv {fmtMoneyM(simState.propCReserveM)} · Trust <strong>{Math.round(simState.publicTrust)}%</strong>
            </div>
          </div>
        </section>

        {/* WORKSPACE GRID: LEFT = LIVING CITY / FLOWS / CHARTS, RIGHT = 5 POLICY DESKS */}
        <div className="gm-workspace-grid">
          <div className="gm-left-column">
            <CityFlowStage
              state={simState}
              counterfactualState={cfState}
              policies={policies}
              theme={theme}
              isPlaying={isPlaying}
              onSelectDesk={setActiveDesk}
            />

            {/* Chief Advisor Bottleneck Banner */}
            <div className={`panel gm-advisor-banner tone-${advisorDiagnostic.tone}`}>
              <div className="gm-advisor-icon">
                {advisorDiagnostic.tone === 'good' ? <CheckCircle2 size={19} /> : <AlertTriangle size={19} />}
              </div>
              <div className="gm-advisor-body">
                <div className="gm-advisor-title">{advisorDiagnostic.title}</div>
                <p className="gm-advisor-text">{advisorDiagnostic.text}</p>
              </div>
              <button
                type="button"
                className="hc-ghost-btn gm-advisor-cta"
                onClick={() => setActiveDesk(advisorDiagnostic.desk)}
              >
                <span>Open Desk</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN: ALL-OF-GOVERNMENT POLICY DESKS */}
          <aside className="panel gm-desks-panel" aria-label="Government Policy Levers">
            <div className="gm-desk-tabs" role="tablist">
              {POLICY_DESKS.map((desk) => {
                const Icon = DESK_ICONS[desk.id] || Sliders
                const isActive = activeDesk === desk.id
                return (
                  <button
                    key={desk.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`gm-desk-tab ${isActive ? 'active' : ''}`}
                    onClick={() => setActiveDesk(desk.id)}
                  >
                    <Icon size={14} />
                    <span>{desk.shortLabel}</span>
                  </button>
                )
              })}
            </div>

            {(() => {
              const deskMeta = POLICY_DESKS.find((d) => d.id === activeDesk) || POLICY_DESKS[0]
              return (
                <div className="gm-desk-body">
                  <div className="gm-desk-header">
                    <div className="gm-desk-touchpoint">{deskMeta.modelTouchpoint}</div>
                    <h3>{deskMeta.title}</h3>
                    <p>{deskMeta.subtitle}</p>
                  </div>

                  {/* DESK 1: HOUSING & SUBSIDY ARCHITECTURE */}
                  {activeDesk === 'housing' && (
                    <div className="gm-controls-stack">
                      <div className="gm-lever-card">
                        <div className="gm-lever-top">
                          <label htmlFor="pol-hbud">Annual Housing Subsidies Budget</label>
                          <span className="gm-lever-val">${policies.housingBudgetM}M/yr</span>
                        </div>
                        <input
                          id="pol-hbud"
                          type="range"
                          className="hc-range hc-range-primary"
                          min={240}
                          max={720}
                          step={5}
                          value={policies.housingBudgetM}
                          onChange={(e) => handlePolicyChange('housingBudgetM', Number(e.target.value))}
                        />
                        <div className="hc-range-scale">
                          <span>$240M (cuts)</span>
                          <span>$422M (SF baseline)</span>
                          <span>$720M (expansion)</span>
                        </div>
                      </div>

                      <div className="gm-lever-card">
                        <div className="gm-lever-top">
                          <label htmlFor="pol-shallow">5-Year Shallow Subsidies ($14.2k/yr)</label>
                          <span className="gm-lever-val">
                            {policies.shallowSharePct}%
                            <span className="hs-slider-chip">{fmtNum(simState.shallowOccupied)} HH</span>
                          </span>
                        </div>
                        <input
                          id="pol-shallow"
                          type="range"
                          className="hc-range"
                          min={0}
                          max={48}
                          step={2}
                          value={policies.shallowSharePct}
                          onChange={(e) => handlePolicyChange('shallowSharePct', Number(e.target.value))}
                        />
                        <p className="gm-lever-hint">
                          Flat $1,200/mo 5-year stipend: houses <strong>3× as many households per dollar</strong> as PSH
                          and bridges Rapid Rehousing graduates so they don&apos;t fall off the 21-month cliff.
                        </p>
                      </div>

                      <div className="gm-lever-card">
                        <div className="gm-lever-top">
                          <label htmlFor="pol-rrh">Rapid Rehousing Share ($28.8k/yr · 21-mo)</label>
                          <span className="gm-lever-val">
                            {policies.rrhSharePct}%
                            <span className="hs-slider-chip">PSH: {pshSharePct}%</span>
                          </span>
                        </div>
                        <input
                          id="pol-rrh"
                          type="range"
                          className="hc-range"
                          min={4}
                          max={48}
                          step={2}
                          value={policies.rrhSharePct}
                          onChange={(e) => handlePolicyChange('rrhSharePct', Number(e.target.value))}
                        />
                        <p className="gm-lever-hint">
                          Leases private apartments in 90 days, but SF&apos;s Controller found{' '}
                          <strong>49% return to homelessness</strong> at month 21 if over-used without Shallow bridges.
                        </p>
                      </div>

                      <div className="gm-lever-card">
                        <div className="gm-lever-top">
                          <label htmlFor="pol-stepdown">“Moving On” PSH Step-Down Ladder</label>
                          <span className="gm-lever-val">{policies.stepDownIntensity}%</span>
                        </div>
                        <input
                          id="pol-stepdown"
                          type="range"
                          className="hc-range"
                          min={0}
                          max={100}
                          step={5}
                          value={policies.stepDownIntensity}
                          onChange={(e) => handlePolicyChange('stepDownIntensity', Number(e.target.value))}
                        />
                        <p className="gm-lever-hint">
                          Helps stabilized PSH residents step into standard apartments with portable vouchers, breaking
                          the 10-year &ldquo;Housing Lottery&rdquo; bottleneck for high-acuity street residents.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* DESK 2: BUILT ENVIRONMENT & UPSTREAM PREVENTION */}
                  {activeDesk === 'built' && (
                    <div className="gm-controls-stack">
                      <div className="gm-lever-card">
                        <div className="gm-lever-top">
                          <label htmlFor="pol-zoning">Zoning, By-Right Permitting &amp; SRO Infill</label>
                          <span className="gm-lever-val">{policies.zoningReform}/100</span>
                        </div>
                        <input
                          id="pol-zoning"
                          type="range"
                          className="hc-range hc-range-primary"
                          min={5}
                          max={100}
                          step={5}
                          value={policies.zoningReform}
                          onChange={(e) => handlePolicyChange('zoningReform', Number(e.target.value))}
                        />
                        <div className="hc-range-scale">
                          <span>Restrictive</span>
                          <span>Corridor Upzoning</span>
                          <span>Citywide By-Right + SROs</span>
                        </div>
                        <p className="gm-lever-hint">
                          <em>Homelessness is a Housing Problem:</em> Permitted apartments take ~18 months to build,
                          then bend citywide rents down — permanently cutting monthly eviction inflow.
                        </p>
                      </div>

                      <div className="gm-lever-card">
                        <div className="gm-lever-top">
                          <label htmlFor="pol-capbond">PSH Acquisition &amp; Social Housing Bond</label>
                          <span className="gm-lever-val">
                            ${policies.capitalBondM}M/yr
                            <span className="hs-slider-chip">
                              {Math.round(simState.pshAcquiredShare * 100)}% owned
                            </span>
                          </span>
                        </div>
                        <input
                          id="pol-capbond"
                          type="range"
                          className="hc-range"
                          min={0}
                          max={180}
                          step={5}
                          value={policies.capitalBondM}
                          onChange={(e) => handlePolicyChange('capitalBondM', Number(e.target.value))}
                        />
                        <p className="gm-lever-hint">
                          Acquiring buildings cuts ongoing PSH operating cost to <strong>$20.5k/unit/yr</strong> (vs.
                          $40.2k master-leased) after an 8–20 month rehab/build window.
                        </p>
                      </div>

                      <div className="gm-lever-card">
                        <div className="gm-lever-top">
                          <label htmlFor="pol-erap">Upstream ERAP Eviction Prevention</label>
                          <span className="gm-lever-val">
                            ${policies.preventionBudgetM}M/yr
                            <span className="hs-slider-chip">−{simState.lastFlows.preventedByErap}/mo</span>
                          </span>
                        </div>
                        <input
                          id="pol-erap"
                          type="range"
                          className="hc-range"
                          min={0}
                          max={130}
                          step={2}
                          value={policies.preventionBudgetM}
                          onChange={(e) => handlePolicyChange('preventionBudgetM', Number(e.target.value))}
                        />
                        <p className="gm-lever-hint">
                          Back-rent &amp; legal aid (~$5,500/HH) cuts imminent homelessness entry probability by 41%.
                        </p>
                      </div>

                      <div className="gm-lever-card">
                        <div className="gm-lever-top">
                          <label htmlFor="pol-divert">Problem Solving &amp; Journey Home Diversion</label>
                          <span className="gm-lever-val">${policies.diversionBudgetM}M/yr</span>
                        </div>
                        <input
                          id="pol-divert"
                          type="range"
                          className="hc-range"
                          min={0}
                          max={65}
                          step={2}
                          value={policies.diversionBudgetM}
                          onChange={(e) => handlePolicyChange('diversionBudgetM', Number(e.target.value))}
                        />
                        <p className="gm-lever-hint">
                          Mediation, move-in aid, and voluntary family reunification (~$2,350/resolution) — fastest ROI
                          in the system.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* DESK 3: SHELTER, RVS & UNDOCUMENTED SAFETY NET */}
                  {activeDesk === 'streets' && (
                    <div className="gm-controls-stack">
                      <div className="gm-lever-card">
                        <div className="gm-lever-top">
                          <label htmlFor="pol-sbud">Shelter &amp; Crisis Beds Budget</label>
                          <span className="gm-lever-val">
                            ${policies.shelterBudgetM}M/yr
                            <span className="hs-slider-chip">{fmtNum(simState.sheltered)} beds</span>
                          </span>
                        </div>
                        <input
                          id="pol-sbud"
                          type="range"
                          className="hc-range hc-range-primary"
                          min={90}
                          max={380}
                          step={5}
                          value={policies.shelterBudgetM}
                          onChange={(e) => handlePolicyChange('shelterBudgetM', Number(e.target.value))}
                        />
                      </div>

                      <div className="gm-lever-card">
                        <div className="gm-lever-top">
                          <label htmlFor="pol-noncong">Non-Congregate / Cabin / Nav Share</label>
                          <span className="gm-lever-val">{policies.nonCongregateShare}%</span>
                        </div>
                        <input
                          id="pol-noncong"
                          type="range"
                          className="hc-range"
                          min={10}
                          max={90}
                          step={5}
                          value={policies.nonCongregateShare}
                          onChange={(e) => handlePolicyChange('nonCongregateShare', Number(e.target.value))}
                        />
                        <p className="gm-lever-hint">
                          Costs more per bed ($61.5k vs. $38.9k congregate) so buys fewer total beds, but raises
                          acceptance for couples, pets, and families.
                        </p>
                      </div>

                      <div className="gm-lever-card">
                        <div className="gm-lever-top">
                          <label>Shelter Length-of-Stay Policy</label>
                        </div>
                        <div className="gm-choice-pills">
                          {[
                            { id: 'unlimited', label: 'Unlimited Stay' },
                            { id: '90day-engaged', label: '90-Day Engaged' },
                            { id: '90day-strict', label: '90-Day Strict' },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              className={`gm-choice-pill ${policies.shelterStayPolicy === opt.id ? 'active' : ''}`}
                              onClick={() => handlePolicyChange('shelterStayPolicy', opt.id)}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="gm-lever-card">
                        <div className="gm-lever-top">
                          <label>Encampment &amp; Large Vehicle (RV) Strategy</label>
                          <span className="hs-slider-chip">{fmtNum(simState.vehicleHouseholds)} RVs</span>
                        </div>
                        <div className="gm-choice-pills gm-grid-2">
                          {[
                            { id: 'harm-outreach', label: 'Low-Barrier Outreach' },
                            { id: 'buyback-housing', label: 'RV Buyback + Vouchers' },
                            { id: 'safe-parking', label: 'Safe Parking ($92k)' },
                            { id: 'sweeps', label: 'Sweeps & Towing' },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              className={`gm-choice-pill ${policies.streetRvPolicy === opt.id ? 'active' : ''}`}
                              onClick={() => handlePolicyChange('streetRvPolicy', opt.id)}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                        <p className="gm-lever-hint">
                          Sweeps clear blocks briefly but destroy IDs (+24d move-in delay) and raise OD risk; RV
                          Buyback + Vouchers mirrors SF&apos;s 262-household breakthrough.
                        </p>
                      </div>

                      <div className="gm-lever-card">
                        <div className="gm-lever-top">
                          <label htmlFor="pol-sanctuary">Undocumented &amp; Mixed-Status Safety Net</label>
                          <span className="gm-lever-val">{policies.sanctuarySafetyNet}%</span>
                        </div>
                        <input
                          id="pol-sanctuary"
                          type="range"
                          className="hc-range"
                          min={0}
                          max={100}
                          step={5}
                          value={policies.sanctuarySafetyNet}
                          onChange={(e) => handlePolicyChange('sanctuarySafetyNet', Number(e.target.value))}
                        />
                        <p className="gm-lever-hint">
                          Local non-federal rent &amp; prevention access for immigrant families barred from federal HUD
                          vouchers.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* DESK 4: OPIOID CRISIS & BEHAVIORAL CARE */}
                  {activeDesk === 'health' && (
                    <div className="gm-controls-stack">
                      <div className="gm-lever-card">
                        <div className="gm-lever-top">
                          <label htmlFor="pol-mat">Low-Barrier MAT (Buprenorphine) &amp; Naloxone</label>
                          <span className="gm-lever-val">${policies.matBudgetM}M/yr</span>
                        </div>
                        <input
                          id="pol-mat"
                          type="range"
                          className="hc-range hc-range-primary"
                          min={5}
                          max={95}
                          step={3}
                          value={policies.matBudgetM}
                          onChange={(e) => handlePolicyChange('matBudgetM', Number(e.target.value))}
                        />
                        <p className="gm-lever-hint">
                          Same-day street &amp; SRO buprenorphine + naloxone distribution — empirical driver of SF&apos;s
                          32% drop in fentanyl deaths.
                        </p>
                      </div>

                      <div className="gm-lever-card">
                        <div className="gm-lever-top">
                          <label htmlFor="pol-recov">Residential Recovery &amp; Sober PSH Options</label>
                          <span className="gm-lever-val">${policies.recoveryTreatmentM}M/yr</span>
                        </div>
                        <input
                          id="pol-recov"
                          type="range"
                          className="hc-range"
                          min={10}
                          max={120}
                          step={4}
                          value={policies.recoveryTreatmentM}
                          onChange={(e) => handlePolicyChange('recoveryTreatmentM', Number(e.target.value))}
                        />
                        <p className="gm-lever-hint">
                          Addresses the 26% of city overdoses occurring inside PSH by funding residential step-up beds,
                          peer wellness checks, and voluntary drug-free PSH buildings.
                        </p>
                      </div>

                      <div className="gm-lever-card">
                        <div className="gm-lever-top">
                          <label htmlFor="pol-care">CARE Court &amp; Level-4 Subacute Capacity</label>
                          <span className="gm-lever-val">{policies.careCourtLevel}%</span>
                        </div>
                        <input
                          id="pol-care"
                          type="range"
                          className="hc-range"
                          min={0}
                          max={100}
                          step={5}
                          value={policies.careCourtLevel}
                          onChange={(e) => handlePolicyChange('careCourtLevel', Number(e.target.value))}
                        />
                        <p className="gm-lever-hint">
                          High-cost ($94k/yr) intensive clinical stabilization for the ~500 highest-acuity residents
                          cycling through psychiatric ERs, streets, and jails.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* DESK 5: TAXES, TECH WEALTH & BUREAUCRACY REFORM */}
                  {activeDesk === 'governance' && (
                    <div className="gm-controls-stack">
                      <div className={`gm-lever-card ${policies.taxLevel > PEAK_TAX_LEVEL + 2 ? 'is-danger' : ''}`}>
                        <div className="gm-lever-top">
                          <label htmlFor="pol-tax">Progressive &amp; Corporate Tax (vs. Peak t*)</label>
                          <span className="gm-lever-val">
                            {policies.taxLevel}
                            <span className="hs-slider-chip">
                              Prop C ${Math.round(simState.propCRevenueM)}M
                            </span>
                          </span>
                        </div>
                        <input
                          id="pol-tax"
                          type="range"
                          className="hc-range hc-range-primary"
                          min={10}
                          max={90}
                          step={2}
                          value={policies.taxLevel}
                          onChange={(e) => handlePolicyChange('taxLevel', Number(e.target.value))}
                        />
                        <div className="hc-range-scale">
                          <span>Low (starved)</span>
                          <span>Peak t* ({PEAK_TAX_LEVEL})</span>
                          <span>Past Peak (flight!)</span>
                        </div>
                        <p className="gm-lever-hint">
                          From <em>Public Health Allocation Tradeoffs:</em> raising taxes up to <strong>t* ({PEAK_TAX_LEVEL})</strong>{' '}
                          grows revenue ({Math.round(computeLafferMultiplier(policies.taxLevel) * 100)}% of peak), while
                          pushing past t* triggers corporate exodus and shrinks the tax base.
                        </p>
                      </div>

                      <div className="gm-lever-card">
                        <div className="gm-lever-top">
                          <label htmlFor="pol-ops">PSH Vacancy, Move-In &amp; CalAIM Blitz</label>
                          <span className="gm-lever-val">
                            {policies.opsVacancyBlitz}%
                            <span className="hs-slider-chip">{Math.round(simState.medianMoveInDays)}d wait</span>
                          </span>
                        </div>
                        <input
                          id="pol-ops"
                          type="range"
                          className="hc-range"
                          min={0}
                          max={100}
                          step={5}
                          value={policies.opsVacancyBlitz}
                          onChange={(e) => handlePolicyChange('opsVacancyBlitz', Number(e.target.value))}
                        />
                        <p className="gm-lever-hint">
                          Centralized janitorial rehab, presumptive ID waivers, and ONE/CalAIM billing: cuts PSH
                          vacancy from 8.3% toward 4%, slashes the 166-day move-in delay, and unlocks up to $22M/yr in
                          Medi-Cal revenue.
                        </p>
                      </div>

                      <div className="gm-lever-card">
                        <div className="gm-lever-top">
                          <label>Nonprofit Procurement ($542.6M · 75 CBOs)</label>
                        </div>
                        <div className="gm-choice-pills">
                          {[
                            { id: 'legacy-21b', label: 'Legacy 21B Sole-Source' },
                            { id: 'performance-mypp', label: 'Performance MYPP + Wages' },
                            { id: 'strict-audit-cuts', label: 'Strict Cuts Only' },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              className={`gm-choice-pill ${
                                policies.contractAccountability === opt.id ? 'active' : ''
                              }`}
                              onClick={() => handlePolicyChange('contractAccountability', opt.id)}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                        <p className="gm-lever-hint">
                          Performance MYPP replaces zero-baseline renewals with acuity-adjusted retention pay + $14.8M
                          frontline caseworker wage stabilization (+14% throughput).
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )
            })()}
          </aside>
        </div>
      </main>

      {/* ===================================================================
          CIVIC NEWS & DISPATCH LOG DRAWER
          =================================================================== */}
      {showLogDrawer && (
        <div className="gm-modal-backdrop" onClick={() => setShowLogDrawer(false)}>
          <div className="gm-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="gm-drawer-head">
              <div>
                <div className="gm-stage-eyebrow">Chronological Record</div>
                <h3>Civic News &amp; Policy Log</h3>
              </div>
              <button type="button" className="gm-icon-btn" onClick={() => setShowLogDrawer(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="gm-drawer-list">
              {dispatchLog.map((entry, idx) => (
                <div key={`${entry.month}-${idx}`} className={`gm-log-item tone-${entry.tone}`}>
                  <div className="gm-log-meta">
                    <span className="gm-log-date">{entry.date}</span>
                    <span className={`gm-ticker-badge tone-${entry.tone}`}>{entry.tag}</span>
                  </div>
                  <p>{entry.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          INTERACTIVE POLICY DILEMMA MODAL
          =================================================================== */}
      {activeDilemma && (
        <div className="gm-modal-backdrop">
          <div className="gm-modal gm-dilemma-modal" role="dialog" aria-modal="true" aria-labelledby="gm-dil-title">
            <div className="gm-dilemma-kicker">
              <AlertTriangle size={14} />
              <span>{activeDilemma.category} · {formatCalendarDate(simState.month)}</span>
            </div>
            <h2 id="gm-dil-title" className="gm-modal-title">
              {activeDilemma.headline}
            </h2>
            <p className="gm-dilemma-summary">{activeDilemma.summary}</p>

            <div className="gm-empirical-box">
              <div className="gm-empirical-label">
                <FileText size={13} /> Empirical &amp; Historical Basis
              </div>
              <p>{activeDilemma.empiricalNote}</p>
            </div>

            <div className="gm-dilemma-choices">
              {activeDilemma.choices.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  className="gm-choice-card"
                  onClick={() => handleResolveDilemma(ch)}
                >
                  <div className="gm-choice-card-top">
                    <strong>{ch.label}</strong>
                    <span className="gm-choice-tag">{ch.impactTag}</span>
                  </div>
                  <p>{ch.description}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          WELCOME / PHILOSOPHY & SCENARIO BRIEFING MODAL
          =================================================================== */}
      {showBriefingModal && (
        <div className="gm-modal-backdrop">
          <div className="gm-modal gm-briefing-modal" role="dialog" aria-modal="true" aria-labelledby="gm-welcome-title">
            <div className="gm-briefing-top">
              <span className="kicker" style={{ marginBottom: 8 }}>
                <Sparkles size={13} /> Civic Policy Simulation
              </span>
              {simState.month > 0 && (
                <button
                  type="button"
                  className="gm-icon-btn"
                  onClick={() => setShowBriefingModal(false)}
                  title="Return to active simulation"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <h1 id="gm-welcome-title" className="gm-welcome-heading">
              Stewarding a City Through the Homelessness Crisis
            </h1>

            <blockquote className="gm-humility-quote">
              &ldquo;{INTRO_STATEMENT}&rdquo;
            </blockquote>

            <div className="gm-role-callout">
              <div>
                <strong>Your Role: All of Government.</strong> Not just the Mayor, Supervisors, or one department — you
                hold land-use zoning, tax policy, housing &amp; shelter budgets, subsidy design, opioid treatment,
                procurement, and local safety nets together.
              </div>
              <div>
                <strong>Your Goal: Help as many people as possible</strong> over a 10-year horizon, measured directly
                against what would have happened under the Status Quo.
              </div>
            </div>

            <div className="gm-scenario-picker">
              <div className="hc-micro-label">Select a Starting Scenario</div>
              <div className="gm-scenario-cards">
                {SCENARIOS.map((sc) => {
                  const active = sc.id === selectedScenarioId
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      className={`gm-scen-btn ${active ? 'active' : ''}`}
                      onClick={() => setSelectedScenarioId(sc.id)}
                    >
                      <div className="gm-scen-top">
                        <strong>{sc.name}</strong>
                        <span className="gm-scen-badge">{sc.badge}</span>
                      </div>
                      <div className="gm-scen-sub">{sc.subtitle}</div>
                      <p className="gm-scen-desc">{sc.description}</p>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="gm-briefing-actions">
              {simState.month > 0 && (
                <button type="button" className="hc-ghost-btn" onClick={() => setShowBriefingModal(false)}>
                  Resume Current Run ({formatCalendarDate(simState.month)})
                </button>
              )}
              <button
                type="button"
                className="gm-primary-cta"
                onClick={() => {
                  startScenario(selectedScenarioId, true)
                  setIsPlaying(true)
                }}
              >
                <Play size={16} />
                <span>Begin 10-Year Stewardship</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          10-YEAR LEGACY REPORT / RECALL DEBRIEF MODAL
          =================================================================== */}
      {legacySummaryOpen && (
        <div className="gm-modal-backdrop">
          <div className="gm-modal gm-legacy-modal" role="dialog" aria-modal="true">
            <div className="gm-dilemma-kicker">
              <Award size={15} />
              <span>
                {simState.publicTrust <= 7
                  ? `Voter Recall Triggered · ${formatCalendarDate(simState.month)}`
                  : `10-Year Stewardship Complete · ${formatCalendarDate(simState.month)}`}
              </span>
            </div>

            <h2 className="gm-modal-title">
              {simState.publicTrust <= 7
                ? 'Administration Ended Early by Voter Recall'
                : 'Your 10-Year Civic Legacy vs. Status Quo'}
            </h2>

            <p className="gm-dilemma-summary">
              {simState.publicTrust <= 7
                ? 'Public trust collapsed under the weight of street conditions, fiscal strain, or political backlash before long-term reforms could mature.'
                : `Over ${simState.month} months of unified stewardship, here is how your policies reshaped human lives and housing dynamics compared with an unchanged Status Quo:`}
            </p>

            <div className="gm-legacy-grid">
              <div className="gm-legacy-stat">
                <span className="k">Total People Helped (Housed + Prevented + Diverted)</span>
                <strong className="v">{fmtNum(totalHelped)}</strong>
                <span className={`sub ${netAdditionalHelped >= 0 ? 'good' : 'bad'}`}>
                  {fmtSigned(netAdditionalHelped)} vs. Status Quo ({fmtNum(cfTotalHelped)})
                </span>
              </div>

              <div className="gm-legacy-stat">
                <span className="k">Lives Saved (Overdose &amp; Street Exposure)</span>
                <strong className={`v ${livesSavedVsCf >= 0 ? 'good' : 'bad'}`}>
                  {livesSavedVsCf >= 0 ? `+${fmtNum(livesSavedVsCf)} Saved` : `${fmtNum(livesSavedVsCf)}`}
                </strong>
                <span className="sub">
                  {fmtNum(totalDeaths)} deaths vs. {fmtNum(cfTotalDeaths)} under Status Quo
                </span>
              </div>

              <div className="gm-legacy-stat">
                <span className="k">Ending Homeless Population</span>
                <strong className="v">{fmtNum(totalHomeless)}</strong>
                <span className={`sub ${totalHomeless < cfTotalHomeless ? 'good' : 'bad'}`}>
                  {fmtNum(simState.unsheltered)} unsheltered (Status Quo ended at {fmtNum(cfTotalHomeless)})
                </span>
              </div>

              <div className="gm-legacy-stat">
                <span className="k">Ending 1BR Rent &amp; New Homes Built</span>
                <strong className="v">${fmtNum(simState.medianRentDollars)}/mo</strong>
                <span className="sub">
                  {fmtNum(simState.totals.newMarketUnitsBuilt + simState.totals.newPshUnitsAdded)} market &amp; PSH
                  homes delivered
                </span>
              </div>
            </div>

            <div className="gm-empirical-box">
              <div className="gm-empirical-label">Policy Historian&apos;s Synthesis</div>
              <p>
                {simState.marketRentIndex <= 92 && netAdditionalHelped > 4000
                  ? 'By pairing built-environment housing abundance (Colburn & Aldern) with faster PSH turnover, shallow subsidies, and low-barrier MAT, you bent down the structural inflow faucet while clearing bureaucratic move-in delays.'
                  : simState.marketRentIndex >= 106
                  ? 'Even with dedicated homelessness spending, tight zoning and rising rents ($' +
                    fmtNum(simState.medianRentDollars) +
                    '/mo) kept refilling the bathtub — illustrating why homelessness is fundamentally a housing-supply problem alongside an acute care challenge.'
                  : 'Incremental operational and treatment gains helped thousands more residents than the Status Quo, though deeper housing-supply and subsidy-churn reforms are needed to permanently shrink the nightly count.'}
              </p>
            </div>

            <div className="gm-briefing-actions">
              <button
                type="button"
                className="hc-ghost-btn"
                onClick={() => {
                  setLegacySummaryOpen(false)
                  setShowBriefingModal(true)
                }}
              >
                Try Another Scenario
              </button>
              {simState.publicTrust > 7 && (
                <button
                  type="button"
                  className="gm-primary-cta"
                  onClick={() => {
                    setEndlessUnlocked(true)
                    setLegacySummaryOpen(false)
                    setIsPlaying(true)
                  }}
                >
                  <FastForward size={15} />
                  <span>Continue in Endless Mode</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default HomelessPolicyGame
