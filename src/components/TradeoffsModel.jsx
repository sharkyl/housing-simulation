import React, { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  Layers,
  Percent,
  RotateCcw,
  Scale,
  Sparkles,
  Users,
} from 'lucide-react'

const MODEL = {
  laffer: { scale: 100, p: 1.0 },
  Nmin: 5,
  Nmax: 100,
  overheadBroad: 0.06,
  overheadNarrow: 0.02,
  utility: {
    scale: 1.2,
  },
  // Illustrative scale: 1 Laffer unit = $40k per 100 people in need ($1.0M peak = $100M per 10,000 people)
  dollarsPerUnit: 40000,
}

const PEAK_TAX = 50
const PEAK_REVENUE = 25 // 100 * 0.5 * (1 - 0.5)

const clamp01 = (x) => Math.max(0, Math.min(1, x))

const lafferRevenue = (t01) => {
  const t = clamp01(t01)
  return MODEL.laffer.scale * (t * (1 - Math.pow(t, MODEL.laffer.p)))
}

const peopleServed = (breadth01) => {
  const b = clamp01(breadth01)
  return MODEL.Nmin + (MODEL.Nmax - MODEL.Nmin) * b
}

const overheadFactor = (breadth01) => {
  const b = clamp01(breadth01)
  return 1 + MODEL.overheadBroad * b + MODEL.overheadNarrow * (1 - b)
}

const helpPerPerson = (revenue, breadth01) => {
  const N = peopleServed(breadth01)
  const overhead = overheadFactor(breadth01)
  const effectiveBudget = revenue / overhead
  return effectiveBudget / N
}

const utilityPerPerson = (help) => {
  if (help <= 0) return 0
  return 1 - Math.exp(-help / MODEL.utility.scale)
}

const totalImpact = (revenue, breadth01) => {
  const N = peopleServed(breadth01)
  const h = helpPerPerson(revenue, breadth01)
  return N * utilityPerPerson(h)
}

const MAX_THEORETICAL_IMPACT = totalImpact(PEAK_REVENUE, 1)

const SCENARIOS = [
  {
    id: 'balanced',
    label: 'Balanced Compromise',
    tag: 'Below peak · 57 of 100 served',
    tax: 35,
    breadth: 55,
  },
  {
    id: 'deep-few',
    label: 'Deep Care for a Few',
    tag: 'Below peak · 15 of 100 served',
    tax: 40,
    breadth: 10,
  },
  {
    id: 'spread-thin',
    label: 'Spread Thin for All',
    tag: 'Below peak · all 100 served',
    tax: 35,
    breadth: 100,
  },
  {
    id: 'peak-broad',
    label: 'Peak Revenue, Wide Reach',
    tag: 'At peak (t*) · 76 of 100 served',
    tax: 50,
    breadth: 75,
  },
  {
    id: 'over-taxed',
    label: 'Over-Taxed Trap',
    tag: 'Past peak · shrinking budget',
    tax: 80,
    breadth: 55,
  },
]

const formatCurrency = (value) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Math.round(value))

