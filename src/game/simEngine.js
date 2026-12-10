// Empirical Policy Simulation Engine for housing-sim.com/game
// Grounded in:
// 1. SF Homelessness Oversight Commission (HOC) FY24–FY27 metrics, Controller Shelter & Rapid Rehousing Assessments
// 2. Gregg Colburn & Clayton Page Aldern, "Homelessness is a Housing Problem" (structural rent/vacancy elasticity)
// 3. housing-sim.com models: Cumulative Cost of Housing (stay-length churn & lottery), Housing Cost Calculator (CRF & unit costs),
//    Public Health Allocation Tradeoffs (Laffer peak t* & breadth-vs-depth utility), and FY26-27 HSH Provider List.

import { capitalRecoveryFactor, PSH_ACQUIRED_OPERATING, PSH_LEASED_ANNUAL } from '../data/housingCostData.js'

export const MONTHS_PER_YEAR = 12
export const DEFAULT_CAMPAIGN_MONTHS = 120 // 10-year stewardship (Jan 2027 – Dec 2036)

// Conceptual revenue-maximizing tax point t* (mirrors TradeoffsModel.jsx)
export const PEAK_TAX_LEVEL = 52

export const UNIT_COSTS = {
  pshLeased: PSH_LEASED_ANNUAL, // $40,200/yr
  pshSiteServices: 43500, // $43,500/yr blended SF PSH baseline
  pshAcquiredOps: PSH_ACQUIRED_OPERATING, // $20,500/yr operating (excl. capital)
  shallowSubsidy: 14200, // $1,200/mo flat 5-yr subsidy + light case mgmt
  rapidRehousing: 28800, // ~21-month time-limited private market rent + case mgmt
  shelterCongregate: 38854, // SF Controller congregate benchmark
  shelterNonCongregate: 61500, // Blended Navigation Center / Cabin / Non-congregate
  safeParkingSpace: 92000, // Vehicle triage / safe parking annual cost
  preventionPerHH: 5500, // SF ERAP empirical avg ($5,094–$5,616/HH)
  diversionPerHH: 2350, // Problem Solving / Journey Home ($2,063–$3,500)
  careCourtPerPerson: 94000, // Intensive Level-4 conservatorship / locked-or-subacute care
  emergencyUnshelteredDrain: 96000, // ER, ambulance, psych inpatient, jail/police cost per high-acuity unsheltered person/yr
}

export const DEFAULT_POLICIES = {
  // 1. Housing & Subsidy Design
  housingBudgetM: 422, // $421.6M FY25-26 HSH Housing baseline
  shallowSharePct: 2, // % of housing budget in 5-yr Shallow Subsidies ($14.2k/yr — tiny ~$8M SF starting share!)
  rrhSharePct: 18, // % in Rapid Rehousing (~$74M/yr SF baseline, 21-mo cliff risk) — remainder (~80%) in PSH
  stepDownIntensity: 15, // 0–100: "Moving On" Housing Ladder transitions for stabilized PSH tenants

  // 2. Built Environment & Upstream Prevention ("Homelessness is a Housing Problem")
  zoningReform: 25, // 0–100: Land-use / by-right density / SRO & micro-unit legalization
  capitalBondM: 35, // $M/yr in new PSH acquisition / social housing capital financing
  preventionBudgetM: 38, // Upstream ERAP eviction prevention ($M/yr)
  diversionBudgetM: 18, // Problem Solving + Journey Home relocation ($M/yr)

  // 3. Shelter, Streets, RVs & Immigration Safety Net
  shelterBudgetM: 204, // $203.6M FY25-26 Shelter & Crisis baseline
  nonCongregateShare: 38, // % of shelter budget in Navigation / Cabins / Non-congregate rooms
  shelterStayPolicy: 'unlimited', // 'unlimited' | '90day-engaged' | '90day-strict'
  streetRvPolicy: 'harm-outreach', // 'harm-outreach' | 'safe-parking' | 'buyback-housing' | 'sweeps'
  sanctuarySafetyNet: 35, // 0–100: Local non-federal housing/ERAP access for undocumented families

  // 4. Opioid Crisis & Behavioral Health
  matBudgetM: 28, // Low-barrier Buprenorphine/MAT, street medicine & naloxone ($M/yr)
  recoveryTreatmentM: 36, // Residential SUD treatment + voluntary Sober/Recovery PSH floors ($M/yr)
  careCourtLevel: 20, // 0–100: CARE Court / Level-4 intensive conservatorship capacity

  // 5. Tax Policy, Tech Wealth & Governance Reform
  taxLevel: 36, // 0–100 relative to hypothetical Laffer peak t* = 52
  opsVacancyBlitz: 20, // 0–100: Janitorial rehab, ID waivers, CE streamlining to cut 8.3% vacancy & 166-day move-in
  contractAccountability: 'legacy-21b', // 'legacy-21b' | 'performance-mypp' | 'strict-audit-cuts'
}

export const clamp = (val, min, max) => Math.max(min, Math.min(max, val))

// Deterministic pseudo-random helper so parallel Status Quo counterfactual sees identical macro weather/tech cycles
export function seededNoise(seed, month) {
  const x = Math.sin(seed * 9301 + month * 49297 + 233280) * 10000
  return x - Math.floor(x) // 0..1
}

export function computeLafferMultiplier(taxLevel) {
  const t = clamp(taxLevel, 0, 100) / 100
  const peak = PEAK_TAX_LEVEL / 100
  // Steeper curve peaking at PEAK_TAX_LEVEL = 0.52 (1.0), with taxLevel=36 at ~0.73 of peak (giving +$130M+ upside to t*)
  if (t <= 0) return 0
  if (t >= 1) return 0.04
  const raw = Math.pow(t / peak, 1.85) * Math.pow((1 - t) / (1 - peak), 2.0)
  return clamp(raw, 0, 1.0)
}

