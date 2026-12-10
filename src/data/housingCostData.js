// San Francisco Housing & Shelter Cost Data and Municipal Finance Helpers
// Sources:
// [1] SF HSH, "A Place for All Report" (revised March 24, 2023), FY24 planning estimates
// [2] SF Controller, "Assessment of the San Francisco Shelter System" (March 10, 2025), FY23 expenditure estimates
// [3] SF Budget and Legislative Analyst, Bayview Vehicle Triage Center sublease analysis (Sept 2023)
// [4] HSH FY25-26 All Funds budget (Jan 15, 2026 HOC overview) & FY26-27 Prop C proposal (Feb 26, 2026 OCOH)
// [5] SF Municipal Finance Briefing (December 2026) — SF Cost of Capital & PSH Acquisition Lifecycle

export const PSH_ACQUIRED_OPERATING = 20500
export const PSH_LEASED_ANNUAL = 40200

export const COST_SLIDER_MIN = 15000
export const COST_SLIDER_MAX = 150000
export const COST_SLIDER_STEP = 500

// Most defensible defaults based on SF Municipal Finance Briefing (Dec 2026) & SF Cost Analysis:
// - 5.6%: Midpoint of SF Taxable GO Social Bonds (5.25%–6.00%+) required for nonprofit-operated PSH under IRS Sec. 141
// - 30 yrs: GASB 34 post-rehab remaining useful life for acquired older SF buildings (25–30 yrs) & CA bond maturity standard
// - $400,000: Illustrative all-in upfront acquisition + rehab cost per unit from SF HSH Cost Analysis
export const DEFAULT_ASSUMPTIONS = {
  costOfCapital: 5.6,
  usefulLife: 30,
  acquisitionCost: 400000,
}

export const ASSUMPTION_PRESETS = [
  {
    id: 'taxable-go',
    label: 'Taxable GO Social Bond',
    note: 'Default · Nonprofit PSH (5.25%–6.00%+)',
    costOfCapital: 5.6,
    usefulLife: 30,
    acquisitionCost: 400000,
  },
  {
    id: 'taxable-cop',
    label: 'Taxable COPs (Rapid Acq.)',
    note: 'No ballot measure (5.60%–6.35%+)',
    costOfCapital: 6.0,
    usefulLife: 30,
    acquisitionCost: 400000,
  },
  {
    id: 'tax-exempt-go',
    label: 'Tax-Exempt GO (City-Run)',
    note: '100% City-operated (3.85%–5.00%)',
    costOfCapital: 4.8,
    usefulLife: 30,
    acquisitionCost: 400000,
  },
  {
    id: 'new-construction',
    label: 'New Construction (40 yr)',
    note: 'GASB 34 new concrete/masonry life',
    costOfCapital: 5.6,
    usefulLife: 40,
    acquisitionCost: 400000,
  },
]

export function capitalRecoveryFactor(ratePct, years) {
  const n = Math.max(1, Number(years) || 30)
  const r = (Number(ratePct) || 0) / 100
  if (r <= 0) return 1 / n
  return r / (1 - Math.pow(1 + r, -n))
}

export function calcAcquiredPshMetrics({ costOfCapital, usefulLife, acquisitionCost }) {
  const crf = capitalRecoveryFactor(costOfCapital, usefulLife)
  const annualCapital = acquisitionCost * crf
  const totalAnnual = Math.round(PSH_ACQUIRED_OPERATING + annualCapital)
  const operatingAdvantage = PSH_LEASED_ANNUAL - PSH_ACQUIRED_OPERATING
  const leaseSavingsPerYear = totalAnnual - PSH_LEASED_ANNUAL
  const breakEvenPrice = Math.round(operatingAdvantage / crf)
  const breakEvenRate = calcBreakEvenRate({ usefulLife, acquisitionCost })

  return {
    crf,
    operating: PSH_ACQUIRED_OPERATING,
    annualCapital: Math.round(annualCapital),
    totalAnnual,
    leaseSavingsPerYear,
    breakEvenPrice,
    breakEvenRate,
  }
}

