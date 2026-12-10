import React, { useEffect, useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Lock, RotateCcw, SlidersHorizontal, Unlock, X } from 'lucide-react'
import {
  ASSUMPTION_PRESETS,
  COST_SLIDER_MAX,
  COST_SLIDER_MIN,
  COST_SLIDER_STEP,
  DEFAULT_ASSUMPTIONS,
  HOUSING_SELECTORS,
  PSH_ACQUIRED_OPERATING,
  PSH_LEASED_ANNUAL,
  buildCostBenchmarks,
  calcAcquiredPshMetrics,
  describeCostAssociation,
  formatBudgetShort,
  formatCompactCurrency,
  formatCurrency,
  getBudgetStatus,
} from '../data/housingCostData'

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

const SELECTOR_GROUPS = ['Program Totals', 'Permanent Housing Types', 'Shelter & Crisis Types']

const HousingCostCalculator = ({ theme = 'light' }) => {
  const isLight = theme === 'light'
  const [selectedId, setSelectedId] = useState('all-housing')
  const [assumptions, setAssumptions] = useState(DEFAULT_ASSUMPTIONS)
  const [showAssumptions, setShowAssumptions] = useState(false)
  const [isDraggingCost, setIsDraggingCost] = useState(false)

  const selectedOption = useMemo(
    () => HOUSING_SELECTORS.find((opt) => opt.id === selectedId) || HOUSING_SELECTORS[0],
    [selectedId],
  )

  const acquiredMetrics = useMemo(() => calcAcquiredPshMetrics(assumptions), [assumptions])
  const benchmarks = useMemo(() => buildCostBenchmarks(assumptions), [assumptions])

  const getOptionBaselineCost = (option, metrics) =>
    option.isDynamicAcquired ? metrics.totalAnnual : option.defaultCost

  const initialOption = HOUSING_SELECTORS[0]
  const initialCost = getOptionBaselineCost(initialOption, calcAcquiredPshMetrics(DEFAULT_ASSUMPTIONS))
  const [costPerUnit, setCostPerUnit] = useState(initialCost)
  const [annualBudget, setAnnualBudget] = useState(initialOption.currentBudget)
  const [units, setUnits] = useState(Math.round(initialOption.currentBudget / initialCost))
  // 'units' => sliding Cost per Unit recalculates Annual Budget (showing green/yellow/red immediately)
  // 'budget' => sliding Cost per Unit recalculates Number of Units
  const [pinnedMetric, setPinnedMetric] = useState('units')
  // Track whether costPerUnit is currently locked onto the dynamic PSH Acquired (all-in) figure
  const [trackingAcquiredCost, setTrackingAcquiredCost] = useState(false)

  // Close Assumptions modal on Escape
  useEffect(() => {
    if (!showAssumptions) return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setShowAssumptions(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [showAssumptions])

  const applyCostChange = (nextCost, { isAcquiredBenchmark = false } = {}) => {
    const clampedCost = clamp(Math.round(nextCost), COST_SLIDER_MIN, COST_SLIDER_MAX)
    setCostPerUnit(clampedCost)
    setTrackingAcquiredCost(isAcquiredBenchmark)
    if (pinnedMetric === 'units') {
      setAnnualBudget(units * clampedCost)
    } else {
      setUnits(Math.max(0, Math.round(annualBudget / clampedCost)))
    }
  }

  const handleSelectOption = (nextId) => {
    const nextOption = HOUSING_SELECTORS.find((opt) => opt.id === nextId)
    if (!nextOption) return
    const baselineCost = clamp(
      getOptionBaselineCost(nextOption, acquiredMetrics),
      COST_SLIDER_MIN,
      COST_SLIDER_MAX,
    )
    const baselineUnits = Math.round(nextOption.currentBudget / baselineCost)
    setSelectedId(nextId)
    setCostPerUnit(baselineCost)
    setAnnualBudget(nextOption.currentBudget)
    setUnits(baselineUnits)
    setPinnedMetric('units')
    setTrackingAcquiredCost(Boolean(nextOption.isDynamicAcquired))
  }

  const handleResetToCurrent = () => {
    handleSelectOption(selectedId)
  }

  const handleUnitsChange = (nextUnits) => {
    const cleanUnits = Math.max(0, Math.round(nextUnits))
    setUnits(cleanUnits)
    setPinnedMetric('units')
    setAnnualBudget(cleanUnits * costPerUnit)
  }

  const handleBudgetChange = (nextBudget) => {
    const cleanBudget = Math.max(0, Math.round(nextBudget))
    setAnnualBudget(cleanBudget)
    setPinnedMetric('budget')
    setUnits(costPerUnit > 0 ? Math.max(0, Math.round(cleanBudget / costPerUnit)) : 0)
  }

  const updateAssumptions = (updater) => {
    setAssumptions((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      if (trackingAcquiredCost || selectedOption.isDynamicAcquired) {
        const nextMetrics = calcAcquiredPshMetrics(next)
        const nextCost = clamp(nextMetrics.totalAnnual, COST_SLIDER_MIN, COST_SLIDER_MAX)
        setCostPerUnit(nextCost)
        if (pinnedMetric === 'units') {
          setAnnualBudget(units * nextCost)
        } else {
          setUnits(Math.max(0, Math.round(annualBudget / nextCost)))
        }
      }
      return next
    })
  }

  const baselineCost = getOptionBaselineCost(selectedOption, acquiredMetrics)
  const baselineUnits = Math.round(selectedOption.currentBudget / baselineCost)
  const unitsDiff = units - baselineUnits

  const budgetStatus = useMemo(
    () => getBudgetStatus(annualBudget, selectedOption.currentBudget),
    [annualBudget, selectedOption.currentBudget],
  )

  const costAssociation = useMemo(
    () => describeCostAssociation(costPerUnit, benchmarks),
    [costPerUnit, benchmarks],
  )

  // Dynamic slider maximums so linked outputs never get clipped by the track
  const effectiveUnitsMax = Math.max(selectedOption.unitsMax, Math.ceil((units * 1.2) / 100) * 100)
  const effectiveBudgetMax = Math.max(
    selectedOption.budgetMax,
    Math.ceil((annualBudget * 1.2) / 1_000_000) * 1_000_000,
  )

  const costThumbPct = clamp(
    ((costPerUnit - COST_SLIDER_MIN) / (COST_SLIDER_MAX - COST_SLIDER_MIN)) * 100,
    0,
    100,
  )
  // Keep floating popup inside track edges while arrow tracks actual thumb
  const popupLeftPct = clamp(costThumbPct, 14, 86)

  const currentBudgetMarkerPct = clamp(
    (selectedOption.currentBudget / effectiveBudgetMax) * 100,
    0,
    100,
  )

  const chartData = useMemo(
    () =>
      benchmarks.map((b) => ({
        id: b.id,
        name: b.shortName,
        annualCost: b.annualCost,
        category: b.category,
        isDynamic: b.isDynamic,
        source: b.source,
      })),
    [benchmarks],
  )

  return (
    <div className="page-shell hc-shell">
      {/* Header panel */}
      <section className="panel">
        <div className="kicker">Interactive calculator · San Francisco HSH data</div>
        <h1 className="page-title">Housing Cost Calculator</h1>
        <p className="page-subtitle">
          Explore how annual per-unit cost, unit volume, and San Francisco&apos;s Homelessness and Supportive Housing
          (HSH) budget interact across permanent housing and shelter interventions. Slide <strong>Cost per unit</strong>{' '}
          to compare real SF intervention benchmarks, open <strong>Assumptions</strong> to adjust debt financing and
          building life for acquired PSH, or slide <strong>Number of units</strong> and <strong>Annual budget</strong>{' '}
          directly to see the live budget impact.
        </p>
      </section>

      {/* Selector panel */}
      <section className="panel">
        <div className="hc-selector-header">
          <div>
            <h2 className="hc-section-title">1. Select Housing Scope or Type</h2>
            <p className="helper" style={{ margin: '4px 0 0' }}>
              Sets the current SF HSH budget benchmark used for green / yellow / red status.
            </p>
          </div>
          <button type="button" className="hc-ghost-btn" onClick={handleResetToCurrent}>
            <RotateCcw size={14} />
            Reset to current SF budget
          </button>
        </div>

        <div className="hc-selector-bar">
          <div className="hc-select-wrap">
            <label htmlFor="housing-type-select" className="hc-micro-label">
              Housing or housing type
            </label>
            <select
              id="housing-type-select"
              className="hc-select"
              value={selectedId}
              onChange={(e) => handleSelectOption(e.target.value)}
            >
              {SELECTOR_GROUPS.map((groupName) => (
                <optgroup key={groupName} label={groupName}>
                  {HOUSING_SELECTORS.filter((o) => o.group === groupName).map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label} — Current budget: {opt.budgetLabel}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="hc-baseline-pill">
            <div className="hc-micro-label">Current SF HSH budget benchmark</div>
            <div className="hc-baseline-value">
              {formatBudgetShort(selectedOption.currentBudget)}
              <span className="hc-baseline-sub">
                ≈ {baselineUnits.toLocaleString()} units @ {formatCurrency(baselineCost)}/yr
              </span>
            </div>
            <div className="hc-baseline-note">{selectedOption.budgetNote}</div>
          </div>
        </div>

        {/* Quick-select pills grouped for 1-click exploration */}
        <div className="hc-quick-groups">
          {SELECTOR_GROUPS.map((groupName) => (
            <div key={groupName} className="hc-quick-group">
              <span className="hc-quick-group-label">{groupName}:</span>
              <div className="hc-quick-pills">
                {HOUSING_SELECTORS.filter((o) => o.group === groupName).map((opt) => {
                  const active = opt.id === selectedId
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`hc-pill ${active ? 'active' : ''}`}
                      onClick={() => handleSelectOption(opt.id)}
                    >
                      <span>{opt.shortLabel}</span>
                      <span className="hc-pill-budget">{opt.budgetLabel}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Main Input: Cost per Unit + Assumptions button */}
      <section className="panel">
        <div className="hc-cost-header">
          <div>
            <div className="hc-input-badge">Main Input</div>
            <h2 className="hc-section-title" style={{ marginTop: 6 }}>
              2. Annual Cost per Unit
            </h2>
          </div>

          <div className="hc-cost-header-right">
            <div className="hc-cost-readout">
              <span className="hc-cost-big">{formatCurrency(costPerUnit)}</span>
              <span className="hc-cost-unit">/ yr ({formatCurrency(costPerUnit / 12)}/mo)</span>
            </div>
            <button
              type="button"
              className="hc-assumptions-btn"
              onClick={() => setShowAssumptions(true)}
            >
              <SlidersHorizontal size={15} />
              <span>Assumptions</span>
              <span className="hc-assumptions-chip">
                {assumptions.costOfCapital.toFixed(1)}% · {assumptions.usefulLife} yr
              </span>
            </button>
          </div>
        </div>

        {/* Floating pop-up + slider track */}
        <div className="hc-cost-slider-stage">
          <div
            className={`hc-cost-popup ${isDraggingCost ? 'is-active' : ''} mode-${costAssociation.mode}`}
            style={{ left: `${popupLeftPct}%` }}
            role="status"
            aria-live="polite"
          >
            <div className="hc-popup-top">
              <span className="hc-popup-tag">
                {costAssociation.mode === 'match' ? 'Matches SF type' : 'SF Cost Reference'}
              </span>
              <span className="hc-popup-price">{formatCurrency(costPerUnit)}/yr</span>
            </div>
            <div className="hc-popup-headline">{costAssociation.headline}</div>
            <div className="hc-popup-detail">{costAssociation.detail}</div>
          </div>

          {/* Caret tracking exact thumb position */}
          <div className="hc-popup-caret-track" aria-hidden="true">
            <div className="hc-popup-caret" style={{ left: `${costThumbPct}%` }} />
          </div>

          <div className="hc-slider-wrap">
            <input
              aria-label="Annual cost per unit"
              type="range"
              min={COST_SLIDER_MIN}
              max={COST_SLIDER_MAX}
              step={COST_SLIDER_STEP}
              value={costPerUnit}
              onChange={(e) => applyCostChange(Number(e.target.value))}
              onMouseDown={() => setIsDraggingCost(true)}
              onMouseUp={() => setIsDraggingCost(false)}
              onTouchStart={() => setIsDraggingCost(true)}
              onTouchEnd={() => setIsDraggingCost(false)}
              onBlur={() => setIsDraggingCost(false)}
              className="hc-range hc-range-primary"
            />
            {/* Benchmark dots along slider track */}
            <div className="hc-tick-track" aria-hidden="true">
              {benchmarks.map((b) => {
                const leftPct = clamp(
                  ((b.annualCost - COST_SLIDER_MIN) / (COST_SLIDER_MAX - COST_SLIDER_MIN)) * 100,
                  0,
                  100,
                )
                const isNear = Math.abs(b.annualCost - costPerUnit) <= 2500
                return (
                  <span
                    key={b.id}
                    className={`hc-tick-dot ${b.isDynamic ? 'is-dynamic' : ''} ${isNear ? 'is-near' : ''}`}
                    style={{ left: `${leftPct}%` }}
                    title={`${b.shortName}: ${formatCurrency(b.annualCost)}/yr`}
                  />
                )
              })}
            </div>
            <div className="hc-range-scale">
              <span>$15k</span>
              <span>$40k</span>
              <span>$65k</span>
              <span>$95k</span>
              <span>$125k</span>
              <span>$150k</span>
            </div>
          </div>
        </div>

        {/* Clickable SF Benchmark Chips */}
        <div className="hc-benchmark-strip">
          <div className="hc-micro-label" style={{ marginBottom: 8 }}>
            Click any SF housing / shelter benchmark to snap the Cost per Unit slider:
          </div>
          <div className="hc-benchmark-chips">
            {benchmarks.map((b) => {
              const isSelectedBenchmark = Math.abs(b.annualCost - costPerUnit) <= 500
              return (
                <button
                  key={b.id}
                  type="button"
                  className={`hc-bench-chip ${b.isDynamic ? 'is-dynamic' : ''} ${
                    isSelectedBenchmark ? 'is-selected' : ''
                  }`}
                  onClick={() =>
                    applyCostChange(b.annualCost, { isAcquiredBenchmark: b.isDynamic })
                  }
                  title={b.source}
                >
                  <span className="hc-bench-name">
                    {b.isDynamic && <span className="hc-dynamic-dot" />}
                    {b.shortName}
                  </span>
                  <span className="hc-bench-cost">{formatCompactCurrency(b.annualCost)}</span>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {/* Main Outputs (also interactive inputs): Number of Units & Annual Budget */}
      <section className="hc-outputs-grid">
        {/* Card A: Number of Units */}
        <div className={`panel hc-output-card ${pinnedMetric === 'units' ? 'is-pinned' : ''}`}>
          <div className="hc-output-top">
            <div>
              <div className="hc-output-eyebrow">Output / Adjustable Input</div>
              <h2 className="hc-output-title">Number of Units</h2>
            </div>
            <button
              type="button"
              className={`hc-pin-btn ${pinnedMetric === 'units' ? 'active' : ''}`}
              onClick={() => setPinnedMetric(pinnedMetric === 'units' ? 'budget' : 'units')}
              title={
                pinnedMetric === 'units'
                  ? 'Units are held constant when you slide Cost per Unit (click to switch lock to Budget)'
                  : 'Click to hold Units constant when sliding Cost per Unit'
              }
            >
              {pinnedMetric === 'units' ? <Lock size={13} /> : <Unlock size={13} />}
              <span>{pinnedMetric === 'units' ? 'Pinned on cost slide' : 'Auto-adjusts on cost slide'}</span>
            </button>
          </div>

          <div className="hc-big-metric">{units.toLocaleString()}</div>
          <div className="hc-metric-sub">
            {unitsDiff === 0
              ? `At current implied baseline (${baselineUnits.toLocaleString()} units)`
              : `${unitsDiff > 0 ? '+' : '−'}${Math.abs(unitsDiff).toLocaleString()} units vs. baseline (${baselineUnits.toLocaleString()})`}
          </div>

          <div className="hc-output-slider-block">
            <input
              aria-label="Number of units"
              type="range"
              min={0}
              max={effectiveUnitsMax}
              step={selectedOption.unitsStep}
              value={units}
              onChange={(e) => handleUnitsChange(Number(e.target.value))}
              className="hc-range"
            />
            <div className="hc-range-scale">
              <span>0 units</span>
              <span>{Math.round(effectiveUnitsMax / 2).toLocaleString()}</span>
              <span>{effectiveUnitsMax.toLocaleString()} units</span>
            </div>
          </div>

          <p className="hc-card-hint">
            Dragging <strong>Number of units</strong> updates <strong>Annual budget</strong> automatically. Dragging{' '}
            <strong>Annual budget</strong> (or sliding cost while Budget is pinned) updates units on its own.
          </p>
        </div>

        {/* Card B: Annual Budget (Green / Yellow / Bright Red) */}
        <div
          className={`panel hc-output-card hc-budget-card status-${budgetStatus.state} ${
            pinnedMetric === 'budget' ? 'is-pinned' : ''
          }`}
        >
          <div className="hc-output-top">
            <div>
              <div className="hc-output-eyebrow">Output / Adjustable Input</div>
              <h2 className="hc-output-title">Annual Budget</h2>
            </div>
            <button
              type="button"
              className={`hc-pin-btn ${pinnedMetric === 'budget' ? 'active' : ''}`}
              onClick={() => setPinnedMetric(pinnedMetric === 'budget' ? 'units' : 'budget')}
              title={
                pinnedMetric === 'budget'
                  ? 'Budget is held constant when you slide Cost per Unit (click to switch lock to Units)'
                  : 'Click to hold Budget constant when sliding Cost per Unit'
              }
            >
              {pinnedMetric === 'budget' ? <Lock size={13} /> : <Unlock size={13} />}
              <span>{pinnedMetric === 'budget' ? 'Pinned on cost slide' : 'Auto-adjusts on cost slide'}</span>
            </button>
          </div>

          <div className={`hc-big-metric hc-budget-value status-${budgetStatus.state}`}>
            {formatBudgetShort(annualBudget)}
          </div>
          <div className="hc-budget-exact">
            {formatCurrency(annualBudget)} / yr · Current SF baseline:{' '}
            <strong>{formatBudgetShort(selectedOption.currentBudget)}</strong>
          </div>

          <div className={`hc-status-badge status-${budgetStatus.state}`}>
            <span className="hc-status-dot" />
            <span>{budgetStatus.label}</span>
          </div>

          <div className="hc-output-slider-block">
            <div className="hc-budget-slider-wrap">
              <input
                aria-label="Annual budget"
                type="range"
                min={0}
                max={effectiveBudgetMax}
                step={selectedOption.budgetStep}
                value={annualBudget}
                onChange={(e) => handleBudgetChange(Number(e.target.value))}
                className={`hc-range hc-range-budget status-${budgetStatus.state}`}
              />
              {/* Marker showing exact current SF budget threshold */}
              <div
                className="hc-budget-marker"
                style={{ left: `${currentBudgetMarkerPct}%` }}
                title={`Current SF budget: ${formatBudgetShort(selectedOption.currentBudget)}`}
              >
                <span className="hc-budget-marker-label">
                  Current ({formatBudgetShort(selectedOption.currentBudget)})
                </span>
              </div>
            </div>
            <div className="hc-range-scale" style={{ marginTop: 22 }}>
              <span>$0</span>
              <span>{formatBudgetShort(effectiveBudgetMax / 2)}</span>
              <span>{formatBudgetShort(effectiveBudgetMax)}</span>
            </div>
          </div>

          <div className="hc-legend-row">
            <span className="hc-legend-item">
              <span className="hc-dot green" /> Under budget (&gt;1% below)
            </span>
            <span className="hc-legend-item">
              <span className="hc-dot yellow" /> Within 1%
            </span>
            <span className="hc-legend-item">
              <span className="hc-dot red" /> Over budget (&gt;1% above)
            </span>
          </div>
        </div>
      </section>

      {/* Visual Comparison & Lease-vs-Acquisition Economics */}
      <section className="panel">
        <div className="section-heading" style={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div style={{ flex: '1 1 320px' }}>
            <h2>SF Housing &amp; Shelter Annual Cost per Unit</h2>
            <p className="helper" style={{ margin: '4px 0 0' }}>
              Dashed line marks your current slider ({formatCurrency(costPerUnit)}/yr). Click any bar to apply its
              cost. Acquired PSH (all-in) updates live from your Assumptions.
            </p>
          </div>
          <button
            type="button"
            className="hc-ghost-btn"
            onClick={() => setShowAssumptions(true)}
          >
            <SlidersHorizontal size={14} />
            Edit Capital Assumptions
          </button>
        </div>

        {/* Lease vs Acquisition quick summary strip */}
        <div className="hc-lva-strip">
          <div className="stat-pill">
            <div className="k">PSH – Acquired (All-In)</div>
            <div className="v hc-text-dynamic" style={{ fontWeight: 700 }}>
              {formatCurrency(acquiredMetrics.totalAnnual)} / yr
            </div>
            <div className="hc-pill-footnote">
              {formatCurrency(PSH_ACQUIRED_OPERATING)} ops + {formatCurrency(acquiredMetrics.annualCapital)} capital (
              {assumptions.costOfCapital.toFixed(1)}%, {assumptions.usefulLife} yr)
            </div>
          </div>
          <div className="stat-pill">
            <div className="k">PSH – Leased</div>
            <div className="v" style={{ fontWeight: 700 }}>
              {formatCurrency(PSH_LEASED_ANNUAL)} / yr
            </div>
            <div className="hc-pill-footnote">HSH FY24 master-lease planning estimate</div>
          </div>
          <div className="stat-pill">
            <div className="k">Lease vs. Acquisition Spread</div>
            <div
              className={`v ${acquiredMetrics.leaseSavingsPerYear > 0 ? 'hc-text-warn' : 'hc-text-good'}`}
              style={{ fontWeight: 700 }}
            >
              {acquiredMetrics.leaseSavingsPerYear > 0
                ? `Leasing saves ${formatCurrency(acquiredMetrics.leaseSavingsPerYear)}/yr`
                : `Acquiring saves ${formatCurrency(Math.abs(acquiredMetrics.leaseSavingsPerYear))}/yr`}
            </div>
            <div className="hc-pill-footnote">
              Break-even acq. price: {formatCurrency(acquiredMetrics.breakEvenPrice)} · Break-even rate:{' '}
              {acquiredMetrics.breakEvenRate !== null ? `${acquiredMetrics.breakEvenRate.toFixed(2)}%` : 'N/A'}
            </div>
          </div>
        </div>

        <div className="hc-chart-box">
          <ResponsiveContainer width="100%" height={360}>
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 26, right: 32, left: 12, bottom: 12 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={isLight ? '#d8dee5' : '#1f2431'}
                horizontal={false}
              />
              <XAxis
                type="number"
                domain={[0, 150000]}
                tick={{ fill: isLight ? '#475569' : '#cbd5e1', fontSize: 12 }}
                tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={195}
                tick={{ fill: isLight ? '#15202b' : '#e9eef7', fontSize: 12 }}
              />
              <Tooltip
                cursor={{ fill: isLight ? 'rgba(11, 92, 122, 0.08)' : 'rgba(139, 179, 255, 0.08)' }}
                contentStyle={{
                  background: isLight ? '#ffffff' : '#0f1118',
                  border: isLight ? '1px solid #cbd5e1' : '1px solid #2a3142',
                  borderRadius: 10,
                  color: isLight ? '#15202b' : '#e9eef7',
                }}
                formatter={(value, _name, props) => [
                  `${formatCurrency(value)} / yr (${formatCurrency(value / 12)}/mo)`,
                  props?.payload?.source || 'Annual cost',
                ]}
              />
              <ReferenceLine
                x={costPerUnit}
                stroke={isLight ? '#ea580c' : '#f97316'}
                strokeWidth={2}
                strokeDasharray="5 4"
                label={{
                  value: `Selected: ${formatCompactCurrency(costPerUnit)}`,
                  position: 'top',
                  fill: isLight ? '#c2410c' : '#fb923c',
                  fontSize: 12,
                }}
              />
              <Bar
                dataKey="annualCost"
                radius={[0, 6, 6, 0]}
                isAnimationActive={false}
                onClick={(barData) => {
                  if (barData?.annualCost) {
                    applyCostChange(barData.annualCost, { isAcquiredBenchmark: barData.isDynamic })
                  }
                }}
                style={{ cursor: 'pointer' }}
              >
                {chartData.map((entry) => {
                  let fill =
                    entry.category === 'housing'
                      ? isLight
                        ? '#2563eb'
                        : '#3b82f6'
                      : isLight
                      ? '#94a3b8'
                      : '#64748b'
                  if (entry.isDynamic) fill = isLight ? '#0284c7' : '#38bdf8'
                  if (Math.abs(entry.annualCost - costPerUnit) <= 1000) fill = isLight ? '#ea580c' : '#f97316'
                  return <Cell key={entry.id} fill={fill} />
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Sources & Method Notes */}
      <section className="panel hc-notes-panel">
        <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>Sources &amp; Modeling Notes</h3>
        <ul className="helper-list" style={{ fontSize: 13 }}>
          <li>
            <strong>Per-unit operating costs:</strong> SF HSH <em>A Place for All Report</em> (FY24 planning estimates
            at full capacity), SF Controller <em>Assessment of the SF Shelter System</em> (March 2025; FY23
            expenditure-based estimates), and SF BLA Bayview Vehicle Triage Center analysis (Sept 2023; Bayview closed
            March 2025).
          </li>
          <li>
            <strong>HSH budget baselines:</strong> FY25–26 All Funds breakdown (Jan 15, 2026 HOC budget overview) and
            FY26–27 Prop C proposal (Feb 26, 2026 OCOH). Adopted FY26–27 HSH total budget is $832.7M ($808.5M programs,
            $24.2M admin). Categories marked with <code>*</code> use the closest verified parent or funding-source line
            where an itemized all-funds split is unavailable.
          </li>
          <li>
            <strong>Default capital assumptions (5.6% cost of capital, 30-year useful life, $400k acquisition):</strong>{' '}
            Based on the Dec 2026 SF Municipal Finance Briefing. Because nonprofit-operated PSH triggers IRS Section
            141 Private Business Use rules, SF finances PSH acquisitions primarily with Taxable GO Social Bonds
            (~5.25%–6.00%+, midpoint 5.6%). Under GASB 34 and CA municipal bond maturity law, acquired older SF
            buildings (SROs/hotels) carry a 25–30 year post-rehab useful life (with major mid-life recapitalization at
            Years 15–20).
          </li>
        </ul>
      </section>

      {/* Assumptions Modal */}
      {showAssumptions && (
        <div
          className="hc-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAssumptions(false)
          }}
        >
          <div className="hc-modal" role="dialog" aria-modal="true" aria-labelledby="assumptions-modal-title">
            <div className="hc-modal-header">
              <div>
                <div className="hc-input-badge">Capital Financing &amp; Lifecycle</div>
                <h2 id="assumptions-modal-title" style={{ margin: '6px 0 0', fontSize: 22 }}>
                  PSH Acquisition Assumptions
                </h2>
              </div>
              <button
                type="button"
                className="hc-icon-close"
                aria-label="Close assumptions"
                onClick={() => setShowAssumptions(false)}
              >
                <X size={18} />
              </button>
            </div>

            <p className="helper" style={{ margin: '0 0 16px' }}>
              Adjust how upfront real estate acquisition is amortized into an annual per-unit cost for{' '}
              <strong>PSH – Acquired (All-In)</strong>:{' '}
              <code>Operating ($20,500) + Acquisition Cost × CRF(r, n)</code>.
            </p>

            {/* Quick financing presets */}
            <div className="hc-presets-grid">
              {ASSUMPTION_PRESETS.map((preset) => {
                const isActive =
                  Math.abs(assumptions.costOfCapital - preset.costOfCapital) < 0.01 &&
                  assumptions.usefulLife === preset.usefulLife &&
                  assumptions.acquisitionCost === preset.acquisitionCost
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`hc-preset-btn ${isActive ? 'active' : ''}`}
                    onClick={() =>
                      updateAssumptions({
                        costOfCapital: preset.costOfCapital,
                        usefulLife: preset.usefulLife,
                        acquisitionCost: preset.acquisitionCost,
                      })
                    }
                  >
                    <div className="hc-preset-label">{preset.label}</div>
                    <div className="hc-preset-meta">
                      {preset.costOfCapital.toFixed(1)}% · {preset.usefulLife} yrs
                    </div>
                    <div className="hc-preset-note">{preset.note}</div>
                  </button>
                )
              })}
            </div>

            {/* Sliders */}
            <div className="hc-modal-controls">
              <div className="hc-modal-field">
                <div className="hc-modal-field-row">
                  <label htmlFor="assump-rate">Cost of Capital (Annual Interest / Discount Rate)</label>
                  <span className="hc-modal-val">{assumptions.costOfCapital.toFixed(1)}%</span>
                </div>
                <input
                  id="assump-rate"
                  type="range"
                  min={0}
                  max={10}
                  step={0.1}
                  value={assumptions.costOfCapital}
                  onChange={(e) =>
                    updateAssumptions((prev) => ({ ...prev, costOfCapital: Number(e.target.value) }))
                  }
                  className="hc-range"
                />
                <div className="hc-range-scale">
                  <span>0%</span>
                  <span>Tax-exempt ~4.8%</span>
                  <span>Taxable GO ~5.6%</span>
                  <span>10%</span>
                </div>
              </div>

              <div className="hc-modal-field">
                <div className="hc-modal-field-row">
                  <label htmlFor="assump-life">Useful Life (Debt Amortization Period)</label>
                  <span className="hc-modal-val">{assumptions.usefulLife} years</span>
                </div>
                <input
                  id="assump-life"
                  type="range"
                  min={10}
                  max={60}
                  step={1}
                  value={assumptions.usefulLife}
                  onChange={(e) =>
                    updateAssumptions((prev) => ({ ...prev, usefulLife: Number(e.target.value) }))
                  }
                  className="hc-range"
                />
                <div className="hc-range-scale">
                  <span>10 yr</span>
                  <span>Acquired rehab: 25–30 yr</span>
                  <span>New build: 30–40 yr</span>
                  <span>60 yr</span>
                </div>
              </div>

              <div className="hc-modal-field">
                <div className="hc-modal-field-row">
                  <label htmlFor="assump-acq">Upfront Acquisition + Rehab Cost per Unit</label>
                  <span className="hc-modal-val">{formatCurrency(assumptions.acquisitionCost)}</span>
                </div>
                <input
                  id="assump-acq"
                  type="range"
                  min={150000}
                  max={800000}
                  step={10000}
                  value={assumptions.acquisitionCost}
                  onChange={(e) =>
                    updateAssumptions((prev) => ({ ...prev, acquisitionCost: Number(e.target.value) }))
                  }
                  className="hc-range"
                />
                <div className="hc-range-scale">
                  <span>$150k</span>
                  <span>$400k (SF baseline)</span>
                  <span>$600k</span>
                  <span>$800k</span>
                </div>
              </div>
            </div>

            {/* Live output box inside modal */}
            <div className="hc-modal-summary">
              <div className="hc-modal-summary-row">
                <span>PSH – Acquired Operating Cost</span>
                <strong>{formatCurrency(acquiredMetrics.operating)} / yr</strong>
              </div>
              <div className="hc-modal-summary-row">
                <span>
                  Annualized Capital Cost (CRF {(acquiredMetrics.crf * 100).toFixed(2)}%)
                </span>
                <strong>+ {formatCurrency(acquiredMetrics.annualCapital)} / yr</strong>
              </div>
              <div className="hc-modal-summary-row total">
                <span>Total All-In Acquired PSH Cost</span>
                <strong className="hc-text-dynamic">
                  {formatCurrency(acquiredMetrics.totalAnnual)} / yr
                </strong>
              </div>
              <div className="hc-modal-summary-foot">
                Compared to PSH – Leased ($40,200/yr):{' '}
                <strong>
                  {acquiredMetrics.leaseSavingsPerYear > 0
                    ? `Leasing is ${formatCurrency(acquiredMetrics.leaseSavingsPerYear)}/yr cheaper`
                    : `Acquiring is ${formatCurrency(Math.abs(acquiredMetrics.leaseSavingsPerYear))}/yr cheaper`}
                </strong>{' '}
                · Break-even acquisition price: <strong>{formatCurrency(acquiredMetrics.breakEvenPrice)}</strong> ·
                Break-even rate:{' '}
                <strong>
                  {acquiredMetrics.breakEvenRate !== null ? `${acquiredMetrics.breakEvenRate.toFixed(2)}%` : 'N/A'}
                </strong>
              </div>
            </div>

            <div className="hc-modal-rationale">
              <strong>Why 5.6% &amp; 30 years are the defaults:</strong> Nonprofit-operated PSH almost always requires{' '}
              <em>taxable</em> GO Social Bonds (~5.25%–6.00%+ post-Dec 2026 Fed hike; midpoint 5.6%) due to IRS
              Section 141 Private Business Use rules. Under GASB 34 and CA bond law, acquired older SF buildings
              (early-1900s SROs/hotels) are amortized over <strong>25–30 years</strong> post-rehab (vs. 35–40 years for
              brand-new concrete construction), with major systems requiring recapitalization at Years 15–20.
            </div>

            <div className="hc-modal-actions">
              <button
                type="button"
                className="hc-ghost-btn"
                onClick={() => updateAssumptions(DEFAULT_ASSUMPTIONS)}
              >
                <RotateCcw size={14} />
                Reset Defaults
              </button>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="hc-secondary-btn"
                  onClick={() => {
                    applyCostChange(acquiredMetrics.totalAnnual, { isAcquiredBenchmark: true })
                    setShowAssumptions(false)
                  }}
                >
                  Apply {formatCurrency(acquiredMetrics.totalAnnual)}/yr to Calculator
                </button>
                <button
                  type="button"
                  className="hc-primary-btn"
                  onClick={() => setShowAssumptions(false)}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default HousingCostCalculator