const formatCompactDollars = (value) => {
  const abs = Math.abs(value)
  if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`
  if (abs >= 1_000) return `$${Math.round(value / 1_000)}k`
  return `$${Math.round(value)}`
}

const describeSupportTier = (depthPct, helpDollars) => {
  if (helpDollars <= 0 || depthPct <= 0) {
    return {
      label: 'No Funding',
      short: 'Zero budget available',
      detail: 'At this tax rate, no revenue is raised to fund services.',
      tone: 'bad',
    }
  }
  if (depthPct >= 72) {
    return {
      label: 'Intensive Wraparound',
      short: 'Deep housing + clinical care',
      detail: 'Comprehensive permanent housing and intensive clinical/behavioral support for a small cohort.',
      tone: 'good',
    }
  }
  if (depthPct >= 42) {
    return {
      label: 'Substantial Support',
      short: 'Housing or sustained treatment',
      detail: 'Meaningful transitional housing, supportive subsidies, or sustained clinical treatment.',
      tone: 'good',
    }
  }
  if (depthPct >= 22) {
    return {
      label: 'Moderate Support',
      short: 'Shelter & case management',
      detail: 'Shelter beds, rapid rehousing stipends, and ongoing case management.',
      tone: 'warn',
    }
  }
  if (depthPct >= 10) {
    return {
      label: 'Light & Broad Touch',
      short: 'Outreach & prevention aid',
      detail: 'Street outreach, drop-in clinics, and light prevention assistance spread widely.',
      tone: 'warn',
    }
  }
  return {
    label: 'Stretched Too Thin',
    short: 'Diluted below threshold',
    detail: 'Funding is spread so thinly that individual interventions struggle to stabilize anyone.',
    tone: 'bad',
  }
}

const describeTaxZone = (tax) => {
  if (tax === 0 || tax === 100) {
    return { label: 'Zero revenue', shortPos: tax === 0 ? 'None' : 'Prohibitive', tone: 'bad' }
  }
  if (tax > PEAK_TAX) {
    return { label: 'Past peak — shrinking', shortPos: 'Above peak', tone: 'bad' }
  }
  if (tax >= 47 && tax <= 53) {
    return { label: 'At hypothetical peak', shortPos: 'At peak (t*)', tone: 'good' }
  }
  return { label: 'Below peak (rising)', shortPos: 'Below peak', tone: 'good' }
}

const TradeoffsModel = ({ theme = 'light' }) => {
  const isLight = theme === 'light'
  const [tax, setTax] = useState(SCENARIOS[0].tax)
  const [breadth, setBreadth] = useState(SCENARIOS[0].breadth)
  const [activeScenario, setActiveScenario] = useState(SCENARIOS[0].id)
  const [allocMetric, setAllocMetric] = useState('depth') // 'depth' | 'impact'

  const tax01 = tax / 100
  const breadth01 = breadth / 100

  const metrics = useMemo(() => {
    const rev = lafferRevenue(tax01)
    const revDollars = rev * MODEL.dollarsPerUnit
    const peakDollars = PEAK_REVENUE * MODEL.dollarsPerUnit
    const pctOfPeak = (rev / PEAK_REVENUE) * 100
    const served = Math.round(peopleServed(breadth01))
    const unserved = 100 - served
    const overheadPct = (overheadFactor(breadth01) - 1) * 100
    const effectiveDollars = (rev / overheadFactor(breadth01)) * MODEL.dollarsPerUnit
    const helpUnits = helpPerPerson(rev, breadth01)
    const helpDollars = helpUnits * MODEL.dollarsPerUnit
    const depth = utilityPerPerson(helpUnits)
    const depthPct = Math.round(depth * 100)
    const impact = totalImpact(rev, breadth01)
    const impactPctOfMax = (impact / MAX_THEORETICAL_IMPACT) * 100
    const mirrorTax = 100 - tax

    return {
      rev,
      revDollars,
      peakDollars,
      pctOfPeak,
      served,
      unserved,
      overheadPct,
      effectiveDollars,
      helpUnits,
      helpDollars,
      depth,
      depthPct,
      impact,
      impactPctOfMax,
      mirrorTax,
    }
  }, [tax, tax01, breadth01])

  const taxZone = describeTaxZone(tax)
  const supportTier = describeSupportTier(metrics.depthPct, metrics.helpDollars)

  // Laffer curve series (0% to 100% in 2% steps)
  const lafferData = useMemo(() => {
    const rows = []
    for (let t = 0; t <= 100; t += 2) {
      const r = lafferRevenue(t / 100)
      rows.push({
        tax: t,
        revenueDollars: Math.round(r * MODEL.dollarsPerUnit),
        revenueUnits: Number(r.toFixed(2)),
      })
    }
    return rows
  }, [])

  // Allocation frontier series (5 to 100 people served)
  const allocData = useMemo(() => {
    const rows = []
    const steps = 40
    for (let i = 0; i <= steps; i += 1) {
      const b = i / steps
      const N = Math.round(peopleServed(b))
      const hCurrent = helpPerPerson(metrics.rev, b)
      const hPeak = helpPerPerson(PEAK_REVENUE, b)
      rows.push({
        people: N,
        breadthPct: Math.round(b * 100),
        helpDollars: Math.round(hCurrent * MODEL.dollarsPerUnit),
        peakHelpDollars: Math.round(hPeak * MODEL.dollarsPerUnit),
        impactScore: Number(totalImpact(metrics.rev, b).toFixed(2)),
        peakImpactScore: Number(totalImpact(PEAK_REVENUE, b).toFixed(2)),
        depthPct: Math.round(utilityPerPerson(hCurrent) * 100),
      })
    }
    return rows
  }, [metrics.rev])

  const bannerTone = useMemo(() => {
    if (tax === 0 || tax === 100 || tax > PEAK_TAX) return 'bad'
    if (metrics.served <= 18 || metrics.depthPct < 15) return 'warn'
    return 'good'
  }, [tax, metrics.served, metrics.depthPct])

  const insightSentence = useMemo(() => {
    if (tax === 0) {
      return 'With no tax revenue raised, the public budget is $0 — all 100 people in need go unserved regardless of how you design the program.'
    }
    if (tax === 100) {
      return 'At the prohibitive extreme of the curve, economic activity collapses and public revenue drops to $0 — showing that higher rates do not automatically buy more care.'
    }
    if (tax > PEAK_TAX) {
      return `Past the hypothetical revenue peak: over-taxing shrinks the budget to ${formatCompactDollars(metrics.revDollars)} (${Math.round(metrics.pctOfPeak)}% of peak). A much lower tax level below the peak (gray dot on the curve) raises the exact same budget with far less economic drag.`
    }
    const taxPhrase =
      tax >= 47 && tax <= 53
        ? `At the hypothetical revenue peak (${Math.round(metrics.pctOfPeak)}% of max budget)`
        : `With taxes below the hypothetical revenue peak (${Math.round(metrics.pctOfPeak)}% of max budget)`
    if (metrics.served <= 18) {
      return `${taxPhrase}, a concentrated strategy delivers ${formatCurrency(metrics.helpDollars)}/person (${supportTier.label.toLowerCase()}) to just ${metrics.served} of 100 people — leaving ${metrics.unserved} completely unserved.`
    }
    if (metrics.served >= 85) {
      return `${taxPhrase}, universal reach spreads ${formatCompactDollars(metrics.revDollars)} across ${metrics.served} of 100 people — lowering support to ${formatCurrency(metrics.helpDollars)}/person (${metrics.depthPct}% depth, ${supportTier.label.toLowerCase()}).`
    }
    return `${taxPhrase}, you fund ${metrics.served} of 100 people at ${formatCurrency(metrics.helpDollars)}/person (${supportTier.label}) while ${metrics.unserved} remain unserved.`
  }, [tax, metrics, supportTier])

  const applyScenario = (scenario) => {
    setActiveScenario(scenario.id)
    setTax(scenario.tax)
    setBreadth(scenario.breadth)
  }

  const handleTaxChange = (nextTax) => {
    setActiveScenario('custom')
    setTax(nextTax)
  }

  const handleBreadthChange = (nextBreadth) => {
    setActiveScenario('custom')
    setBreadth(nextBreadth)
  }

  const chartColors = {
    grid: isLight ? '#e2e8f0' : '#1f2431',
    tick: isLight ? '#475569' : '#cbd5e1',
    curve: isLight ? '#0b5c7a' : '#38bdf8',
    curveFill: isLight ? 'rgba(11, 92, 122, 0.16)' : 'rgba(56, 189, 248, 0.18)',
    impactCurve: isLight ? '#0d9488' : '#2dd4bf',
    impactFill: isLight ? 'rgba(13, 148, 136, 0.16)' : 'rgba(45, 212, 191, 0.18)',
    peakGhost: isLight ? '#94a3b8' : '#64748b',
    dangerZone: isLight ? 'rgba(220, 38, 38, 0.08)' : 'rgba(248, 113, 113, 0.11)',
    dangerStroke: isLight ? '#dc2626' : '#f87171',
    dotActive: isLight ? '#ea580c' : '#fb923c',
    dotMirror: isLight ? '#64748b' : '#94a3b8',
    tooltipBg: isLight ? '#ffffff' : '#0f1118',
    tooltipBorder: isLight ? '#cbd5e1' : '#2a3144',
    tooltipText: isLight ? '#15202b' : '#e9eef7',
  }

  // Color of the fill bar inside each served person tile
  const tileDepthTone =
    metrics.helpDollars <= 0
      ? 'empty'
      : metrics.depthPct >= 42
      ? 'deep'
      : metrics.depthPct >= 20
      ? 'mid'
      : 'thin'

  const breadthLabelText =
    breadth <= 12
      ? 'Concentrated (deep care, few people)'
      : breadth >= 88
      ? 'Broad (universal reach, thin support)'
      : `Balanced mix (${metrics.served} of 100 served)`

  return (
    <div className="page-shell to-shell">
      {/* Hero Header + Scenario Presets */}
      <section className="panel hs-hero">
        <div className="hs-hero-top">
          <div>
            <div className="kicker">Conceptual policy model · Scarcity &amp; tradeoffs</div>
            <h1 className="page-title">Public Health Allocation Tradeoffs</h1>
            <p className="page-subtitle">
              Every public health system faces two coupled limits: <strong>how much revenue taxes can raise</strong>{' '}
              before shrinking the tax base, and <strong>how thinly that budget can be stretched</strong> across people
              in need. Move both levers below to feel the tension between <em>depth of care</em> and{' '}
              <em>breadth of reach</em>.
            </p>
          </div>
          <div className="to-scale-note">
            <span className="hc-micro-label" style={{ marginBottom: 4 }}>
              Illustrative scale (not a real-world rate)
            </span>
            <div className="to-scale-pill">
              <div>
                <strong>$1.0M peak budget</strong> across <strong>100 people in need</strong>
              </div>
              <span>Revenue peak sits at midpoint (t*) purely for illustration — not a 50% tax target</span>
            </div>
          </div>
        </div>

        {/* Scenario Presets */}
        <div className="hs-scenarios-block">
          <div className="hs-scenarios-header">
            <span className="hc-micro-label" style={{ marginBottom: 0 }}>
              <Sparkles size={12} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
              Explore policy scenarios
            </span>
            <button
              type="button"
              className="hc-ghost-btn"
              onClick={() => applyScenario(SCENARIOS[0])}
            >
              <RotateCcw size={13} />
              Reset to default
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
      <section className={`panel hs-insight-banner tone-${bannerTone}`}>
        <div className="hs-insight-icon">
          {bannerTone === 'good' ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
        </div>
        <div className="hs-insight-text">{insightSentence}</div>
      </section>

      {/* 4 Headline KPI Cards */}
      <div className="hs-kpi-grid">
        <div className={`panel hs-kpi-card tone-${taxZone.tone}`}>
          <div className="hs-kpi-top">
            <span className="hs-kpi-label">Public Budget (Laffer)</span>
            <DollarSign size={16} className="hs-kpi-icon" />
          </div>
          <div className={`hs-kpi-value tone-${taxZone.tone === 'bad' ? 'bad' : ''}`}>
            {formatCompactDollars(metrics.revDollars)}
          </div>
          <div className="hs-kpi-sub">
            {Math.round(metrics.pctOfPeak)}% of $1.00M peak · {taxZone.label}
          </div>
        </div>

        <div className="panel hs-kpi-card">
          <div className="hs-kpi-top">
            <span className="hs-kpi-label">People Served</span>
            <Users size={16} className="hs-kpi-icon" />
          </div>
          <div className="hs-kpi-value">{metrics.served} / 100</div>
          <div className="hs-kpi-sub">
            {metrics.unserved > 0
              ? `${metrics.unserved} people left unserved (${metrics.overheadPct.toFixed(1)}% admin overhead)`
              : `Everyone reached (${metrics.overheadPct.toFixed(1)}% admin overhead)`}
          </div>
        </div>

        <div className={`panel hs-kpi-card tone-${supportTier.tone}`}>
          <div className="hs-kpi-top">
            <span className="hs-kpi-label">Support per Person</span>
            <Layers size={16} className="hs-kpi-icon" />
          </div>
          <div className={`hs-kpi-value tone-${supportTier.tone}`}>
            {formatCompactDollars(metrics.helpDollars)}
          </div>
          <div className="hs-kpi-sub">
            {supportTier.label} · {metrics.depthPct}% support depth
          </div>
        </div>

        <div className="panel hs-kpi-card">
          <div className="hs-kpi-top">
            <span className="hs-kpi-label">Total Impact Score</span>
            <Activity size={16} className="hs-kpi-icon" />
          </div>
          <div className="hs-kpi-value">{metrics.impact.toFixed(1)}</div>
          <div className="hs-kpi-sub">
            {Math.round(metrics.impactPctOfMax)}% of max utility · diminishing returns curve
          </div>
        </div>
      </div>

      {/* Controls + 100-Person Living Allocation Grid */}
      <div className="hs-main-grid">
        {/* Left: Policy Levers + Individual Support Depth Gauge */}
        <section className="panel hs-controls-panel">
          <div className="section-heading">
            <h2>Policy Levers</h2>
            <span className="helper">Drag either slider to see both effects live</span>
          </div>

          <div className="hs-slider-list">
            {/* Lever 1: Tax Level relative to hypothetical peak */}
            <div className={`hs-slider-item ${tax > PEAK_TAX ? 'to-slider-warn' : ''}`}>
              <div className="hs-slider-head">
                <label htmlFor="to-tax" className="hs-slider-label">
                  <Percent size={14} /> Tax Level (Relative to Hypothetical Peak)
                </label>
                <span className="hs-slider-val">
                  {taxZone.shortPos}
                  <span className={`hs-slider-chip ${tax > PEAK_TAX ? 'to-chip-bad' : ''}`}>
                    {taxZone.label}
                  </span>
                </span>
              </div>
              <input
                id="to-tax"
                type="range"
                className="hc-range hc-range-primary"
                min={0}
                max={100}
                step={1}
                value={tax}
                onChange={(e) => handleTaxChange(Number(e.target.value))}
              />
              <div className="hc-range-scale">
                <span>None ($0)</span>
                <span>Hypothetical peak t* ($1.0M)</span>
                <span>Prohibitive ($0)</span>
              </div>
              <p className="to-slider-hint">
                {tax < PEAK_TAX
                  ? 'Positioned below the hypothetical revenue-maximizing rate (placed at the midpoint purely for illustration — not a literal 50% tax rate). Moving closer to the peak yields diminishing extra revenue.'
                  : tax === PEAK_TAX
                  ? 'At the hypothetical revenue-maximizing point (t*). Real-world peaks vary widely by tax type and economy — the midpoint here is conceptual, not a 50% recommendation.'
                  : 'Past the hypothetical revenue peak — higher rates shrink the tax base and leave less funding available for care.'}
              </p>
            </div>

            {/* Lever 2: Resource Allocation (Breadth vs Depth) */}
            <div className="hs-slider-item">
              <div className="hs-slider-head">
                <label htmlFor="to-breadth" className="hs-slider-label">
                  <Scale size={14} /> Service Breadth vs. Depth
                </label>
                <span className="hs-slider-val">
                  {metrics.served} people
                  <span className="hs-slider-chip">{breadthLabelText.split(' ')[0]}</span>
                </span>
              </div>
              <input
                id="to-breadth"
                type="range"
                className="hc-range"
                min={0}
                max={100}
                step={1}
                value={breadth}
                onChange={(e) => handleBreadthChange(Number(e.target.value))}
              />
              <div className="hc-range-scale">
                <span>5 people (deepest)</span>
                <span>53 people (mix)</span>
                <span>100 people (everyone)</span>
              </div>
              <p className="to-slider-hint">{breadthLabelText}.</p>
            </div>
          </div>

          {/* Individual Support Depth Meter */}
          <div className="to-depth-card">
            <div className="to-depth-top">
              <div>
                <div className="hc-micro-label" style={{ marginBottom: 2 }}>
                  What each served person actually receives
                </div>
                <div className="to-depth-title">
                  {supportTier.label}{' '}
                  <span className="to-depth-amount">({formatCurrency(metrics.helpDollars)} / person)</span>
                </div>
              </div>
              <span className={`to-tier-badge tone-${supportTier.tone}`}>{metrics.depthPct}% depth</span>
            </div>

            <div className="to-depth-bar-track" aria-hidden="true">
              <div
                className={`to-depth-bar-fill tone-${tileDepthTone}`}
                style={{ width: `${Math.min(100, metrics.depthPct)}%` }}
              />
            </div>
            <div className="to-depth-markers">
              <span>Outreach</span>
              <span>Shelter / Case Mgmt</span>
              <span>Housing / Treatment</span>
              <span>Full Wraparound</span>
            </div>
            <p className="to-depth-desc">{supportTier.detail}</p>
          </div>
        </section>

        {/* Right: 100 People in Need Living Grid */}
        <section className="panel hs-lottery-panel">
          <div className="section-heading">
            <h2>100 People in Need</h2>
            <span className="helper">Fill height = depth of help per person</span>
          </div>
          <p className="hs-lottery-desc">
            Each square is <strong>1 person in need</strong>. Colored fill shows how deep their support is; empty
            squares receive no program slot. Watch tiles fill deeply on the left, thin out on the right, or drain when
            taxes push past the revenue peak.
          </p>

          <div
            className="to-people-grid"
            role="img"
            aria-label={`${metrics.served} of 100 people served at ${metrics.depthPct}% support depth (${formatCurrency(metrics.helpDollars)} per person); ${metrics.unserved} unserved`}
          >
            {Array.from({ length: 100 }, (_, i) => {
              const isServed = i < metrics.served && metrics.helpDollars > 0
              const fillHeight = isServed ? Math.max(10, Math.min(100, metrics.depthPct)) : 0
              return (
                <div
                  key={i}
                  className={`to-person-tile ${isServed ? `is-served tone-${tileDepthTone}` : 'is-unserved'}`}
                  title={
                    isServed
                      ? `Served: ${formatCurrency(metrics.helpDollars)} (${metrics.depthPct}% support depth)`
                      : 'Unserved: no program slot under current breadth'
                  }
                >
                  {isServed && (
                    <div
                      className={`to-person-fill tone-${tileDepthTone}`}
                      style={{ height: `${fillHeight}%` }}
                    />
                  )}
                </div>
              )
            })}
          </div>

          <div className="hs-lottery-legend">
            <div className="hs-lottery-stat">
              <span className={`to-legend-swatch tone-${tileDepthTone}`} />
              <div>
                <div className="hs-lottery-stat-num">{metrics.served} of 100 served</div>
                <div className="hs-lottery-stat-sub">
                  {formatCurrency(metrics.helpDollars)}/person · {supportTier.short}
                </div>
              </div>
            </div>
            <div className="hs-lottery-stat">
              <span className="to-legend-swatch is-unserved" />
              <div>
                <div className="hs-lottery-stat-num">{metrics.unserved} of 100 unserved</div>
                <div className="hs-lottery-stat-sub">
                  {metrics.unserved > 0 ? 'Outside current eligibility' : 'Full population reached'}
                </div>
              </div>
            </div>
          </div>

          <div className="hs-mini-facts">
            <div className="stat-pill">
              <span className="k">Effective aid budget (after overhead)</span>
              <span className="v">{formatCompactDollars(metrics.effectiveDollars)}</span>
            </div>
            <div className="stat-pill">
              <span className="k">Laffer revenue units (model scale)</span>
              <span className="v">{metrics.rev.toFixed(2)} / 25.00</span>
            </div>
          </div>
        </section>
      </div>

      {/* Interactive Recharts Graphs */}
      <div className="hs-charts-grid">
        {/* Chart 1: Laffer Curve */}
        <section className="panel hs-chart-panel">
          <div className="section-heading">
            <div>
              <h2>1. The Revenue Ceiling (Laffer Curve)</h2>
              <p className="hs-chart-sub">
                Conceptual tax level vs. public budget — midpoint (t*) marks the hypothetical revenue peak, not a
                literal 50% tax rate; shaded red zone is past-peak
              </p>
            </div>
          </div>
          <div className="hs-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={lafferData} margin={{ top: 18, right: 18, left: 6, bottom: 8 }}>
                <defs>
                  <linearGradient id="toLafferFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartColors.curve} stopOpacity={0.28} />
                    <stop offset="95%" stopColor={chartColors.curve} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                <ReferenceArea
                  x1={50}
                  x2={100}
                  fill={chartColors.dangerZone}
                  ifOverflow="extendDomain"
                />
                <XAxis
                  dataKey="tax"
                  type="number"
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  tickFormatter={(v) => {
                    if (v === 0) return 'None'
                    if (v === 25) return 'Below peak'
                    if (v === 50) return 'Peak (t*)'
                    if (v === 75) return 'Above peak'
                    return 'Prohibitive'
                  }}
                  tick={{ fill: chartColors.tick, fontSize: 11 }}
                  axisLine={{ stroke: chartColors.grid }}
                />
                <YAxis
                  domain={[0, 1050000]}
                  ticks={[0, 250000, 500000, 750000, 1000000]}
                  tickFormatter={(v) => formatCompactDollars(v)}
                  tick={{ fill: chartColors.tick, fontSize: 12 }}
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
                  labelFormatter={(v) =>
                    v === 50
                      ? 'Hypothetical peak (t*)'
                      : v < 50
                      ? `Below peak (${v}/50 of t*)`
                      : `Above peak (${v}/50 of t* — past peak)`
                  }
                  formatter={(value) => [formatCurrency(value), 'Public budget']}
                />
                <ReferenceLine
                  x={50}
                  stroke={chartColors.peakGhost}
                  strokeDasharray="4 4"
                  label={{
                    value: 'Hypothetical peak (t*)',
                    position: 'insideTopRight',
                    fill: chartColors.tick,
                    fontSize: 11,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenueDollars"
                  stroke={chartColors.curve}
                  fill="url(#toLafferFill)"
                  strokeWidth={2.5}
                  isAnimationActive={false}
                />
                {tax > PEAK_TAX && tax < 100 && (
                  <ReferenceLine
                    y={Math.round(metrics.revDollars)}
                    stroke={chartColors.dangerStroke}
                    strokeDasharray="3 3"
                    strokeOpacity={0.65}
                  />
                )}
                {tax > PEAK_TAX && tax < 100 && (
                  <ReferenceDot
                    x={metrics.mirrorTax}
                    y={Math.round(metrics.revDollars)}
                    r={5}
                    fill={chartColors.dotMirror}
                    stroke={chartColors.tooltipBg}
                    strokeWidth={2}
                  />
                )}
                <ReferenceDot
                  x={tax}
                  y={Math.round(metrics.revDollars)}
                  r={7}
                  fill={tax > PEAK_TAX ? chartColors.dangerStroke : chartColors.dotActive}
                  stroke={chartColors.tooltipBg}
                  strokeWidth={2.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="to-chart-footnote">
            {tax > PEAK_TAX && tax < 100 ? (
              <span>
                The gray dot on the left raises the exact same{' '}
                <strong>{formatCompactDollars(metrics.revDollars)}</strong> budget at a much lower tax burden below the
                peak.
              </span>
            ) : (
              <span>
                Current position: <strong>{taxZone.shortPos.toLowerCase()}</strong>, raising{' '}
                <strong>{formatCompactDollars(metrics.revDollars)}</strong> ({Math.round(metrics.pctOfPeak)}% of the
                illustrative $1.0M peak).
              </span>
            )}
          </div>
        </section>

        {/* Chart 2: Allocation Frontier (Depth vs Breadth OR Total Impact) */}
        <section className="panel hs-chart-panel">
          <div className="section-heading hs-chart-head-wrap">
            <div>
              <h2>
                2.{' '}
                {allocMetric === 'depth'
                  ? 'The Breadth vs. Depth Frontier'
                  : 'Total Impact Score (Diminishing Returns)'}
              </h2>
              <p className="hs-chart-sub">
                {allocMetric === 'depth'
                  ? 'Serving more people splits the budget thinner; dashed line shows the hypothetical peak-revenue ceiling'
                  : 'Summarizing breadth + depth with diminishing returns per extra dollar (optional utility lens)'}
              </p>
            </div>
            <div className="hs-segmented hs-segmented-sm" role="group" aria-label="Allocation chart metric">
              <button
                type="button"
                className={`hs-seg-btn ${allocMetric === 'depth' ? 'active' : ''}`}
                onClick={() => setAllocMetric('depth')}
              >
                Help / Person
              </button>
              <button
                type="button"
                className={`hs-seg-btn ${allocMetric === 'impact' ? 'active' : ''}`}
                onClick={() => setAllocMetric('impact')}
              >
                Impact Score
              </button>
            </div>
          </div>
          <div className="hs-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={allocData} margin={{ top: 18, right: 18, left: 6, bottom: 8 }}>
                <defs>
                  <linearGradient id="toAllocFill" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor={allocMetric === 'depth' ? chartColors.curve : chartColors.impactCurve}
                      stopOpacity={0.28}
                    />
                    <stop
                      offset="95%"
                      stopColor={allocMetric === 'depth' ? chartColors.curve : chartColors.impactCurve}
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                <XAxis
                  dataKey="people"
                  type="number"
                  domain={[5, 100]}
                  ticks={[5, 25, 50, 75, 100]}
                  tickFormatter={(v) => `${v}`}
                  tick={{ fill: chartColors.tick, fontSize: 12 }}
                  axisLine={{ stroke: chartColors.grid }}
                />
                <YAxis
                  domain={allocMetric === 'depth' ? [0, 205000] : [0, 20]}
                  ticks={allocMetric === 'depth' ? [0, 50000, 100000, 150000, 200000] : [0, 5, 10, 15, 20]}
                  tickFormatter={(v) =>
                    allocMetric === 'depth' ? formatCompactDollars(v) : `${v}`
                  }
                  tick={{ fill: chartColors.tick, fontSize: 12 }}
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
                  labelFormatter={(v) => `${v} of 100 people served`}
                  formatter={(value, name) =>
                    allocMetric === 'depth'
                      ? [formatCurrency(value), name]
                      : [`${Number(value).toFixed(1)} impact units`, name]
                  }
                />
                {tax !== PEAK_TAX && (
                  <Area
                    type="monotone"
                    dataKey={allocMetric === 'depth' ? 'peakHelpDollars' : 'peakImpactScore'}
                    name={
                      allocMetric === 'depth'
                        ? 'At hypothetical peak revenue'
                        : 'Impact at peak revenue'
                    }
                    stroke={chartColors.peakGhost}
                    fill="none"
                    strokeWidth={1.75}
                    strokeDasharray="5 4"
                    isAnimationActive={false}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey={allocMetric === 'depth' ? 'helpDollars' : 'impactScore'}
                  name={allocMetric === 'depth' ? 'Support per person' : 'Total impact score'}
                  stroke={allocMetric === 'depth' ? chartColors.curve : chartColors.impactCurve}
                  fill="url(#toAllocFill)"
                  strokeWidth={2.5}
                  isAnimationActive={false}
                />
                <ReferenceLine
                  x={metrics.served}
                  stroke={chartColors.dotActive}
                  strokeDasharray="3 3"
                  strokeOpacity={0.6}
                />
                <ReferenceDot
                  x={metrics.served}
                  y={
                    allocMetric === 'depth'
                      ? Math.round(metrics.helpDollars)
                      : Number(metrics.impact.toFixed(2))
                  }
                  r={7}
                  fill={chartColors.dotActive}
                  stroke={chartColors.tooltipBg}
                  strokeWidth={2.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="to-chart-footnote">
            {allocMetric === 'depth' ? (
              <span>
                Serving <strong>{metrics.served} people</strong> yields{' '}
                <strong>{formatCurrency(metrics.helpDollars)}/person</strong>. Cutting breadth in half roughly doubles
                help per person — at the cost of turning away more neighbors.
              </span>
            ) : (
              <span>
                Because each extra dollar per person has diminishing marginal utility, broad coverage scores higher on
                aggregate impact — even when individual support is modest.
              </span>
            )}
          </div>
        </section>
      </div>

      {/* Key Takeaways & Conceptual Notes */}
      <section className="panel hs-notes-panel">
        <div className="section-heading">
          <h2>Key Takeaways &amp; How to Use This Model</h2>
          <span className="helper">Conversation aid · Conceptual toy model, not an empirical forecast</span>
        </div>
        <div className="hs-prompts-grid">
          <div className="hs-prompt-card">
            <h3>1. Every Public Budget Has a Ceiling</h3>
            <p>
              The hump-shaped Laffer curve illustrates scarcity: raising taxes increases funding up to a hypothetical
              revenue-maximizing point (<code>t*</code>), after which economic contraction or capital flight shrinks
              the tax base. Placing <code>t*</code> at the midpoint is purely conceptual — real-world tipping points
              vary by tax type and economy and are not literally 50%.
            </p>
          </div>
          <div className="hs-prompt-card">
            <h3>2. The Breadth vs. Depth Dilemma</h3>
            <p>
              Under any fixed budget, serving more people mathematically lowers average help per person. Policymakers
              must explicitly choose between intensive wraparound care for a few versus lighter, broader support for
              many.
            </p>
          </div>
          <div className="hs-prompt-card">
            <h3>3. Why &ldquo;Impact&rdquo; Is a Value Judgment</h3>
            <p>
              The optional impact score applies a diminishing-returns utility curve (<code>1 − e^(−h/1.2)</code>) to
              summarize breadth and depth into one number. In real life, deciding whether deep stabilization for 15
              people outweighs light aid for 100 is a moral and civic choice, not a math formula.
            </p>
          </div>
          <div className="hs-prompt-card">
            <h3>4. Overhead Scales With Reach</h3>
            <p>
              Reaching a broad population requires slightly more coordination and outreach overhead (modeled as 2%
              narrow to 6% broad). Combined with revenue constraints, the allocation frontier shifts up or down as tax
              capacity changes.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}

export default TradeoffsModel