export function calcBreakEvenRate({ usefulLife, acquisitionCost }) {
  const operatingAdvantage = PSH_LEASED_ANNUAL - PSH_ACQUIRED_OPERATING
  if (acquisitionCost <= 0) return null
  const minAnnualCapital = acquisitionCost / Math.max(1, usefulLife)
  if (minAnnualCapital >= operatingAdvantage) {
    return 0
  }
  let lo = 0
  let hi = 30
  for (let i = 0; i < 40; i += 1) {
    const mid = (lo + hi) / 2
    const cap = acquisitionCost * capitalRecoveryFactor(mid, usefulLife)
    if (cap < operatingAdvantage) {
      lo = mid
    } else {
      hi = mid
    }
  }
  return Math.round(((lo + hi) / 2) * 100) / 100
}

// Reference housing & shelter types used for the Cost per Unit floating pop-up & comparison chart
export function buildCostBenchmarks(assumptions) {
  const acquiredMetrics = calcAcquiredPshMetrics(assumptions)
  const items = [
    {
      id: 'psh-acquired-ops',
      shortName: 'PSH – Acquired (ops only)',
      name: 'PSH – Acquired (operating only)',
      annualCost: PSH_ACQUIRED_OPERATING,
      category: 'housing',
      source: 'HSH FY24 (excl. capital)',
      isDynamic: false,
    },
    {
      id: 'shelter-congregate',
      shortName: 'Shelter – Congregate',
      name: 'Shelter – Congregate',
      annualCost: 38854,
      category: 'shelter',
      source: 'Controller FY23',
      isDynamic: false,
    },
    {
      id: 'psh-leased',
      shortName: 'PSH – Leased',
      name: 'PSH – Leased',
      annualCost: PSH_LEASED_ANNUAL,
      category: 'housing',
      source: 'HSH FY24',
      isDynamic: false,
    },
    {
      id: 'scattered-site',
      shortName: 'Scattered-site housing',
      name: 'Scattered-site permanent housing',
      annualCost: 42800,
      category: 'housing',
      source: 'HSH FY24',
      isDynamic: false,
    },
    {
      id: 'psh-acquired-allin',
      shortName: 'PSH – Acquired (all-in)',
      name: 'PSH – Acquired (w/ amortized capital)',
      annualCost: acquiredMetrics.totalAnnual,
      category: 'housing',
      source: `Ops + $${Math.round(assumptions.acquisitionCost / 1000)}k @ ${assumptions.costOfCapital.toFixed(1)}% / ${assumptions.usefulLife}yr`,
      isDynamic: true,
    },
    {
      id: 'navigation-center',
      shortName: 'Navigation center',
      name: 'Navigation center',
      annualCost: 48466,
      category: 'shelter',
      source: 'Controller FY23',
      isDynamic: false,
    },
    {
      id: 'shelter-non-congregate',
      shortName: 'Shelter – Non-congregate',
      name: 'Shelter – Non-congregate',
      annualCost: 58368,
      category: 'shelter',
      source: 'Controller FY23',
      isDynamic: false,
    },
    {
      id: 'cabin-tiny-home',
      shortName: 'Cabin / tiny home',
      name: 'Cabin / tiny home',
      annualCost: 67700,
      category: 'shelter',
      source: 'HSH FY24',
      isDynamic: false,
    },
    {
      id: 'tent-safe-sleep',
      shortName: 'Tent / Safe Sleep',
      name: 'Tent / Safe Sleep',
      annualCost: 90200,
      category: 'shelter',
      source: 'HSH FY24',
      isDynamic: false,
    },
    {
      id: 'rv-safe-parking',
      shortName: 'RV / Bayview safe parking',
      name: 'RV / Bayview safe parking',
      annualCost: 140000,
      category: 'shelter',
      source: 'BLA 2023 (35-space cap.)',
      isDynamic: false,
    },
  ]

  return items.sort((a, b) => a.annualCost - b.annualCost)
}

