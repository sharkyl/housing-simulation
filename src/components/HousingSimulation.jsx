import React, { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  DollarSign,
  RotateCcw,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react'

const TARGET_OCCUPANCY = 0.93
const BASE_UNITS = 11675 // SF HSH 2023 PSH baseline (HOC Data Officer Report)
const BASE_COST_PER_UNIT = 43500
const BASE_ANNUAL_BUDGET = BASE_UNITS * BASE_COST_PER_UNIT // ~$507.9M/yr

const HORIZON_OPTIONS = [5, 10, 20]

const SCENARIOS = [
  {
    id: 'status-quo',
    label: 'SF Status Quo',
    tag: '10-yr stay · flat budget',
    description: '10% annual churn with steady inflow and no new funding — most newcomers are turned away.',
    values: {
      housingCost: 43500,
      monthlyInflow: 250,
      stayLength: 10,
      annualGrowthRate: 0,
      years: 10,
    },
  },
  {
    id: 'for-life',
    label: 'Effectively For Life',
    tag: '20-yr stay · lottery trap',
    description: 'Near-permanent subsidies (~5% churn): a small share of recipients receive $870k+ each while over 80% of inflow is left out.',
    values: {
      housingCost: 43500,
      monthlyInflow: 250,
      stayLength: 20,
      annualGrowthRate: 0,
      years: 10,
    },
  },
  {
    id: 'build-out',
    label: 'Build Our Way Out',
    tag: '+6.5%/yr budget growth',
    description: 'Trying to absorb inflow without changing stay length causes annual and cumulative budgets to skyrocket.',
    values: {
      housingCost: 43500,
      monthlyInflow: 250,
      stayLength: 10,
      annualGrowthRate: 6.5,
      years: 10,
    },
  },
  {
    id: 'lower-cost',
    label: 'Shallow Subsidy ($18k/yr)',
    tag: '2.4× units · same budget',
    description: 'Lowering per-unit subsidy cost funds far more units on the exact same $508M/yr budget, serving most inflow.',
    values: {
      housingCost: 18000,
      monthlyInflow: 250,
      stayLength: 10,
      annualGrowthRate: 0,
      years: 10,
    },
  },
  {
    id: 'higher-churn',
    label: 'Time-Limited (3-yr Stay)',
    tag: '33% churn · flat budget',
    description: 'Shorter, graduation-oriented subsidies house 100% of inflow on the exact same flat budget.',
    values: {
      housingCost: 43500,
      monthlyInflow: 250,
      stayLength: 3,
      annualGrowthRate: 0,
      years: 10,
    },
  },
  {
    id: 'prevention',
    label: 'Cut Inflow in Half',
    tag: '125/mo · prevention first',
    description: 'Upstream homelessness prevention halves inflow, cutting unmet need dramatically without new construction.',
    values: {
      housingCost: 43500,
      monthlyInflow: 125,
      stayLength: 10,
      annualGrowthRate: 0,
      years: 10,
    },
  },
]

const DEFAULT_STATE = SCENARIOS[0].values

const formatCurrencyFull = (value) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Math.round(value))