export function createInitialSimState(scenarioOverrides = {}) {
  const basePolicies = {
    ...DEFAULT_POLICIES,
    ...(scenarioOverrides.policies || {}),
  }

  const state = {
    month: 0, // Month 0 = Jan 2027 start
    seed: scenarioOverrides.seed || 2027,
    scenarioId: scenarioOverrides.id || 'sf-2026',
    sandboxUnlimited: Boolean(scenarioOverrides.sandboxUnlimited),

    // Core Population Stocks (2026 SF PIT Baseline = 7,973 total: 3,400 unsheltered, 4,573 sheltered)
    unsheltered: 3400, // Includes ~640 people in ~259 RVs/vehicles + ~2,760 street/encampments
    vehicleHouseholds: 259,
    familyUnsheltered: 380, // People in unsheltered families (many in vehicles)
    sheltered: 4573,

    // Housing Portfolio Stocks (equilibrium-matched to FY25-26 $422M Housing budget)
    pshTotalUnits: 10850, // Site-based + scattered-site PSH units
    pshAcquiredShare: 0.42, // Share owned by city/nonprofits ($20.5k ops) vs master-leased ($40.2k)
    pshOccupied: 9950, // ~8.3% vacancy/offline at start (~900 vacant/offline units!)
    pshVacancyRate: 8.3, // % vacant/offline (HOC Nov 2026 baseline)
    availableForReferral: 84, // Only ~78–90 units actually ready for referral at start
    coronerHoldUnits: 21, // PSH units offline under Medical Examiner hold
    medianMoveInDays: 166, // HOC Oct/Nov 2026 median days referral -> move-in

    // Time-Limited & Step-Down Cohorts
    rrhOccupied: 2415, // Active Rapid Rehousing households (~21-month avg stay)
    // 21-month rolling cohort queue of RRH move-ins to model the real delayed 21-month post-subsidy cliff
    rrhCohortQueue: Array(21).fill(115),
    shallowOccupied: 520, // 5-year Shallow Subsidy households ($1,200/mo)
    treatmentOccupied: 420, // Residential recovery / stabilization beds

    // Built Environment & Economic Context ("Homelessness is a Housing Problem")
    marketRentIndex: 100.0, // 100 = ~$3,180 median 1BR, ~4.2% vacancy
    medianRentDollars: 3180,
    techBoomIndex: 1.0, // Macro tech/AI cycle (drives both wage inequality/rent pressure AND Prop C receipts)
    techBaseHealth: 1.0, // Erodes if taxes stay above t* for prolonged periods, recovers below t*
    wealthInequalityIndex: 74, // Gini/wage dispersion pressure on bottom-decile rents
    fentanylIndex: 1.0, // Potency & $100/oz street price pull
    undocumentedFlowPressure: 1.0, // Regional/federal immigration & safety-net exclusion pressure

    // Construction Pipelines (monthly buckets before completion)
    // Private market housing takes 18 months from permit to occupancy
    privateHousingPipeline: Array(18).fill(125), // ~1,500 units/yr sluggish SF baseline vs 4,500+ needed
    // Acquired/rehabbed PSH takes 8 months; new-build social housing takes 20 months
    pshAcqPipeline: Array(8).fill(14),
    pshNewPipeline: Array(20).fill(10),

    // Fiscal State ($ Millions annualized — All-of-Government Homelessness + DPH Behavioral + MOHCD Capital slice)
    generalFundBaseM: 396, // Local General Fund across HSH ($318M) + DPH/MOHCD homelessness slice ($78M)
    propCRevenueM: 355, // Voter-mandated gross receipts tax (OCOH)
    federalStateGrantsM: 114, // HUD CoC ($56M) + State HHAP + VASH/EHV
    calAimRevenueM: 7.0, // Medi-Cal CalAIM housing/community supports
    propCReserveM: 98.0, // Rainy-day / bridge reserve ($M)
    annualRevenueM: 872.0,
    annualSpendM: 868.3,
    annualBalanceM: 3.7,
    emergencyCivicSavingsM: 0, // Cumulative ER/jail/ambulance savings vs baseline unsheltered count

    // Civic Legitimacy & Politics
    publicTrust: 54, // 0–100 voter, neighborhood, and civic coalition confidence
    trustDrivers: ['High street visibility (-)', 'PSH vacancies scrutinized (-)'],
    providerScandalRisk: 0.24, // Monthly probability modifier under legacy 21B sole-source contracts

    // Active Modifier Flags from Dilemma Decisions
    modifiers: {
      federalGrantDeltaM: 0,
      stateHousingFirstPenaltyM: 0,
      soberPshShareBonus: 0,
      pshEvictionRiskMod: 1.0,
      rrhCliffMitigation: 0,
      nimbyBacklashMonths: 0,
      regionalFrictionMonths: 0,
      calAimMultiplier: 1.0,
      cboWageStabilized: false,
    },

    // Last-Month Flow Telemetry (for live flow animation & diagnostics)
    lastFlows: {
      grossCrisisPressure: 796,
      preventedByErap: 165,
      divertedAtFrontDoor: 142,
      newFirstTimeHomeless: 489,
      returnedFromRrh: 54,
      returnedFromPsh: 14,
      undocumentedUnmetInflow: 26,
      totalInflowToHomeless: 583,

      pshMoveIns: 84,
      shallowMoveIns: 19,
      rrhMoveIns: 108,
      totalHousingMoveIns: 211,
      postEntryDiversionAndSelfRes: 274,
      treatmentGraduations: 19,
      totalPositiveOutflow: 504,

      streetOverdoseDeaths: 19,
      pshOverdoseDeaths: 8,
      totalOverdoseDeaths: 27,
      exposureHealthDeaths: 9,
      netHomelessChange: 43,
      inflowLotteryOddsPct: 36, // Share of newly homeless securing a housing placement
    },

    // Cumulative Scorecards
    totals: {
      monthsElapsed: 0,
      peopleHoused: 0,
      inflowsPrevented: 0,
      divertedOrReunified: 0,
      selfResolved: 0,
      returnedToHomelessness: 0,
      overdoseDeaths: 0,
      pshOverdoseDeaths: 0,
      exposureDeaths: 0,
      totalSpendM: 0,
      newMarketUnitsBuilt: 0,
      newPshUnitsAdded: 0,
    },

    // Historical Series for Charts (sampled every month)
    history: [],
  }

  // Apply scenario-specific state overrides
  if (scenarioOverrides.state) {
    Object.assign(state, scenarioOverrides.state)
  }

  state.history = [snapshotHistoryPoint(state, null)]

  return {
    state,
    policies: basePolicies,
  }
}