// Selector options: broad program totals + specific housing & shelter types
export const HOUSING_SELECTORS = [
  {
    id: 'all-housing',
    group: 'Program Totals',
    label: 'All Housing Programs',
    shortLabel: 'All Housing',
    currentBudget: 421600000,
    budgetLabel: '$421.6M',
    budgetNote: 'HSH FY25–26 all funds · Includes PSH, subsidies, rapid rehousing & other housing',
    defaultCost: 40200,
    defaultCostNote: 'Initialized at PSH – Leased ($40,200/yr)',
    budgetMax: 1000000000,
    budgetStep: 1000000,
    unitsMax: 30000,
    unitsStep: 50,
    isDynamicAcquired: false,
  },
  {
    id: 'site-based-psh',
    group: 'Program Totals',
    label: 'Site-Based PSH (Acquired + Leased)',
    shortLabel: 'Site-Based PSH',
    currentBudget: 255100000,
    budgetLabel: '$255.1M',
    budgetNote: 'HSH FY25–26 all funds · PSH operations (ownership split unavailable)',
    defaultCost: 40200,
    defaultCostNote: 'Initialized at PSH – Leased ($40,200/yr)',
    budgetMax: 650000000,
    budgetStep: 1000000,
    unitsMax: 20000,
    unitsStep: 25,
    isDynamicAcquired: false,
  },
  {
    id: 'all-shelter',
    group: 'Program Totals',
    label: 'All Shelter & Crisis Interventions',
    shortLabel: 'All Shelter & Crisis',
    currentBudget: 203600000,
    budgetLabel: '$203.6M',
    budgetNote: 'HSH FY25–26 all funds · Broad shelter & crisis total',
    defaultCost: 48466,
    defaultCostNote: 'Initialized at Navigation Center ($48,466/yr)',
    budgetMax: 500000000,
    budgetStep: 1000000,
    unitsMax: 15000,
    unitsStep: 25,
    isDynamicAcquired: false,
  },
  {
    id: 'psh-acquired-allin',
    group: 'Permanent Housing Types',
    label: 'PSH – Acquired (All-In w/ Capital)',
    shortLabel: 'PSH – Acquired (all-in)',
    currentBudget: 255100000,
    budgetLabel: '$255.1M*',
    budgetNote: 'Benchmarked to Site-based PSH FY25–26 line ($255.1M; ownership split unavailable)',
    defaultCost: null,
    defaultCostNote: 'Operating ($20,500) + amortized acquisition capital from Assumptions',
    budgetMax: 650000000,
    budgetStep: 1000000,
    unitsMax: 20000,
    unitsStep: 25,
    isDynamicAcquired: true,
  },
  {
    id: 'psh-acquired-ops',
    group: 'Permanent Housing Types',
    label: 'PSH – Acquired (Operating Only)',
    shortLabel: 'PSH – Acquired (ops)',
    currentBudget: 255100000,
    budgetLabel: '$255.1M*',
    budgetNote: 'Benchmarked to Site-based PSH FY25–26 line ($255.1M; excludes capital debt service)',
    defaultCost: 20500,
    defaultCostNote: 'HSH FY24 operating planning estimate ($20,500/yr)',
    budgetMax: 650000000,
    budgetStep: 1000000,
    unitsMax: 25000,
    unitsStep: 25,
    isDynamicAcquired: false,
  },
  {
    id: 'psh-leased',
    group: 'Permanent Housing Types',
    label: 'PSH – Leased',
    shortLabel: 'PSH – Leased',
    currentBudget: 255100000,
    budgetLabel: '$255.1M*',
    budgetNote: 'Benchmarked to Site-based PSH FY25–26 line ($255.1M; ownership split unavailable)',
    defaultCost: 40200,
    defaultCostNote: 'HSH FY24 planning estimate ($40,200/yr)',
    budgetMax: 650000000,
    budgetStep: 1000000,
    unitsMax: 20000,
    unitsStep: 25,
    isDynamicAcquired: false,
  },
  {
    id: 'scattered-site',
    group: 'Permanent Housing Types',
    label: 'Scattered-Site Permanent Housing',
    shortLabel: 'Scattered-Site PSH',
    currentBudget: 67900000,
    budgetLabel: '$67.9M',
    budgetNote: 'HSH FY25–26 all funds · Flexible Housing Subsidy Pool (FHSP) proxy',
    defaultCost: 42800,
    defaultCostNote: 'HSH FY24 planning estimate ($42,800/yr)',
    budgetMax: 200000000,
    budgetStep: 500000,
    unitsMax: 8000,
    unitsStep: 10,
    isDynamicAcquired: false,
  },
  {
    id: 'shelter-congregate',
    group: 'Shelter & Crisis Types',
    label: 'Shelter – Congregate',
    shortLabel: 'Congregate Shelter',
    currentBudget: 42900000,
    budgetLabel: '$42.9M',
    budgetNote: 'HSH FY25–26 all funds · Congregate + semi-congregate shelter',
    defaultCost: 38854,
    defaultCostNote: 'Controller FY23 expenditure estimate ($38,854/yr)',
    budgetMax: 150000000,
    budgetStep: 500000,
    unitsMax: 6000,
    unitsStep: 10,
    isDynamicAcquired: false,
  },
  {
    id: 'navigation-center',
    group: 'Shelter & Crisis Types',
    label: 'Navigation Center',
    shortLabel: 'Navigation Center',
    currentBudget: 56400000,
    budgetLabel: '$56.4M',
    budgetNote: 'HSH FY25–26 all funds · Navigation centers',
    defaultCost: 48466,
    defaultCostNote: 'Controller FY23 expenditure estimate ($48,466/yr)',
    budgetMax: 150000000,
    budgetStep: 500000,
    unitsMax: 5000,
    unitsStep: 10,
    isDynamicAcquired: false,
  },
  {
    id: 'shelter-non-congregate',
    group: 'Shelter & Crisis Types',
    label: 'Shelter – Non-Congregate',
    shortLabel: 'Non-Congregate Shelter',
    currentBudget: 46600000,
    budgetLabel: '$46.6M',
    budgetNote: 'HSH FY25–26 all funds · Non-congregate shelter (multiple site models)',
    defaultCost: 58368,
    defaultCostNote: 'Controller FY23 expenditure estimate ($58,368/yr)',
    budgetMax: 150000000,
    budgetStep: 500000,
    unitsMax: 4000,
    unitsStep: 10,
    isDynamicAcquired: false,
  },
  {
    id: 'cabin-tiny-home',
    group: 'Shelter & Crisis Types',
    label: 'Cabin / Tiny Home',
    shortLabel: 'Cabin / Tiny Home',
    currentBudget: 4960000,
    budgetLabel: '$4.96M*',
    budgetNote: 'FY26–27 Prop C proposal only (all-funds line not separately itemized)',
    defaultCost: 67700,
    defaultCostNote: 'HSH FY24 planning estimate ($67,700/yr)',
    budgetMax: 50000000,
    budgetStep: 100000,
    unitsMax: 1500,
    unitsStep: 5,
    isDynamicAcquired: false,
  },
  {
    id: 'tent-safe-sleep',
    group: 'Shelter & Crisis Types',
    label: 'Tent / Safe Sleep',
    shortLabel: 'Tent / Safe Sleep',
    currentBudget: 203600000,
    budgetLabel: '$203.6M*',
    budgetNote: 'No itemized HSH line verified; compared against $203.6M Shelter & Crisis total',
    defaultCost: 90200,
    defaultCostNote: 'HSH FY24 planning estimate ($90,200/yr)',
    budgetMax: 400000000,
    budgetStep: 1000000,
    unitsMax: 6000,
    unitsStep: 10,
    isDynamicAcquired: false,
  },
  {
    id: 'rv-safe-parking',
    group: 'Shelter & Crisis Types',
    label: 'RV / Bayview Safe Parking',
    shortLabel: 'RV / Safe Parking',
    currentBudget: 203600000,
    budgetLabel: '$203.6M*',
    budgetNote: 'Bayview closed Mar 2025 (no itemized ops line); compared against $203.6M Shelter total',
    defaultCost: 140000,
    defaultCostNote: 'BLA 2023 site-specific estimate ($140,000/yr at 35 spaces; $70k at 69 spaces)',
    budgetMax: 400000000,
    budgetStep: 1000000,
    unitsMax: 4000,
    unitsStep: 10,
    isDynamicAcquired: false,
  },
]