const formatCurrencyCompact = (value) => {
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)}M`
  if (abs >= 1e3) return `${sign}$${Math.round(abs / 1e3)}k`
  return `${sign}$${Math.round(abs)}`
}

const formatNumber = (value) => Math.round(value).toLocaleString('en-US')

const runSimulation = ({ housingCost, monthlyInflow, stayLength, annualGrowthRate, years }) => {
  const monthlyTurnoverRate = 1 / (stayLength * 12)
  const monthlyGrowthFactor = Math.pow(1 + annualGrowthRate / 100, 1 / 12) - 1

  // Holding the starting annual budget fixed (~$508M/yr SF PSH baseline),
  // lowering per-unit subsidy cost funds more units and serves more people.
  const startingUnits = Math.max(100, Math.round(BASE_ANNUAL_BUDGET / housingCost))
  const startingOccupied = startingUnits * TARGET_OCCUPANCY

  let totalUnits = startingUnits
  let occupied = startingOccupied

  // Counterfactual: units required to absorb 100% of inflow at the same stay length & cost
  let neededUnits = startingUnits
  let neededOccupied = startingOccupied

  let cumulativeInflow = 0
  let cumulativeHoused = 0
  let cumulativeTurnedAway = 0
  let cumulativeSpend = 0
  let cumulativeNeededSpend = 0

  const annualSeries = [
    {
      year: 0,
      label: 'Start',
      totalUnits: Math.round(totalUnits),
      occupied: Math.round(occupied),
      occupancyRate: Math.round((occupied / totalUnits) * 1000) / 10,
      annualBudget: Math.round(totalUnits * housingCost),
      annualNeededBudget: Math.round(neededUnits * housingCost),
      cumulativeSpend: 0,
      cumulativeNeededSpend: 0,
      cumulativeHoused: 0,
      cumulativeTurnedAway: 0,
      cumulativeInflow: 0,
      annualHoused: 0,
      annualTurnedAway: 0,
      neededUnits: Math.round(neededUnits),
    },
  ]

  for (let year = 1; year <= years; year += 1) {
    let yearHoused = 0
    let yearTurnedAway = 0
    let yearSpend = 0
    let yearNeededSpend = 0

    for (let m = 1; m <= 12; m += 1) {
      // 1. Planned system
      const newUnits = totalUnits * monthlyGrowthFactor
      totalUnits = Math.max(100, totalUnits + newUnits)

      const exits = occupied * monthlyTurnoverRate
      const usableCapacity = totalUnits * TARGET_OCCUPANCY
      const openings = Math.max(0, usableCapacity - (occupied - exits))

      const housedThisMonth = Math.min(monthlyInflow, openings)
      const turnedAwayThisMonth = Math.max(0, monthlyInflow - housedThisMonth)

      occupied = Math.min(totalUnits, Math.max(0, occupied - exits + housedThisMonth))

      const monthlySpend = totalUnits * (housingCost / 12)
      yearSpend += monthlySpend
      cumulativeSpend += monthlySpend

      yearHoused += housedThisMonth
      yearTurnedAway += turnedAwayThisMonth
      cumulativeInflow += monthlyInflow
      cumulativeHoused += housedThisMonth
      cumulativeTurnedAway += turnedAwayThisMonth

      // 2. Counterfactual: housing 100% of inflow at this stay length
      const neededExits = neededOccupied * monthlyTurnoverRate
      neededOccupied = Math.max(0, neededOccupied - neededExits + monthlyInflow)
      neededUnits = Math.max(neededUnits, neededOccupied / TARGET_OCCUPANCY)
      const monthlyNeededSpend = neededUnits * (housingCost / 12)
      yearNeededSpend += monthlyNeededSpend
      cumulativeNeededSpend += monthlyNeededSpend
    }

    annualSeries.push({
      year,
      label: `Yr ${year}`,
      totalUnits: Math.round(totalUnits),
      occupied: Math.round(occupied),
      occupancyRate: Math.round((occupied / totalUnits) * 1000) / 10,
      annualBudget: Math.round(yearSpend),
      annualNeededBudget: Math.round(yearNeededSpend),
      cumulativeSpend: Math.round(cumulativeSpend),
      cumulativeNeededSpend: Math.round(cumulativeNeededSpend),
      cumulativeHoused: Math.round(cumulativeHoused),
      cumulativeTurnedAway: Math.round(cumulativeTurnedAway),
      cumulativeInflow: Math.round(cumulativeInflow),
      annualHoused: Math.round(yearHoused),
      annualTurnedAway: Math.round(yearTurnedAway),
      neededUnits: Math.round(neededUnits),
    })
  }

  const finalPoint = annualSeries[annualSeries.length - 1]
  const startBudget = startingUnits * housingCost
  const housedPct = cumulativeInflow > 0 ? (cumulativeHoused / cumulativeInflow) * 100 : 100
  const turnedAwayPct = Math.max(0, 100 - housedPct)
  const subsidyPerRecipient = housingCost * stayLength
  const annualChurnPct = Math.round((1 / stayLength) * 1000) / 10
  const annualInflow = monthlyInflow * 12
  const year1Openings = Math.round(startingOccupied / stayLength + startingUnits * (annualGrowthRate / 100) * TARGET_OCCUPANCY)
  const steadyStateUnitsNeeded = Math.round((annualInflow * stayLength) / TARGET_OCCUPANCY)
  const steadyStateAnnualBudget = steadyStateUnitsNeeded * housingCost

  return {
    annualSeries,
    startingUnits,
    startBudget,
    endBudget: finalPoint.annualBudget,
    endNeededBudget: finalPoint.annualNeededBudget,
    endUnits: finalPoint.totalUnits,
    endNeededUnits: finalPoint.neededUnits,
    endOccupancy: finalPoint.occupancyRate,
    cumulativeInflow: Math.round(cumulativeInflow),
    cumulativeHoused: Math.round(cumulativeHoused),
    cumulativeTurnedAway: Math.round(cumulativeTurnedAway),
    cumulativeSpend: Math.round(cumulativeSpend),
    cumulativeNeededSpend: Math.round(cumulativeNeededSpend),
    housedPct,
    turnedAwayPct,
    subsidyPerRecipient,
    annualChurnPct,
    annualInflow,
    year1Openings: Math.max(0, year1Openings),
    steadyStateUnitsNeeded,
    steadyStateAnnualBudget,
  }
}

const getOddsTone = (housedPct) => {
  if (housedPct >= 90) return 'good'
  if (housedPct >= 55) return 'warn'
  return 'bad'
}

const HousingSimulation = ({ theme = 'light' }) => {
  const isLight = theme === 'light'
  const [housingCost, setHousingCost] = useState(DEFAULT_STATE.housingCost)
  const [monthlyInflow, setMonthlyInflow] = useState(DEFAULT_STATE.monthlyInflow)
  const [stayLength, setStayLength] = useState(DEFAULT_STATE.stayLength)
  const [annualGrowthRate, setAnnualGrowthRate] = useState(DEFAULT_STATE.annualGrowthRate)
  const [years, setYears] = useState(DEFAULT_STATE.years)
  const [budgetView, setBudgetView] = useState('cumulative') // 'cumulative' | 'annual'
  const [activeScenario, setActiveScenario] = useState(SCENARIOS[0].id)

  const sim = useMemo(
    () =>
      runSimulation({
        housingCost,
        monthlyInflow,
        stayLength,
        annualGrowthRate,
        years,
      }),
    [housingCost, monthlyInflow, stayLength, annualGrowthRate, years],
  )

  const applyScenario = (scenario) => {
    setActiveScenario(scenario.id)
    setHousingCost(scenario.values.housingCost)
    setMonthlyInflow(scenario.values.monthlyInflow)
    setStayLength(scenario.values.stayLength)
    setAnnualGrowthRate(scenario.values.annualGrowthRate)
    setYears(scenario.values.years)
  }

  const handleManualChange = (setter) => (value) => {
    setActiveScenario('custom')
    setter(value)
  }

  const handleReset = () => applyScenario(SCENARIOS[0])

  const oddsTone = getOddsTone(sim.housedPct)
  const recipientsOutOf100 = Math.round(sim.housedPct)
  const leftOutOf100 = Math.max(0, 100 - recipientsOutOf100)
  const fundingGapCumulative = Math.max(0, sim.cumulativeNeededSpend - sim.cumulativeSpend)

  // Chart palette adapted for light/dark themes
  const chartColors = {
    grid: isLight ? '#e2e8f0' : '#1f2431',
    tick: isLight ? '#475569' : '#cbd5e1',
    axisLabel: isLight ? '#5a6774' : '#aab3c2',
    housed: isLight ? '#0d9488' : '#2dd4bf',
    housedFill: isLight ? 'rgba(13, 148, 136, 0.22)' : 'rgba(45, 212, 191, 0.22)',
    turnedAway: isLight ? '#dc2626' : '#f87171',
    turnedAwayFill: isLight ? 'rgba(220, 38, 38, 0.22)' : 'rgba(248, 113, 113, 0.24)',
    plannedBudget: isLight ? '#0b5c7a' : '#60a5fa',
    neededBudget: isLight ? '#ea580c' : '#fb923c',
    tooltipBg: isLight ? '#ffffff' : '#0f1118',
    tooltipBorder: isLight ? '#cbd5e1' : '#2a3144',
    tooltipText: isLight ? '#15202b' : '#e9eef7',
  }

  const insightSentence = useMemo(() => {
    if (sim.turnedAwayPct < 1) {
      return `At a ${stayLength}-year average stay (${sim.annualChurnPct}% annual churn), turnover keeps pace with ${formatNumber(sim.annualInflow)} newcomers/year — everyone who flows in can be housed within ${formatCurrencyCompact(sim.cumulativeSpend)} over ${years} years.`
    }
    return `At a ${stayLength}-year average stay (${sim.annualChurnPct}% annual churn), each recipient locks up ${formatCurrencyCompact(sim.subsidyPerRecipient)} in subsidies. Over ${years} years, the city spends ${formatCurrencyCompact(sim.cumulativeSpend)}, yet ${formatNumber(sim.cumulativeTurnedAway)} newcomers (${Math.round(sim.turnedAwayPct)}%) are turned away. Housing everyone permanently would require ${formatCurrencyCompact(sim.cumulativeNeededSpend)} (+${formatCurrencyCompact(fundingGapCumulative)}).`
  }, [sim, stayLength, years, fundingGapCumulative])

  return (
    <div className="page-shell hs-shell">
      {/* Header & Core Thesis */}
      <section className="panel hs-hero">
        <div className="hs-hero-top">
          <div>
            <div className="kicker">Interactive policy model</div>
            <h1 className="page-title">Cumulative Cost of Permanent Housing Subsidies</h1>
            <p className="page-subtitle">
              When housing subsidies are effectively permanent, a small share of <strong>recipients</strong> receive
              hundreds of thousands of dollars in lifelong support — while new inflow into homelessness is left to fend
              for themselves unless the budget grows forever.
            </p>
          </div>
          <div className="hs-horizon-wrap">
            <span className="hc-micro-label">Time horizon</span>
            <div className="hs-segmented" role="group" aria-label="Simulation time horizon">
              {HORIZON_OPTIONS.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  className={`hs-seg-btn ${years === yr ? 'active' : ''}`}
                  onClick={() => setYears(yr)}
                >
                  {yr} Years
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Scenario Preset Pills */}
        <div className="hs-scenarios-block">
          <div className="hs-scenarios-header">
            <span className="hc-micro-label" style={{ marginBottom: 0 }}>
              <Sparkles size={12} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
              Explore policy scenarios
            </span>
            <button type="button" className="hc-ghost-btn" onClick={handleReset}>
              <RotateCcw size={13} />
              Reset to SF baseline
            </button>
          </div>
          <div className="hs-scenario-grid">
            {SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                className={`hs-scenario-card ${activeScenario === sc.id ? 'active' : ''}`}
                onClick={() => applyScenario(sc)}
              >
                <div className="hs-scenario-title">{sc.label}</div>
                <div className="hs-scenario-tag">{sc.tag}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Live Takeaway Banner */}
      <section className={`panel hs-insight-banner tone-${oddsTone}`}>
        <div className="hs-insight-icon">
          {oddsTone === 'good' ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
        </div>
        <div className="hs-insight-text">{insightSentence}</div>
      </section>

      {/* 4 Headline KPI Cards */}
      <div className="hs-kpi-grid">
        <div className="panel hs-kpi-card">
          <div className="hs-kpi-top">
            <span className="hs-kpi-label">Lifetime Subsidy per Recipient</span>
            <DollarSign size={16} className="hs-kpi-icon" />
          </div>
          <div className="hs-kpi-value">{formatCurrencyCompact(sim.subsidyPerRecipient)}</div>
          <div className="hs-kpi-sub">
            {formatCurrencyFull(housingCost)}/yr × {stayLength} {stayLength === 1 ? 'year' : 'years'} avg. stay
          </div>
        </div>

        <div className={`panel hs-kpi-card tone-${oddsTone}`}>
          <div className="hs-kpi-top">
            <span className="hs-kpi-label">Inflow &ldquo;Lottery Odds&rdquo;</span>
            <UserCheck size={16} className="hs-kpi-icon" />
          </div>
          <div className={`hs-kpi-value tone-${oddsTone}`}>{Math.round(sim.housedPct)}%</div>
          <div className="hs-kpi-sub">
            {formatNumber(sim.cumulativeHoused)} of {formatNumber(sim.cumulativeInflow)} newcomers housed ({years} yrs)
          </div>
        </div>

        <div className={`panel hs-kpi-card ${sim.cumulativeTurnedAway > 0 ? 'tone-bad' : 'tone-good'}`}>
          <div className="hs-kpi-top">
            <span className="hs-kpi-label">Left to Fend for Themselves</span>
            <UserX size={16} className="hs-kpi-icon" />
          </div>
          <div className={`hs-kpi-value ${sim.cumulativeTurnedAway > 0 ? 'tone-bad' : 'tone-good'}`}>
            {formatNumber(sim.cumulativeTurnedAway)}
          </div>
          <div className="hs-kpi-sub">
            {sim.cumulativeTurnedAway > 0
              ? `~${formatNumber(sim.cumulativeTurnedAway / years)} people/yr turned away`
              : 'Zero unmet inflow — system keeps up'}
          </div>
        </div>

        <div className="panel hs-kpi-card">
          <div className="hs-kpi-top">
            <span className="hs-kpi-label">{years}-Year Cumulative Cost</span>
            <TrendingUp size={16} className="hs-kpi-icon" />
          </div>
          <div className="hs-kpi-value">{formatCurrencyCompact(sim.cumulativeSpend)}</div>
          <div className="hs-kpi-sub">
            {fundingGapCumulative > 1_000_000
              ? `Housing all inflow: ${formatCurrencyCompact(sim.cumulativeNeededSpend)}`
              : `Annual budget: ${formatCurrencyCompact(sim.endBudget)}/yr`}
          </div>
        </div>
      </div>

      {/* Controls + Lottery Visual Grid */}
      <div className="hs-main-grid">
        {/* Left: Sliders */}
        <section className="panel hs-controls-panel">
          <div className="section-heading">
            <h2>Policy Levers</h2>
            <span className="helper">Base budget: {formatCurrencyCompact(BASE_ANNUAL_BUDGET)}/yr (SF PSH)</span>
          </div>

          <div className="hs-slider-list">
            {/* Slider 1: Stay Length */}
            <div className="hs-slider-item">
              <div className="hs-slider-head">
                <label htmlFor="hs-stay" className="hs-slider-label">
                  <Clock size={14} /> Average length of stay
                </label>
                <span className="hs-slider-val">
                  {stayLength} {stayLength === 1 ? 'year' : 'years'}
                  <span className="hs-slider-chip">{sim.annualChurnPct}% churn/yr</span>
                </span>
              </div>
              <input
                id="hs-stay"
                type="range"
                className="hc-range hc-range-primary"
                min={1}
                max={25}
                step={0.5}
                value={stayLength}
                onChange={(e) => handleManualChange(setStayLength)(Number(e.target.value))}
              />
              <div className="hc-range-scale">
                <span>1 yr (rapid exit)</span>
                <span>10 yrs (SF PSH est.)</span>
                <span>25 yrs (for life)</span>
              </div>
            </div>

            {/* Slider 2: Monthly Inflow */}
            <div className="hs-slider-item">
              <div className="hs-slider-head">
                <label htmlFor="hs-inflow" className="hs-slider-label">
                  <Users size={14} /> New inflow seeking housing
                </label>
                <span className="hs-slider-val">
                  {formatNumber(monthlyInflow)}/mo
                  <span className="hs-slider-chip">{formatNumber(sim.annualInflow)}/yr</span>
                </span>
              </div>
              <input
                id="hs-inflow"
                type="range"
                className="hc-range"
                min={50}
                max={500}
                step={5}
                value={monthlyInflow}
                onChange={(e) => handleManualChange(setMonthlyInflow)(Number(e.target.value))}
              />
              <div className="hc-range-scale">
                <span>50/mo (600/yr)</span>
                <span>250/mo (3,000/yr)</span>
                <span>500/mo (6,000/yr)</span>
              </div>
            </div>

            {/* Slider 3: Annual Cost per Unit */}
            <div className="hs-slider-item">
              <div className="hs-slider-head">
                <label htmlFor="hs-cost" className="hs-slider-label">
                  <DollarSign size={14} /> Annual subsidy cost per unit
                </label>
                <span className="hs-slider-val">
                  {formatCurrencyFull(housingCost)}/yr
                  <span className="hs-slider-chip">{formatNumber(sim.startingUnits)} units funded</span>
                </span>
              </div>
              <input
                id="hs-cost"
                type="range"
                className="hc-range"
                min={15000}
                max={75000}
                step={500}
                value={housingCost}
                onChange={(e) => handleManualChange(setHousingCost)(Number(e.target.value))}
              />
              <div className="hc-range-scale">
                <span>$15k (voucher/rapid)</span>
                <span>$43.5k (SF PSH)</span>
                <span>$75k (intensive)</span>
              </div>
            </div>

            {/* Slider 4: Annual Budget Growth */}
            <div className="hs-slider-item">
              <div className="hs-slider-head">
                <label htmlFor="hs-growth" className="hs-slider-label">
                  <Building2 size={14} /> Annual budget growth rate
                </label>
                <span className="hs-slider-val">
                  {annualGrowthRate > 0 ? `+${annualGrowthRate}%` : `${annualGrowthRate}%`}/yr
                  <span className="hs-slider-chip">
                    {formatNumber(sim.endUnits)} units by Yr {years}
                  </span>
                </span>
              </div>
              <input
                id="hs-growth"
                type="range"
                className="hc-range"
                min={-5}
                max={10}
                step={0.5}
                value={annualGrowthRate}
                onChange={(e) => handleManualChange(setAnnualGrowthRate)(Number(e.target.value))}
              />
              <div className="hc-range-scale">
                <span>-5%/yr (cuts)</span>
                <span>0% (flat budget)</span>
                <span>+10%/yr (rapid build)</span>
              </div>
            </div>
          </div>
        </section>

        {/* Right: The Housing Lottery Visual */}
        <section className="panel hs-lottery-panel">
          <div className="section-heading">
            <h2>The &ldquo;Housing Lottery&rdquo; Effect</h2>
            <span className="helper">Every 100 newcomers over {years} yrs</span>
          </div>
          <p className="hs-lottery-desc">
            Each icon represents <strong>1% of new inflow</strong> seeking housing. Longer stays lock up existing units,
            shrinking the odds for everyone arriving next.
          </p>

          <div className="hs-dot-grid" role="img" aria-label={`${recipientsOutOf100} of 100 newcomers housed, ${leftOutOf100} left unhoused`}>
            {Array.from({ length: 100 }, (_, i) => {
              const isRecipient = i < recipientsOutOf100
              return (
                <div
                  key={i}
                  className={`hs-dot ${isRecipient ? 'is-winner' : 'is-left-out'}`}
                  title={isRecipient ? 'Housed (subsidy recipient)' : 'Left unhoused (no unit available)'}
                />
              )
            })}
          </div>

          <div className="hs-lottery-legend">
            <div className="hs-lottery-stat">
              <span className="hs-legend-swatch is-winner" />
              <div>
                <div className="hs-lottery-stat-num">{recipientsOutOf100} of 100 become recipients</div>
                <div className="hs-lottery-stat-sub">
                  Receive ~{formatCurrencyCompact(sim.subsidyPerRecipient)} over {stayLength} yrs
                </div>
              </div>
            </div>
            <div className="hs-lottery-stat">
              <span className="hs-legend-swatch is-left-out" />
              <div>
                <div className="hs-lottery-stat-num">{leftOutOf100} of 100 left behind</div>
                <div className="hs-lottery-stat-sub">
                  {leftOutOf100 > 0 ? 'No turnover slot available' : 'Everyone absorbed by turnover'}
                </div>
              </div>
            </div>
          </div>

          <div className="hs-mini-facts">
            <div className="stat-pill">
              <span className="k">Year 1 openings vs. inflow</span>
              <span className="v">
                {formatNumber(sim.year1Openings)} / {formatNumber(sim.annualInflow)}
              </span>
            </div>
            <div className="stat-pill">
              <span className="k">Steady-state budget to house all</span>
              <span className="v">{formatCurrencyCompact(sim.steadyStateAnnualBudget)}/yr</span>
            </div>
          </div>
        </section>
      </div>

      {/* Charts Grid */}
      <div className="hs-charts-grid">
        {/* Chart 1: Cumulative People Housed vs Turned Away */}
        <section className="panel hs-chart-panel">
          <div className="section-heading">
            <div>
              <h2>Who Gets Housed vs. Who Gets Left Behind</h2>
              <p className="hs-chart-sub">
                Cumulative new inflow over {years} years ({formatNumber(sim.cumulativeInflow)} total newcomers)
              </p>
            </div>
          </div>
          <div className="hs-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sim.annualSeries} margin={{ top: 16, right: 16, left: 6, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: chartColors.tick, fontSize: 12 }}
                  axisLine={{ stroke: chartColors.grid }}
                />
                <YAxis
                  tick={{ fill: chartColors.tick, fontSize: 12 }}
                  tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v)}
                  axisLine={{ stroke: chartColors.grid }}
                />
                <Tooltip
                  contentStyle={{
                    background: chartColors.tooltipBg,
                    border: `1px solid ${chartColors.tooltipBorder}`,
                    borderRadius: 10,
                    color: chartColors.tooltipText,
                    fontSize: 13,
                  }}
                  formatter={(value, name) => [formatNumber(value) + ' people', name]}
                />
                <Legend verticalAlign="top" height={34} />
                <Area
                  type="monotone"
                  dataKey="cumulativeHoused"
                  stackId="1"
                  name="Newcomers housed"
                  stroke={chartColors.housed}
                  fill={chartColors.housedFill}
                  strokeWidth={2.5}
                />
                <Area
                  type="monotone"
                  dataKey="cumulativeTurnedAway"
                  stackId="1"
                  name="Left unhoused (turned away)"
                  stroke={chartColors.turnedAway}
                  fill={chartColors.turnedAwayFill}
                  strokeWidth={2.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Chart 2: Cumulative or Annual Budget vs Cost to House Everyone */}
        <section className="panel hs-chart-panel">
          <div className="section-heading hs-chart-head-wrap">
            <div>
              <h2>{budgetView === 'cumulative' ? 'Cumulative Spend' : 'Annual Budget'} vs. Cost to House All Inflow</h2>
              <p className="hs-chart-sub">
                Comparing your planned supply against what it costs to absorb 100% of inflow at a {stayLength}-yr stay
              </p>
            </div>
            <div className="hs-segmented hs-segmented-sm" role="group" aria-label="Budget chart mode">
              <button
                type="button"
                className={`hs-seg-btn ${budgetView === 'cumulative' ? 'active' : ''}`}
                onClick={() => setBudgetView('cumulative')}
              >
                Cumulative
              </button>
              <button
                type="button"
                className={`hs-seg-btn ${budgetView === 'annual' ? 'active' : ''}`}
                onClick={() => setBudgetView('annual')}
              >
                Annual
              </button>
            </div>
          </div>
          <div className="hs-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sim.annualSeries} margin={{ top: 16, right: 16, left: 6, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: chartColors.tick, fontSize: 12 }}
                  axisLine={{ stroke: chartColors.grid }}
                />
                <YAxis
                  tick={{ fill: chartColors.tick, fontSize: 12 }}
                  tickFormatter={(v) => formatCurrencyCompact(v)}
                  axisLine={{ stroke: chartColors.grid }}
                />
                <Tooltip
                  contentStyle={{
                    background: chartColors.tooltipBg,
                    border: `1px solid ${chartColors.tooltipBorder}`,
                    borderRadius: 10,
                    color: chartColors.tooltipText,
                    fontSize: 13,
                  }}
                  formatter={(value, name) => [formatCurrencyCompact(value), name]}
                />
                <Legend verticalAlign="top" height={34} />
                <Line
                  type="monotone"
                  dataKey={budgetView === 'cumulative' ? 'cumulativeSpend' : 'annualBudget'}
                  name={budgetView === 'cumulative' ? 'Planned cumulative spend' : 'Planned annual budget'}
                  stroke={chartColors.plannedBudget}
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey={budgetView === 'cumulative' ? 'cumulativeNeededSpend' : 'annualNeededBudget'}
                  name={
                    budgetView === 'cumulative'
                      ? 'Cumulative spend to house 100% of inflow'
                      : 'Annual budget to house 100% of inflow'
                  }
                  stroke={chartColors.neededBudget}
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Policy Prompts & Model Notes */}
      <section className="panel hs-notes-panel">
        <div className="section-heading">
          <h2>Key Takeaways &amp; Policy Questions</h2>
          <span className="helper">Baseline: SF HSH 2023 PSH (11,675 units · ~93% target occupancy)</span>
        </div>
        <div className="hs-prompts-grid">
          <div className="hs-prompt-card">
            <h3>1. The &ldquo;Lottery&rdquo; Trap</h3>
            <p>
              When subsidies last 10–20+ years, a fixed budget buys lifelong housing for a small cohort (~$400k–$870k
              each) while thousands of newly homeless residents wait indefinitely for a slot to open.
            </p>
          </div>
          <div className="hs-prompt-card">
            <h3>2. You Can&rsquo;t Easily Build Out of Low Churn</h3>
            <p>
              Adding new units compounds the <strong>annual operating budget</strong> every year. To house 3,000
              newcomers/yr permanently (10-yr stay), the city would eventually need ~32,000 units — over $1.4B/year.
            </p>
          </div>
          <div className="hs-prompt-card">
            <h3>3. Flow Multiplies Capacity Without New Taxes</h3>
            <p>
              Increasing outflow (graduation to unsubsidized housing, shared housing, or time-limited shallow subsidies)
              expands how many people the <em>same</em> budget can serve — without cutting off newcomers.
            </p>
          </div>
          <div className="hs-prompt-card">
            <h3>4. Prevention Protects the Pipeline</h3>
            <p>
              Every household kept housed through low-cost prevention never enters the permanent housing queue, freeing
              expensive PSH slots for people with the highest acuity needs.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}

export default HousingSimulation