export function snapshotHistoryPoint(state, counterfactualState) {
  const totalHomeless = Math.round(state.unsheltered + state.sheltered)
  const cfTotal = counterfactualState
    ? Math.round(counterfactualState.unsheltered + counterfactualState.sheltered)
    : totalHomeless
  const yr = Math.floor(state.month / 12) + 1
  const mo = (state.month % 12) + 1
  const calendarYear = 2027 + Math.floor(state.month / 12)
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

  return {
    month: state.month,
    label: state.month === 0 ? 'Start' : `${monthNames[mo - 1]} '${String(calendarYear).slice(2)}`,
    yearNum: yr,
    unsheltered: Math.round(state.unsheltered),
    sheltered: Math.round(state.sheltered),
    totalHomeless,
    cfTotalHomeless: cfTotal,
    marketRentIndex: Math.round(state.marketRentIndex * 10) / 10,
    medianRentDollars: Math.round(state.medianRentDollars),
    overdoseDeathsAnnualized: Math.round(state.lastFlows.totalOverdoseDeaths * 12),
    monthlyInflow: Math.round(state.lastFlows.totalInflowToHomeless),
    monthlyOutflow: Math.round(state.lastFlows.totalPositiveOutflow),
    housingMoveIns: Math.round(state.lastFlows.totalHousingMoveIns),
    pshVacancyRate: Math.round(state.pshVacancyRate * 10) / 10,
    medianMoveInDays: Math.round(state.medianMoveInDays),
    annualRevenueM: Math.round(state.annualRevenueM * 10) / 10,
    annualSpendM: Math.round(state.annualSpendM * 10) / 10,
    propCReserveM: Math.round(state.propCReserveM * 10) / 10,
    publicTrust: Math.round(state.publicTrust),
    lotteryOddsPct: Math.round(state.lastFlows.inflowLotteryOddsPct),
  }
}