// Match a given annual cost per unit against SF housing/shelter benchmarks for the live pop-up
export function describeCostAssociation(cost, benchmarks) {
  const closeThreshold = 2500
  const closeMatches = benchmarks
    .map((b) => ({ ...b, diff: Math.abs(b.annualCost - cost) }))
    .filter((b) => b.diff <= closeThreshold)
    .sort((a, b) => a.diff - b.diff)

  if (closeMatches.length > 0) {
    const primary = closeMatches[0]
    const secondary = closeMatches.length > 1 && closeMatches[1].diff <= closeThreshold ? closeMatches[1] : null
    return {
      mode: 'match',
      headline: primary.shortName,
      detail: secondary
        ? `Also near ${secondary.shortName} (${formatCompactCurrency(secondary.annualCost)}/yr)`
        : `${formatCurrency(primary.annualCost)}/yr · ${primary.source}`,
      matches: closeMatches,
    }
  }

  const below = [...benchmarks].filter((b) => b.annualCost < cost).pop()
  const above = benchmarks.find((b) => b.annualCost > cost)

  if (!below && above) {
    return {
      mode: 'below',
      headline: `Below ${above.shortName}`,
      detail: `${formatCurrency(above.annualCost - cost)}/yr under ${above.shortName} (${formatCompactCurrency(above.annualCost)})`,
      matches: [],
    }
  }

  if (below && !above) {
    return {
      mode: 'above',
      headline: `Above ${below.shortName}`,
      detail: `${formatCurrency(cost - below.annualCost)}/yr over ${below.shortName} (${formatCompactCurrency(below.annualCost)})`,
      matches: [],
    }
  }

  return {
    mode: 'between',
    headline: `Between ${below.shortName} & ${above.shortName}`,
    detail: `${formatCompactCurrency(below.annualCost)} – ${formatCompactCurrency(above.annualCost)}/yr`,
    matches: [],
  }
}