// Advance simulation by exactly 1 month
export function stepSimMonth(prevState, policies, counterfactualState = null) {
  const nextMonth = prevState.month + 1
  const noiseA = seededNoise(prevState.seed, nextMonth)
  const noiseB = seededNoise(prevState.seed + 77, nextMonth)
  const seasonWinter = [0, 1, 10, 11].includes(nextMonth % 12) // Nov–Feb winter exposure risk

  const mods = { ...prevState.modifiers }
  if (mods.nimbyBacklashMonths > 0) mods.nimbyBacklashMonths -= 1
  if (mods.regionalFrictionMonths > 0) mods.regionalFrictionMonths -= 1

  // =========================================================================
  // 1. MACRO TECH ECONOMY, TAX BASE & BUILT ENVIRONMENT ("Musical Chairs")
  // =========================================================================
  // Smooth macro tech cycle (symmetric boom/bust waves over multi-year periods + mild noise)
  const cycleWave = Math.sin((nextMonth / 20) * Math.PI) * 0.14 + (noiseA - 0.5) * 0.04
  const techBoomIndex = clamp(1.0 + cycleWave, 0.76, 1.28)

  // Mobile tax base response when taxLevel exceeds PEAK_TAX_LEVEL (t* = 52)
  let techBaseHealth = prevState.techBaseHealth
  if (policies.taxLevel > PEAK_TAX_LEVEL + 2) {
    const excess = (policies.taxLevel - PEAK_TAX_LEVEL) / 48
    techBaseHealth = clamp(techBaseHealth - 0.008 * excess, 0.55, 1.08)
  } else if (policies.taxLevel < PEAK_TAX_LEVEL - 4) {
    techBaseHealth = clamp(techBaseHealth + 0.003, 0.55, 1.06)
  }

  // Wealth inequality rises during tech booms unless mitigated by progressive tax & housing supply
  const wealthInequalityIndex = clamp(
    70 + (techBoomIndex - 0.95) * 28 - (policies.taxLevel - 36) * 0.14,
    52,
    92,
  )

  // Private Housing Pipeline (Zoning Reform -> Permits -> 18-month completion)
  // Baseline zoningReform=25 -> ~125 units/mo (1,500/yr); zoningReform=90 -> ~580 units/mo (~7,000/yr)
  const zoningNorm = clamp(policies.zoningReform, 0, 100) / 100
  const interestFactor = techBoomIndex >= 0.9 ? 1.0 : 0.82
  const monthlyPermittedMarketUnits = Math.round((45 + Math.pow(zoningNorm, 1.35) * 580) * interestFactor)
  const completedMarketUnits = prevState.privateHousingPipeline[0] || 125
  const nextPrivatePipeline = [...prevState.privateHousingPipeline.slice(1), monthlyPermittedMarketUnits]

  // Public / Social Housing Capital Bond Pipeline (using capitalRecoveryFactor from housingCostData.js!)
  // Split 65% Rapid Acquisition ($400k/unit, 8-mo rehab) and 35% New Construction ($600k/unit, 20-mo build)
  const crfAcq = capitalRecoveryFactor(5.6, 30) // ~0.0695 annual debt service per $1 capital
  const crfNew = capitalRecoveryFactor(5.2, 40) // ~0.0599 annual debt service per $1 capital
  // Interpret capitalBondM as annual debt-service + capital outlay commitment ($M/yr):
  // Leverage half as pay-go/state-match and half via municipal social bonds so capital builds meaningful stock
  const effectiveCapitalPoolDollars = policies.capitalBondM * 1_000_000 * 2.15
  const monthlyAcqUnitsStarted = Math.round(((effectiveCapitalPoolDollars * 0.65) / 400000) / 12)
  const monthlyNewUnitsStarted = Math.round(((effectiveCapitalPoolDollars * 0.35) / 600000) / 12)

  const completedAcqPsh = prevState.pshAcqPipeline[0] || 0
  const completedNewPsh = prevState.pshNewPipeline[0] || 0
  const nextPshAcqPipeline = [...prevState.pshAcqPipeline.slice(1), monthlyAcqUnitsStarted]
  const nextPshNewPipeline = [...prevState.pshNewPipeline.slice(1), monthlyNewUnitsStarted]
  const newPermanentPublicUnits = completedAcqPsh + completedNewPsh

  // Rent Index Dynamics (Colburn & Aldern: jobs/income demand vs completed housing units)
  // ~235 completed units/mo holds rents nearly flat; 125/mo SF baseline causes steady ~1.4%/yr real rent inflation
  const demandUnitsNeeded = 235 * techBoomIndex * techBaseHealth
  const totalSupplyDelivered = completedMarketUnits + newPermanentPublicUnits * 0.65
  const supplyGap = (demandUnitsNeeded - totalSupplyDelivered) / 325 // >0 means shortage -> rent rises
  const marketRentIndex = clamp(prevState.marketRentIndex + supplyGap * 0.22, 72, 138)
  const medianRentDollars = Math.round(3180 * (marketRentIndex / 100))

  // =========================================================================
  // 2. REVENUE, BUDGETS & NONPROFIT CONTRACTING EFFICIENCY
  // =========================================================================
  const lafferMult = computeLafferMultiplier(policies.taxLevel)
  const baselineLaffer = computeLafferMultiplier(DEFAULT_POLICIES.taxLevel)
  // Prop C + Dedicated Progressive Revenue scales with Laffer curve, tech boom, and corporate base health
  const propCRevenueM = prevState.sandboxUnlimited
    ? 999
    : Math.max(40, 355 * (lafferMult / baselineLaffer) * (0.58 + 0.42 * techBoomIndex) * techBaseHealth)

  // General Fund capacity benefits when unsheltered emergency ER/jail drain drops vs 3,400 baseline!
  const unshelteredDeltaVsStart = 3400 - prevState.unsheltered
  const annualEmergencyCivicOffsetM = clamp((unshelteredDeltaVsStart * 0.45 * UNIT_COSTS.emergencyUnshelteredDrain) / 1e6, -45, 95)
  const generalFundBaseM = prevState.sandboxUnlimited
    ? 650
    : clamp(396 * (0.78 + 0.22 * techBaseHealth) + annualEmergencyCivicOffsetM * 0.65, 270, 540)

  // CalAIM Medi-Cal Revenue grows with opsVacancyBlitz (ONE system documentation), moderated by undocumented/federal cliffs
  const opsNorm = clamp(policies.opsVacancyBlitz, 0, 100) / 100
  const calAimRevenueM = clamp((7.0 + opsNorm * 16.5) * mods.calAimMultiplier, 3.0, 28.0)

  const federalStateGrantsM = Math.max(
    25,
    114 + mods.federalGrantDeltaM - mods.stateHousingFirstPenaltyM,
  )

  const annualRevenueM = generalFundBaseM + propCRevenueM + federalStateGrantsM + calAimRevenueM

  // Annualized Program Spend ($M/yr)
  const opsReformCostM = 6 + opsNorm * 22 // Inspections, centralized janitorial rehab, ONE IT, ID navigators
  const careCourtCostM = (clamp(policies.careCourtLevel, 0, 100) / 100) * 520 * (UNIT_COSTS.careCourtPerPerson / 1e6)
  const sanctuaryCostM = (clamp(policies.sanctuarySafetyNet, 0, 100) / 100) * 26
  const cboWageCostM = policies.contractAccountability === 'performance-mypp' ? 14.8 : 0
  const adminPersonnelM = 58.0

  const annualSpendM =
    policies.housingBudgetM +
    policies.capitalBondM +
    policies.preventionBudgetM +
    policies.diversionBudgetM +
    policies.shelterBudgetM +
    policies.matBudgetM +
    policies.recoveryTreatmentM +
    opsReformCostM +
    careCourtCostM +
    sanctuaryCostM +
    cboWageCostM +
    adminPersonnelM

  const annualBalanceM = prevState.sandboxUnlimited ? 25 : annualRevenueM - annualSpendM
  const nextReserveM = prevState.sandboxUnlimited
    ? 250
    : clamp(prevState.propCReserveM + annualBalanceM / 12, -400, 600)

  // Fiscal stress factor: if reserves are exhausted (< -$40M deficit), emergency hiring freezes throttle delivery slightly
  const fiscalDeliveryFactor =
    prevState.sandboxUnlimited || nextReserveM >= -15
      ? 1.0
      : clamp(1.0 + (nextReserveM + 15) / 420, 0.62, 1.0)

  // Nonprofit Contracting Efficiency (Provider List: 75 CBOs, $542.6M, Admin Code 21B vs Performance MYPP)
  let contractEfficiency = 0.92 // Legacy 21B baseline: sole-source overhead & uneven outcomes
  let retentionBonus = 0
  let providerScandalRisk = 0.018
  if (policies.contractAccountability === 'performance-mypp') {
    // Acuity-adjusted performance incentives + CBO frontline wage stabilization
    contractEfficiency = 1.06
    retentionBonus = 0.022
    providerScandalRisk = 0.003
  } else if (policies.contractAccountability === 'strict-audit-cuts') {
    // Aggressive defunding without CBO wage stabilization causes short-term transition disruption
    contractEfficiency = 0.96
    retentionBonus = -0.008
    providerScandalRisk = 0.006
  }

  const effectiveDelivery = fiscalDeliveryFactor * contractEfficiency

  // =========================================================================
  // 3. INFLOW FAUCET: RENT PRESSURE, CRISIS, UNDOCUMENTED & RRH RETURNS
  // =========================================================================
  // Colburn & Aldern elasticity: rent index above/below 100 strongly bends structural crisis pressure
  const rentElasticity = Math.pow(marketRentIndex / 100, 1.48)
  const inequalityMod = 1 + (wealthInequalityIndex - 74) * 0.006
  const fentanylPullMod = 1 + (prevState.fentanylIndex - 1.0) * 0.12
  const seasonalInflowMod = 0.96 + noiseB * 0.08

  const grossCrisisPressure = Math.round(796 * rentElasticity * inequalityMod * fentanylPullMod * seasonalInflowMod)

  // Upstream ERAP Prevention ($5,500/HH, 41% risk reduction, diminishing returns past targetable high-risk pool)
  const rawErapHouseholdsMonthly = ((policies.preventionBudgetM * 1e6) / 12 / UNIT_COSTS.preventionPerHH) * effectiveDelivery
  // Concave targeting curve: first $45M catches highest-risk evictions; ultra-high spend hits targeting dilution
  const preventedByErap = Math.round(295 * (1 - Math.exp(-rawErapHouseholdsMonthly / 620)))

  // Front-door Problem Solving / Diversion & Family Network Self-Diversion (before hitting shelter/street)
  const diversionDollarsMonthly = ((policies.diversionBudgetM * 1e6) / 12) * effectiveDelivery
  const totalDiversionResolutions = Math.round(230 * (1 - Math.exp(-diversionDollarsMonthly / (190 * UNIT_COSTS.diversionPerHH))))
  const divertedAtFrontDoor = Math.round(totalDiversionResolutions * 0.52 + 62) // Includes natural pre-entry diversion

  const newFirstTimeHomeless = Math.max(95, grossCrisisPressure - preventedByErap - divertedAtFrontDoor)

  // Undocumented & Mixed-Status Vulnerable Arrivals (excluded from federal HUD vouchers & hurt by Medi-Cal cliffs)
  const sanctuaryNorm = clamp(policies.sanctuarySafetyNet, 0, 100) / 100
  const grossUndocVulnerable = 52 * prevState.undocumentedFlowPressure
  const undocumentedUnmetInflow = Math.round(grossUndocVulnerable * (1 - 0.76 * sanctuaryNorm))

  // Delayed Returns to Homelessness from Expiring Rapid Rehousing Cohorts (21 months after move-in!)
  // Empirical SF Controller finding: 49% baseline return rate! Worse if RRH is stretched to high-acuity adults
  // or if rents rose; much lower if paired with Shallow Subsidies or lower market rents!
  const expiringRrhCohort = prevState.rrhCohortQueue[0] || 105
  const rrhOverstretchPenalty = Math.max(0, (policies.rrhSharePct - 24) * 0.0045)
  const shallowBridgeRelief = clamp(policies.shallowSharePct / 100, 0, 0.5) * 0.34
  const rentCliffFactor = (marketRentIndex - 100) * 0.0035
  const rrhReturnRate = clamp(
    0.49 + rrhOverstretchPenalty + rentCliffFactor - shallowBridgeRelief - mods.rrhCliffMitigation,
    0.16,
    0.68,
  )
  const returnedFromRrh = Math.round(expiringRrhCohort * rrhReturnRate)

  // Returns from PSH (baseline ~7% annual = ~0.58%/mo, lower with treatment/CBO wages, higher under strict Drug-Free evictions)
  const recoverySupportNorm = clamp(policies.recoveryTreatmentM / 60, 0, 1.4)
  const pshMonthlyReturnRate = clamp(
    (0.0014 - retentionBonus * 0.02 - recoverySupportNorm * 0.0003) * mods.pshEvictionRiskMod,
    0.0004,
    0.0045,
  )
  const returnedFromPsh = Math.round(prevState.pshOccupied * pshMonthlyReturnRate)

  const totalInflowToHomeless =
    newFirstTimeHomeless + undocumentedUnmetInflow + returnedFromRrh + returnedFromPsh

  // =========================================================================
  // 4. HOUSING PORTFOLIO, VACANCY BOTTLENECKS & THE "HOUSING LOTTERY"
  // =========================================================================
  // Allocate Housing Budget across Shallow Subsidies, Rapid Rehousing, and PSH
  const shallowShare = clamp(policies.shallowSharePct, 0, 55) / 100
  const rrhShare = clamp(policies.rrhSharePct, 0, 55) / 100
  const pshShare = Math.max(0.2, 1 - shallowShare - rrhShare)

  const pshAnnualBudgetDollars = policies.housingBudgetM * 1e6 * pshShare * effectiveDelivery
  const shallowAnnualBudgetDollars = policies.housingBudgetM * 1e6 * shallowShare * effectiveDelivery
  const rrhAnnualBudgetDollars = policies.housingBudgetM * 1e6 * rrhShare * effectiveDelivery

  // Update Acquired Share of PSH as Capital Bonds add city/nonprofit-owned buildings ($20.5k ops vs $40.2k leased!)
  const prevOwnedUnits = prevState.pshTotalUnits * prevState.pshAcquiredShare
  const fundedLeasedAndOpsUnits =
    (pshAnnualBudgetDollars - prevOwnedUnits * UNIT_COSTS.pshAcquiredOps) / UNIT_COSTS.pshLeased
  const targetPshPortfolio = Math.max(
    prevOwnedUnits + newPermanentPublicUnits,
    Math.round(prevOwnedUnits + newPermanentPublicUnits + Math.max(0, fundedLeasedAndOpsUnits)),
  )
  // Smooth portfolio adjustment so leased units scale realistically
  const pshTotalUnits = Math.round(prevState.pshTotalUnits * 0.86 + targetPshPortfolio * 0.14 + newPermanentPublicUnits)
  const pshAcquiredShare = clamp((prevOwnedUnits + newPermanentPublicUnits) / Math.max(1, pshTotalUnits), 0.25, 0.88)

  // Operational Bottlenecks: PSH Vacancy Rate (8.3% baseline) & Median Move-In Days (166 days baseline)
  // Sweeps destroy IDs & scatter clients, adding friction to move-in delays!
  const sweepsPaperworkPenalty = policies.streetRvPolicy === 'sweeps' ? 24 : 0
  const recoveryDamageRelief = recoverySupportNorm * 1.1 // Fewer unit-damage & coroner holds
  const targetVacancyRate = clamp(9.2 - opsNorm * 4.7 - recoveryDamageRelief, 3.6, 12.5)
  const pshVacancyRate = prevState.pshVacancyRate * 0.78 + targetVacancyRate * 0.22

  const targetMoveInDays = clamp(188 - opsNorm * 128 + sweepsPaperworkPenalty, 42, 240)
  const medianMoveInDays = prevState.medianMoveInDays * 0.75 + targetMoveInDays * 0.25

  // PSH Churn & "Moving On" Housing Ladder (housing-sim.com Cumulative Cost of Housing model!)
  // At stepDownIntensity=15 -> ~10-yr stay (0.83%/mo churn). At 85 -> ~5.2-yr stay (~1.6%/mo churn) via voluntary step-down!
  const stepDownNorm = clamp(policies.stepDownIntensity, 0, 100) / 100
  const effectiveStayYears = clamp(11.2 - stepDownNorm * 6.0, 4.5, 16.0)
  const pshMonthlyGraduations = prevState.pshOccupied * (1 / (effectiveStayYears * 12))

  // Usable PSH Capacity & Monthly Referral Throughput (throttled by medianMoveInDays!)
  const usablePshCapacity = pshTotalUnits * (1 - pshVacancyRate / 100)
  const pshAfterExits = Math.max(0, prevState.pshOccupied - pshMonthlyGraduations - returnedFromPsh - prevState.lastFlows.pshOverdoseDeaths)
  const rawOpenPshUnits = Math.max(0, usablePshCapacity - pshAfterExits)
  // Move-in speed throttle: at 166 days (~5.5 mos), only ~22% of open units convert to move-ins per month; at 50 days, ~58% convert!
  const moveInVelocity = clamp(1.15 / Math.max(1.4, medianMoveInDays / 30), 0.16, 0.68)
  const availableForReferral = Math.round(rawOpenPshUnits * clamp(0.18 + opsNorm * 0.55, 0.12, 0.82))

  // Shallow Subsidies ($14,200/yr, 5-year duration -> 1.67%/mo natural graduation, high stability!)
  const shallowTargetCapacity = Math.round(shallowAnnualBudgetDollars / UNIT_COSTS.shallowSubsidy)
  const shallowExits = prevState.shallowOccupied * (1 / 60)
  const shallowAfterExits = Math.max(0, prevState.shallowOccupied - shallowExits)
  const rawShallowOpenings = Math.max(0, (shallowTargetCapacity - shallowAfterExits) * 0.38)

  // Rapid Rehousing ($28,800/yr, 21-month rolling cohort, fast 3-month lease-up!)
  const rrhTargetSlots = Math.round(rrhAnnualBudgetDollars / UNIT_COSTS.rapidRehousing)
  const currentRrhActive = prevState.rrhCohortQueue.slice(1).reduce((a, b) => a + b, 0)
  const rawRrhMonthlyIntake = clamp(
    Math.round(rrhTargetSlots / 21 + (rrhTargetSlots - (currentRrhActive + rrhTargetSlots / 21)) * 0.28),
    0,
    Math.round(rrhTargetSlots / 11 + 85),
  )

  // Total Homeless Pool Seeking Placements (with realistic outreach/engagement curve as pool shrinks toward functional zero)
  const activePool = prevState.unsheltered + prevState.sheltered
  const engagementScale = clamp(activePool / 5500, 0.22, 1.15)

  // RV Buyback + Dedicated Housing Bonus (mirrors SF's Nov 2026 RV breakthrough: 262 housed, 190 buybacks)
  const rvBuybackHousingBoost =
    policies.streetRvPolicy === 'buyback-housing' && prevState.vehicleHouseholds > 30 ? 18 : 0

  const pshMoveIns = Math.min(
    Math.round(rawOpenPshUnits * moveInVelocity),
    Math.round(activePool * 0.08 + 25),
  )
  const shallowMoveIns = Math.min(
    Math.round((rawShallowOpenings + rvBuybackHousingBoost * 0.5) * clamp(engagementScale + 0.2, 0.3, 1.0)),
    Math.round(activePool * 0.06 + 15),
  )
  const rrhMoveIns = Math.min(
    Math.round((rawRrhMonthlyIntake + rvBuybackHousingBoost * 0.5) * clamp(engagementScale + 0.25, 0.35, 1.0)),
    Math.round(activePool * 0.07 + 20),
  )
  const totalHousingMoveIns = pshMoveIns + shallowMoveIns + rrhMoveIns

  const nextPshOccupied = clamp(pshAfterExits + pshMoveIns, 0, pshTotalUnits)
  const nextShallowOccupied = Math.max(0, shallowAfterExits + shallowMoveIns)
  const nextRrhQueue = [...prevState.rrhCohortQueue.slice(1), rrhMoveIns]
  const nextRrhOccupied = nextRrhQueue.reduce((a, b) => a + b, 0)

  // =========================================================================
  // 5. POST-ENTRY DIVERSION, SELF-RESOLUTION & TREATMENT GRADUATIONS
  // =========================================================================
  const postEntryDiversion = Math.round(totalDiversionResolutions * 0.48 * clamp(activePool / 6500, 0.25, 1.05))
  // Self-resolution depends heavily on Market Rent Index! Easier to self-resolve in an 82-rent city than a 120-rent city!
  const selfResRate = clamp(0.0245 * Math.pow(100 / marketRentIndex, 0.85), 0.013, 0.039)
  const naturalSelfRes = Math.round(activePool * selfResRate)
  const shelterTurnoverPush =
    policies.shelterStayPolicy === '90day-engaged'
      ? Math.round(12 * engagementScale)
      : policies.shelterStayPolicy === '90day-strict'
      ? Math.round(7 * engagementScale)
      : 0
  const postEntryDiversionAndSelfRes = postEntryDiversion + naturalSelfRes + shelterTurnoverPush

  // Behavioral Health / SUD Residential Treatment Capacity & Graduations
  const treatmentCapacity = Math.round(((policies.recoveryTreatmentM * 1e6 * 0.65) / 56000) * effectiveDelivery)
  const careCourtBeds = Math.round((clamp(policies.careCourtLevel, 0, 100) / 100) * 480)
  const treatmentOccupied = Math.round(treatmentCapacity * 0.9 + careCourtBeds * 0.85)
  const treatmentGraduations = Math.round((treatmentCapacity * 0.038 + careCourtBeds * 0.02) * clamp(activePool / 5000, 0.3, 1.0))

  // =========================================================================
  // 6. OPIOID OVERDOSES, PSH MORTALITY & STREET EXPOSURE DEATHS
  // =========================================================================
  // Empirical SF calibration:
  // - Expanded MAT (buprenorphine) + street naloxone drove SF's real 20–32% fentanyl death drop
  // - 26% of all SF OD deaths happen inside PSH; voluntary sober/recovery PSH + wellness checks cut PSH mortality
  const matNorm = clamp(policies.matBudgetM / 28, 0, 3.2) // 1.0 at $28M baseline
  const matProtection = 0.42 + 0.58 * Math.exp(-0.55 * (matNorm - 1)) // <1 when matBudget > $28M, >1 if cut!
  const careCourtProtection = 1 - (clamp(policies.careCourtLevel, 0, 100) / 100) * 0.16
  const sweepsOdSpike = policies.streetRvPolicy === 'sweeps' ? 1.14 : 1.0 // Displacement disrupts MAT & solitary use

  const streetOdBase = (prevState.unsheltered / 3400) * 16.5 + (prevState.sheltered / 4573) * 2.6
  const streetOverdoseDeaths = Math.max(
    1,
    Math.round(streetOdBase * prevState.fentanylIndex * clamp(matProtection, 0.34, 1.65) * careCourtProtection * sweepsOdSpike),
  )

  const soberAndWellnessProtection = clamp(
    1.0 - (recoverySupportNorm - 0.6) * 0.32 - mods.soberPshShareBonus - (policies.contractAccountability === 'performance-mypp' ? 0.12 : 0),
    0.35,
    1.35,
  )
  const pshOverdoseDeaths = Math.max(
    1,
    Math.round((nextPshOccupied / 9950) * 8.0 * prevState.fentanylIndex * clamp(matProtection, 0.42, 1.5) * soberAndWellnessProtection),
  )
  const totalOverdoseDeaths = streetOverdoseDeaths + pshOverdoseDeaths
  const coronerHoldUnits = Math.max(2, Math.round(pshOverdoseDeaths * 2.4 * (1.15 - opsNorm * 0.45)))

  // Non-OD Exposure & Chronic Health Mortality (concentrated among unsheltered, higher in winter)
  const winterMult = seasonWinter ? 1.22 : 0.92
  const exposureHealthDeaths = Math.max(
    1,
    Math.round((prevState.unsheltered / 3400) * 8.6 * winterMult * careCourtProtection),
  )

  // =========================================================================
  // 7. SHELTER ALLOCATION vs. UNSHELTERED STREETS & RVs
  // =========================================================================
  const totalPositiveOutflow = totalHousingMoveIns + postEntryDiversionAndSelfRes + treatmentGraduations
  const totalDeathsFromHomeless = streetOverdoseDeaths + exposureHealthDeaths

  const nextTotalHomeless = Math.max(
    150,
    Math.round(prevState.unsheltered + prevState.sheltered + totalInflowToHomeless - totalPositiveOutflow - totalDeathsFromHomeless),
  )

  // Blended Shelter Cost per Bed (Congregate $38.9k vs Non-Congregate/Cabins $61.5k + Safe Parking if active)
  const nonCongShare = clamp(policies.nonCongregateShare, 0, 100) / 100
  const safeParkingSlice = policies.streetRvPolicy === 'safe-parking' ? 0.12 : 0
  const blendedShelterBedCost =
    UNIT_COSTS.shelterCongregate * (1 - nonCongShare - safeParkingSlice) +
    UNIT_COSTS.shelterNonCongregate * nonCongShare +
    UNIT_COSTS.safeParkingSpace * safeParkingSlice

  // Includes ~$34M/yr in non-HSH partner shelter beds (HSA/VA/DPH) so $204M HSH baseline sustains ~4,573 sheltered PIT
  const totalShelterBeds = Math.round((((policies.shelterBudgetM + 34) * 1e6) / blendedShelterBedCost) * fiscalDeliveryFactor)
  // Operational occupancy: higher non-congregate share + opsVacancyBlitz fixes the "60% 3-day waitlist timeout" gap!
  const shelterAcceptanceRate = clamp(
    0.87 + nonCongShare * 0.08 + opsNorm * 0.04 - (policies.shelterStayPolicy === '90day-strict' ? 0.04 : 0),
    0.78,
    0.97,
  )
  const maxOccupiedShelter = Math.round(totalShelterBeds * shelterAcceptanceRate)

  const sheltered = Math.min(nextTotalHomeless, maxOccupiedShelter)
  const unsheltered = Math.max(0, nextTotalHomeless - sheltered)

  // Track RV / Large Vehicle count & Family Unsheltered count
  let vehicleDelta = (unsheltered / 3400 - 1) * 3.5 + (undocumentedUnmetInflow - 24) * 0.12
  if (policies.streetRvPolicy === 'buyback-housing') vehicleDelta -= 14
  else if (policies.streetRvPolicy === 'safe-parking') vehicleDelta -= 3
  else if (policies.streetRvPolicy === 'sweeps') vehicleDelta -= 5 // Towed, though families often pushed to sidewalks
  const vehicleHouseholds = clamp(Math.round(prevState.vehicleHouseholds + vehicleDelta), 12, 650)

  const familyUnsheltered = clamp(
    Math.round((unsheltered * 0.11 + undocumentedUnmetInflow * 2.4) * (1 - nonCongShare * 0.28)),
    10,
    Math.round(unsheltered * 0.35),
  )

  const inflowLotteryOddsPct = clamp(
    Math.round((totalHousingMoveIns / Math.max(1, totalInflowToHomeless)) * 100),
    0,
    100,
  )

  // =========================================================================
  // 8. PUBLIC TRUST & POLITICAL DYNAMICS
  // =========================================================================
  const trustDrivers = []
  let trustTarget = 56

  // 1. Visible street encampments & RVs
  const unshelteredRatio = unsheltered / 3400
  trustTarget += clamp((1 - unshelteredRatio) * 26, -24, 24)
  if (unsheltered < 2400) trustDrivers.push('Declining street homelessness (+)')
  else if (unsheltered > 4100) trustDrivers.push('Rising street encampments (-)')

  // 2. Overdose crisis
  const odRatio = totalOverdoseDeaths / 27
  trustTarget += clamp((1 - odRatio) * 14, -15, 13)
  if (totalOverdoseDeaths <= 18) trustDrivers.push('Lives saved from overdose (+)')
  else if (totalOverdoseDeaths >= 33) trustDrivers.push('Mounting overdose toll (-)')

  // 3. Housing affordability
  trustTarget += clamp((100 - marketRentIndex) * 0.38, -12, 12)
  if (marketRentIndex <= 92) trustDrivers.push('Easing citywide rents (+)')
  else if (marketRentIndex >= 109) trustDrivers.push('Worsening rent squeeze (-)')

  // 4. Tax burden & fiscal health
  if (policies.taxLevel > PEAK_TAX_LEVEL + 4) {
    trustTarget -= (policies.taxLevel - PEAK_TAX_LEVEL) * 0.42
    trustDrivers.push('Employer tax flight (-)')
  }
  if (!prevState.sandboxUnlimited && nextReserveM < -25) {
    trustTarget -= clamp(Math.abs(nextReserveM + 25) * 0.12, 0, 18)
    trustDrivers.push('Structural budget deficit (-)')
  }

  // 5. Sweeps vs shelter availability & NIMBY / Regional friction
  if (policies.streetRvPolicy === 'sweeps') {
    if (unsheltered > 2800 && sheltered >= maxOccupiedShelter * 0.95) {
      // Short-term enforcement optics canceled out by displacement & court challenges when shelters are full
      trustTarget -= 4
      trustDrivers.push('Sweeps without open shelter beds (-)')
    } else {
      trustTarget += 2
    }
  }
  if (policies.zoningReform >= 68 && nextMonth <= 24) {
    trustTarget -= 5
    trustDrivers.push('Early NIMBY zoning pushback (-)')
  }
  if (mods.nimbyBacklashMonths > 0) trustTarget -= 4
  if (mods.regionalFrictionMonths > 0) trustTarget -= 3
  if (policies.contractAccountability === 'performance-mypp') {
    trustTarget += 4
    trustDrivers.push('Performance-based CBO audits (+)')
  }

  const publicTrust = clamp(prevState.publicTrust * 0.84 + clamp(trustTarget, 5, 98) * 0.16, 4, 98)

  const netHomelessChange = nextTotalHomeless - Math.round(prevState.unsheltered + prevState.sheltered)

  const nextState = {
    ...prevState,
    month: nextMonth,
    unsheltered,
    vehicleHouseholds,
    familyUnsheltered,
    sheltered,
    pshTotalUnits,
    pshAcquiredShare,
    pshOccupied: nextPshOccupied,
    pshVacancyRate,
    availableForReferral,
    coronerHoldUnits,
    medianMoveInDays,
    rrhOccupied: nextRrhOccupied,
    rrhCohortQueue: nextRrhQueue,
    shallowOccupied: nextShallowOccupied,
    treatmentOccupied,
    marketRentIndex,
    medianRentDollars,
    techBoomIndex,
    techBaseHealth,
    wealthInequalityIndex,
    privateHousingPipeline: nextPrivatePipeline,
    pshAcqPipeline: nextPshAcqPipeline,
    pshNewPipeline: nextPshNewPipeline,
    generalFundBaseM,
    propCRevenueM,
    federalStateGrantsM,
    calAimRevenueM,
    propCReserveM: nextReserveM,
    annualRevenueM,
    annualSpendM,
    annualBalanceM,
    emergencyCivicSavingsM: prevState.emergencyCivicSavingsM + annualEmergencyCivicOffsetM / 12,
    publicTrust,
    trustDrivers: trustDrivers.slice(0, 3),
    providerScandalRisk,
    modifiers: mods,
    lastFlows: {
      grossCrisisPressure,
      preventedByErap,
      divertedAtFrontDoor,
      newFirstTimeHomeless,
      returnedFromRrh,
      returnedFromPsh,
      undocumentedUnmetInflow,
      totalInflowToHomeless,
      pshMoveIns,
      shallowMoveIns,
      rrhMoveIns,
      totalHousingMoveIns,
      postEntryDiversionAndSelfRes,
      treatmentGraduations,
      totalPositiveOutflow,
      streetOverdoseDeaths,
      pshOverdoseDeaths,
      totalOverdoseDeaths,
      exposureHealthDeaths,
      netHomelessChange,
      inflowLotteryOddsPct,
    },
    totals: {
      monthsElapsed: nextMonth,
      peopleHoused: prevState.totals.peopleHoused + totalHousingMoveIns,
      inflowsPrevented: prevState.totals.inflowsPrevented + preventedByErap,
      divertedOrReunified: prevState.totals.divertedOrReunified + divertedAtFrontDoor + postEntryDiversion,
      selfResolved: prevState.totals.selfResolved + naturalSelfRes,
      returnedToHomelessness: prevState.totals.returnedToHomelessness + returnedFromRrh + returnedFromPsh,
      overdoseDeaths: prevState.totals.overdoseDeaths + totalOverdoseDeaths,
      pshOverdoseDeaths: prevState.totals.pshOverdoseDeaths + pshOverdoseDeaths,
      exposureDeaths: prevState.totals.exposureDeaths + exposureHealthDeaths,
      totalSpendM: prevState.totals.totalSpendM + annualSpendM / 12,
      newMarketUnitsBuilt: prevState.totals.newMarketUnitsBuilt + completedMarketUnits,
      newPshUnitsAdded: prevState.totals.newPshUnitsAdded + newPermanentPublicUnits,
    },
  }

  nextState.history = [...prevState.history, snapshotHistoryPoint(nextState, counterfactualState)]
  return nextState
}