export function getBudgetStatus(budget, currentBudget) {
  if (!currentBudget || currentBudget <= 0) {
    return { state: 'within', pctDiff: 0, dollarDiff: 0, label: 'No budget baseline' }
  }
  const dollarDiff = budget - currentBudget
  const pctDiff = dollarDiff / currentBudget
  if (Math.abs(pctDiff) <= 0.01) {
    return {
      state: 'within',
      pctDiff,
      dollarDiff,
      label: 'Within 1% of current budget',
    }
  }
  if (pctDiff < -0.01) {
    return {
      state: 'under',
      pctDiff,
      dollarDiff,
      label: `${formatBudgetShort(Math.abs(dollarDiff))} under current budget (${(pctDiff * 100).toFixed(1)}%)`,
    }
  }
  return {
    state: 'over',
    pctDiff,
    dollarDiff,
    label: `${formatBudgetShort(dollarDiff)} over current budget (+${(pctDiff * 100).toFixed(1)}%)`,
  }
}

export function formatCurrency(value) {
  return `$${Math.round(value).toLocaleString()}`
}

export function formatCompactCurrency(value) {
  if (value >= 1000) {
    const k = value / 1000
    return `$${Number.isInteger(k) ? k : k.toFixed(1)}k`
  }
  return `$${Math.round(value)}`
}

export function formatBudgetShort(value) {
  const abs = Math.abs(value)
  const sign = value < 0 ? '−' : ''
  if (abs >= 1_000_000_000) {
    return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`
  }
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000
    return `${sign}$${m >= 100 ? m.toFixed(1) : m.toFixed(2).replace(/\.00$/, '')}M`
  }
  if (abs >= 1_000) {
    return `${sign}$${Math.round(abs / 1_000).toLocaleString()}k`
  }
  return `${sign}$${Math.round(abs).toLocaleString()}`
}
