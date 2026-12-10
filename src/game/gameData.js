// Scenarios, Authentic SF / HOC Policy Dilemmas, Dynamic News Ticker & Policy Desk Metadata
import { DEFAULT_POLICIES, PEAK_TAX_LEVEL, clamp } from './simEngine.js'

export const INTRO_STATEMENT =
  'Homelessness is not a game. It is a tragedy. But there is a long history of games helping people understand policies and their implications. I grew up playing SimCity as a kid, and it opened my eyes to public policy in a way I had never considered before. So with that context, and with deep humility that no game could ever capture all of the nuances of public policy around homelessness, here is a game to manage Homeless policy.'

export const SCENARIOS = [
  {
    id: 'sf-2026',
    name: 'San Francisco Baseline',
    subtitle: '7,973 homeless · $835M budget · 8.3% PSH vacancy · 166-day move-in lag',
    badge: 'Recommended · Empirical Baseline',
    description:
      'Step in as all of government at San Francisco’s real 2026 starting point: steady monthly inflow outpaces exits, median rents sit above $3,180, fentanyl claims over 300 unhoused & PSH lives a year, and 1,000+ PSH units sit offline or stuck in paperwork.',
    policies: {},
    state: {},
  },
  {
    id: 'musical-chairs',
    name: 'Musical Chairs Boomtown',
    subtitle: 'AI & tech boom · surging rents · Prop C windfall + inequality squeeze',
    badge: 'Colburn & Aldern Challenge',
    description:
      'A new tech hiring wave floods the city with high salaries and Prop C tax receipts — while a 5.7-to-1 jobs-to-housing imbalance sends rents and evictions soaring. Can you reform the built environment before the inflow faucet overwhelms every shelter?',
    policies: {
      zoningReform: 15,
      taxLevel: 38,
    },
    state: {
      marketRentIndex: 108,
      medianRentDollars: 3435,
      techBoomIndex: 1.22,
      wealthInequalityIndex: 82,
      propCReserveM: 135,
    },
  },
  {
    id: 'fentanyl-storm',
    name: 'Fentanyl & Acuity Crisis',
    subtitle: 'Potent synthetic wave · 26% of ODs inside PSH · high street chronicity',
    badge: 'Public Health Emergency',
    description:
      'Ultra-cheap street fentanyl drives record overdose mortality on sidewalks and inside single-room PSH hotels alike, putting dozens of units on Coroner hold and testing the fault line between Housing First and recovery mandates.',
    policies: {
      matBudgetM: 20,
      recoveryTreatmentM: 26,
    },
    state: {
      fentanylIndex: 1.32,
      unsheltered: 3850,
      coronerHoldUnits: 34,
      publicTrust: 46,
    },
  },
  {
    id: 'fiscal-cliff',
    name: 'Federal Cliff & Tech Downturn',
    subtitle: 'Shrinking revenues · HUD Tier 2 cuts · do more with every dollar',
    badge: 'Hard Mode · Austerity',
    description:
      'Remote work hollows out commercial tax receipts just as federal housing renewals and state HHAP grants dry up. Survive the fiscal squeeze through operational reform, upstream diversion, and cost-effective shallow subsidies.',
    policies: {
      housingBudgetM: 390,
      shelterBudgetM: 185,
    },
    state: {
      techBoomIndex: 0.82,
      propCReserveM: 28,
      modifiers: {
        federalGrantDeltaM: -24,
        stateHousingFirstPenaltyM: 0,
        soberPshShareBonus: 0,
        pshEvictionRiskMod: 1.0,
        rrhCliffMitigation: 0,
        nimbyBacklashMonths: 0,
        regionalFrictionMonths: 0,
        calAimMultiplier: 0.85,
        cboWageStabilized: false,
      },
    },
  },
  {
    id: 'sandbox',
    name: 'Civic Policy Lab (Sandbox)',
    subtitle: 'Unconstrained fiscal budget · test pure system & housing physics',
    badge: 'Sandbox Mode',
    description:
      'Remove municipal budget constraints to freely test how stay length, zoning lag, move-in bureaucracy, Rapid Rehousing cliffs, and harm-reduction levers interact over a decade.',
    sandboxUnlimited: true,
    policies: {},
    state: {
      propCReserveM: 250,
    },
  },
]

// 5 Organized "All of Government" Policy Desks
export const POLICY_DESKS = [
  {
    id: 'housing',
    shortLabel: 'Housing & Subsidies',
    title: 'Housing Portfolio & Subsidy Architecture',
    subtitle:
      'Balance permanent wraparound PSH against faster, lower-cost Shallow Subsidies and time-limited Rapid Rehousing.',
    modelTouchpoint: 'Cumulative Cost of Housing & Housing Cost Calculator',
  },
  {
    id: 'built',
    shortLabel: 'Built Env. & Prevention',
    title: 'Built Environment, Rents & Upstream Prevention',
    subtitle:
      'Turn down the structural inflow faucet by building abundant housing and catching families before eviction.',
    modelTouchpoint: 'Homelessness is a Housing Problem (Colburn & Aldern)',
  },
  {
    id: 'streets',
    shortLabel: 'Shelter, RVs & Immigration',
    title: 'Shelter System, Large Vehicles & Sanctuary Safety Net',
    subtitle:
      'Manage nightly shelter capacity, 90-day stay rules, RV communities, street outreach, and undocumented access.',
    modelTouchpoint: 'SF Controller Shelter Audit & HOC Vehicle Data',
  },
  {
    id: 'health',
    shortLabel: 'Opioids & Behavioral Care',
    title: 'Opioid Crisis, Recovery Housing & Acute Care',
    subtitle:
      'Prevent street and PSH overdose deaths with low-barrier MAT, recovery-oriented housing, and intensive care.',
    modelTouchpoint: 'Medical Examiner PSH Mortality & Breaking the Cycle',
  },
  {
    id: 'governance',
    shortLabel: 'Taxes, Tech & Bureaucracy',
    title: 'Tax Policy, Tech Economy & Operational Reform',
    subtitle:
      'Set progressive tax rates relative to the mobile-tax-base peak (t*), clear PSH vacancies, and reform nonprofit contracts.',
    modelTouchpoint: 'Public Health Allocation Tradeoffs & HSH Provider List',
  },
]

// 12 Authentic Interactive Policy Dilemmas (triggered at specific months or conditions)
export const POLICY_DILEMMAS = [
  {
    id: 'dorsey-drug-free-psh',
    minMonth: 5,
    condition: () => true,
    category: 'Opioid Crisis & Housing Policy',
    headline: 'Coroner Report: 26% of City Overdose Deaths Occur Inside Supportive Housing',
    summary:
      'Medical Examiner data reveals more fatal overdoses happen inside Permanent Supportive Housing than on sidewalks or in shelters, while 15 PSH buildings generated 5,872 police calls last year. Lawmakers propose banning public funds for any new “drug-tolerant” PSH.',
    empiricalNote:
      'Real SF HOC / Medical Examiner finding (2024–2026): 26% of citywide OD deaths occurred in PSH, sparking the Dorsey “Drug-Free PSH” debate vs. the SF Marin Medical Society (SFMMS) voluntary sober-housing & MAT compromise.',
    choices: [
      {
        id: 'sfmms-compromise',
        label: 'Adopt Medical Society Compromise (Voluntary Recovery PSH + MAT)',
        impactTag: '+$10M recovery · −PSH overdoses · keeps State grants',
        description:
          'Dedicate 20% of new PSH to voluntary recovery/sober floors, protect buprenorphine (MAT), and bar relapse evictions unless residential treatment is offered.',
        apply: (state, policies) => ({
          policies: { ...policies, recoveryTreatmentM: clamp(policies.recoveryTreatmentM + 10, 0, 140) },
          state: {
            ...state,
            publicTrust: clamp(state.publicTrust + 4, 0, 100),
            modifiers: { ...state.modifiers, soberPshShareBonus: state.modifiers.soberPshShareBonus + 0.16 },
          },
        }),
      },
      {
        id: 'strict-drug-free',
        label: 'Mandate Zero-Tolerance Drug-Free Rules Across PSH',
        impactTag: '+Voter approval now · −$18M State Housing First funds · +Evictions',
        description:
          'Enforce strict abstinence leases. Popular with frustrated voters, but forfeits California Housing First grants and increases tenant evictions back to the street.',
        apply: (state, policies) => ({
          policies,
          state: {
            ...state,
            publicTrust: clamp(state.publicTrust + 5, 0, 100),
            modifiers: {
              ...state.modifiers,
              stateHousingFirstPenaltyM: state.modifiers.stateHousingFirstPenaltyM + 18,
              pshEvictionRiskMod: state.modifiers.pshEvictionRiskMod * 1.45,
              soberPshShareBonus: state.modifiers.soberPshShareBonus + 0.08,
            },
          },
        }),
      },
      {
        id: 'status-quo-harm-reduction',
        label: 'Keep Pure Low-Barrier Harm Reduction Status Quo',
        impactTag: 'Preserves grants · +$6M naloxone · neighborhood anger lingers',
        description:
          'Reject sobriety tiers to keep barriers low for active users, adding peer wellness checks and naloxone inside SRO corridors.',
        apply: (state, policies) => ({
          policies: { ...policies, matBudgetM: clamp(policies.matBudgetM + 6, 0, 120) },
          state: {
            ...state,
            publicTrust: clamp(state.publicTrust - 3, 0, 100),
          },
        }),
      },
    ],
  },
  {
    id: 'controller-rrh-audit',
    minMonth: 13,
    condition: () => true,
    category: 'Subsidy Architecture Audit',
    headline: 'Controller Audit: 49% of Rapid Rehousing Households Return to Homelessness',
    summary:
      'A landmark audit of 1,328 Rapid Rehousing households finds 88% moved into apartments within 3 months — yet once 21-month subsidies expired, 49% became homeless again (57% of single adults and 62% of high-acuity clients).',
    empiricalNote:
      'Real SF Controller Rapid Rehousing Assessment (Dec 2026): Time-limited full-market subsidies struggled when high-acuity adults hit SF market rents at month 21, whereas lower-cost 5-year Shallow Subsidies ($1,200/mo) sustained working/moderate-need households.',
    choices: [
      {
        id: 'pivot-shallow-bridge',
        label: 'Target RRH to Youth/Families & Bridge Graduates with Shallow Subsidies',
        impactTag: 'Cuts post-subsidy returns by ~15 pts · shifts mix to $14.2k/yr Shallow',
        description:
          'Reserve Rapid Rehousing for lower-acuity households and offer $1,200/mo 5-year Shallow Subsidies so tenants don’t fall off a rent cliff.',
        apply: (state, policies) => ({
          policies: {
            ...policies,
            shallowSharePct: clamp(policies.shallowSharePct + 12, 0, 50),
            rrhSharePct: clamp(policies.rrhSharePct - 8, 5, 50),
          },
          state: {
            ...state,
            publicTrust: clamp(state.publicTrust + 3, 0, 100),
            modifiers: { ...state.modifiers, rrhCliffMitigation: state.modifiers.rrhCliffMitigation + 0.14 },
          },
        }),
      },
      {
        id: 'convert-rrh-to-psh',
        label: 'Fold Rapid Rehousing Slots into Permanent Supportive Housing',
        impactTag: 'High retention · fewer annual placements (“Lottery” trade-off)',
        description:
          'Convert temporary slots into permanent subsidies. Protects existing enrollees, though fewer newcomers get housed each month.',
        apply: (state, policies) => ({
          policies: {
            ...policies,
            rrhSharePct: clamp(policies.rrhSharePct - 12, 4, 50),
          },
          state: {
            ...state,
            modifiers: { ...state.modifiers, rrhCliffMitigation: state.modifiers.rrhCliffMitigation + 0.08 },
          },
        }),
      },
      {
        id: 'keep-high-volume-rrh',
        label: 'Keep High-Volume Rapid Rehousing for Fast Street Clearance',
        impactTag: 'Fast near-term move-ins · ongoing 21-month return wave',
        description:
          'Accept the 49% return rate as the price of moving people off sidewalks quickly without permanent liabilities.',
        apply: (state, policies) => ({
          policies: { ...policies, rrhSharePct: clamp(policies.rrhSharePct + 6, 0, 50) },
          state: {
            ...state,
            publicTrust: clamp(state.publicTrust - 2, 0, 100),
          },
        }),
      },
    ],
  },
  {
    id: 'rv-buyback-dilemma',
    minMonth: 20,
    condition: (state) => state.vehicleHouseholds >= 120,
    category: 'Streets, Families & Built Environment',
    headline: '250+ Occupied RVs Spark Neighborhood & Family Shelter Showdown',
    summary:
      'Hundreds of large vehicles — many housing working and undocumented families with children under 5 — line Lake Merced and Bayview corridors. Pure “refuge permits” housed just 4 households in four months, while neighbors demand parking enforcement.',
    empiricalNote:
      'Real SF HOC Large Vehicle Program data (Oct 2025–Nov 2026): Pairing cash vehicle buybacks + dedicated housing subsidies + tow enforcement housed 262 households and retired 190 RVs, though 37% leased up in neighboring Daly City.',
    choices: [
      {
        id: 'buyback-housing-combo',
        label: 'Launch Cash RV Buybacks + Dedicated Subsidies + Tow Enforcement',
        impactTag: '−14 RVs/mo · houses families fast · mild regional pushback',
        description:
          'Offer cash buybacks for aging RVs paired with immediate housing vouchers, enforcing tows only after offers are made.',
        apply: (state, policies) => ({
          policies: { ...policies, streetRvPolicy: 'buyback-housing' },
          state: {
            ...state,
            vehicleHouseholds: Math.max(20, state.vehicleHouseholds - 45),
            unsheltered: Math.max(0, state.unsheltered - 85),
            publicTrust: clamp(state.publicTrust + 4, 0, 100),
            modifiers: { ...state.modifiers, regionalFrictionMonths: 8 },
          },
        }),
      },
      {
        id: 'safe-parking-sites',
        label: 'Open City-Operated Safe Parking Triage Lots ($92k–$140k/space)',
        impactTag: 'Stabilizes families · very high per-space cost · slow exits',
        description:
          'Lease paved lots with hookups, security, and case managers. Humane and orderly, but costs more per RV space than two apartments.',
        apply: (state, policies) => ({
          policies: {
            ...policies,
            streetRvPolicy: 'safe-parking',
            shelterBudgetM: clamp(policies.shelterBudgetM + 12, 80, 450),
          },
          state,
        }),
      },
      {
        id: 'tow-and-sweep',
        label: 'Enforce Immediate 2-Hour Parking Bans & Towing',
        impactTag: 'Clears streets fast · pushes families onto sidewalks · slows move-ins',
        description:
          'Tow unpermitted RVs without dedicated subsidies. Clears corridors quickly, but scatters families and destroys vital ID paperwork.',
        apply: (state, policies) => ({
          policies: { ...policies, streetRvPolicy: 'sweeps' },
          state: {
            ...state,
            vehicleHouseholds: Math.max(15, state.vehicleHouseholds - 60),
            publicTrust: clamp(state.publicTrust - 3, 0, 100),
          },
        }),
      },
    ],
  },
  {
    id: 'federal-coc-medi-cal-cliff',
    minMonth: 28,
    condition: () => true,
    category: 'Federal Funding & Immigration Shock',
    headline: 'Federal Shock: HUD Slashes Tier 1 Housing Renewals & Medi-Cal Drops 30%',
    summary:
      'Washington cuts protected Continuum of Care renewals from 90% to 60% ($22M of PSH at risk) while federal eligibility rollbacks strip Medi-Cal from 30% of enrollees — hitting CalAIM revenue and barring undocumented families from federal safety nets.',
    empiricalNote:
      'Real FY2026 HUD NOFO Tier 1/2 split ($22M SF PSH exposed) & HSH July 2027 projection of up to a 30% Medi-Cal enrollment drop affecting CalAIM and mixed-status households.',
    choices: [
      {
        id: 'prop-c-reserve-bridge',
        label: 'Tap Prop C Reserve ($28M) & Expand Local Sanctuary Subsidies',
        impactTag: '−$28M Reserve · zero evictions · shields mixed-status families',
        description:
          'Use local reserves to rescue threatened PSH leases and fund non-federal prevention aid so mixed-status families aren’t pushed onto sidewalks.',
        apply: (state, policies) => ({
          policies: { ...policies, sanctuarySafetyNet: clamp(policies.sanctuarySafetyNet + 20, 0, 100) },
          state: {
            ...state,
            propCReserveM: state.propCReserveM - 28,
            publicTrust: clamp(state.publicTrust + 3, 0, 100),
            modifiers: { ...state.modifiers, federalGrantDeltaM: state.modifiers.federalGrantDeltaM - 8, calAimMultiplier: 0.82 },
          },
        }),
      },
      {
        id: 'comply-federal-mandates',
        label: 'Adopt Federal Work & Treatment Rules to Win Tier 2 Grants',
        impactTag: 'Saves federal $22M · −$12M State Housing First clash · −Trust',
        description:
          'Rewrite program rules to match Washington’s scoring rubric, preserving HUD dollars but triggering California Housing First penalties and legal battles.',
        apply: (state, policies) => ({
          policies,
          state: {
            ...state,
            publicTrust: clamp(state.publicTrust - 4, 0, 100),
            modifiers: {
              ...state.modifiers,
              stateHousingFirstPenaltyM: state.modifiers.stateHousingFirstPenaltyM + 12,
              pshEvictionRiskMod: state.modifiers.pshEvictionRiskMod * 1.2,
              calAimMultiplier: 0.75,
            },
          },
        }),
      },
      {
        id: 'absorb-federal-cuts',
        label: 'Absorb the $22M Federal Cut & Tighten Local Eligibility',
        impactTag: 'Protects Reserve · −$22M/yr grant base · higher family inflow',
        description:
          'Preserve local reserves by letting expiring federal vouchers wind down through attrition and limiting local backfills.',
        apply: (state, policies) => ({
          policies,
          state: {
            ...state,
            unsheltered: state.unsheltered + 140,
            modifiers: { ...state.modifiers, federalGrantDeltaM: state.modifiers.federalGrantDeltaM - 22, calAimMultiplier: 0.72 },
          },
        }),
      },
    ],
  },
  {
    id: 'homerise-cbo-accountability',
    minMonth: 36,
    condition: () => true,
    category: 'Nonprofit Governance & Procurement',
    headline: 'Civil Grand Jury: $542M Across 75 Nonprofits With Sole-Source Contracts & Missing Metrics',
    summary:
      'Auditors uncover missed wellness checks, offline elevators, and fiscal chaos at a major PSH nonprofit — alongside sole-source Admin Code 21B renewals that list “targets” with zero historical actuals. Meanwhile, frontline caseworkers earn poverty wages.',
    empiricalNote:
      'Real June 2026 SF Civil Grand Jury report ("At Scale, At Risk"), HomeRise contract termination ($39M), MYPP Social Finance procurement reform, and the $14.8M CBO Wage Stabilization debate.',
    choices: [
      {
        id: 'enact-performance-mypp',
        label: 'Enact Performance-Based MYPP + $14.8M Frontline Wage Stabilization',
        impactTag: '+14% placement efficiency · +retention · +$14.8M/yr CBO wages',
        description:
          'End rubber-stamp renewals, tie pay to acuity-adjusted housing retention (penalizing “creaming”), and fund living wages to stop caseworker turnover.',
        apply: (state, policies) => ({
          policies: { ...policies, contractAccountability: 'performance-mypp', opsVacancyBlitz: clamp(policies.opsVacancyBlitz + 15, 0, 100) },
          state: {
            ...state,
            publicTrust: clamp(state.publicTrust + 6, 0, 100),
          },
        }),
      },
      {
        id: 'strict-defund-audit',
        label: 'Terminate Failing Operators Immediately & Slash Overhead Caps',
        impactTag: '+Public applause · short-term transfer chaos · no new spend',
        description:
          'Cancel underperforming contracts on 60 days’ notice and freeze indirect rates. Punishes bad actors, though emergency building transfers briefly slow move-ins.',
        apply: (state, policies) => ({
          policies: { ...policies, contractAccountability: 'strict-audit-cuts' },
          state: {
            ...state,
            medianMoveInDays: state.medianMoveInDays + 18,
            publicTrust: clamp(state.publicTrust + 3, 0, 100),
          },
        }),
      },
      {
        id: 'extend-21b-continuity',
        label: 'Grant Emergency 21B Bridge Extensions to Avoid Tenant Disruption',
        impactTag: 'Zero transition shock · chronic vacancies & public skepticism persist',
        description:
          'Keep existing operators in place while requesting quarterly corrective plans, avoiding tumultuous building handovers.',
        apply: (state, policies) => ({
          policies: { ...policies, contractAccountability: 'legacy-21b' },
          state: {
            ...state,
            publicTrust: clamp(state.publicTrust - 5, 0, 100),
          },
        }),
      },
    ],
  },
  {
    id: 'nimby-zoning-lawsuit',
    minMonth: 45,
    condition: () => true,
    category: 'Built Environment & Land Use',
    headline: 'Historic & Neighborhood Coalition Threatens Ballot Measure Against Infill Housing',
    summary:
      'Homeowner groups and preservationists rally at City Hall against 6-to-8 story transit apartments, micro-units, and SRO replacements — warning of shadows and neighborhood change just as the state threatens builder’s-remedy intervention.',
    empiricalNote:
      'Colburn & Aldern ("Homelessness is a Housing Problem"): Cities with low rental vacancy and inelastic housing supply experience 3–5× higher homelessness regardless of poverty or mental health rates.',
    choices: [
      {
        id: 'citywide-by-right-surge',
        label: 'Pass Citywide By-Right Density, Single-Stair & SRO Legalization',
        impactTag: 'Surges housing pipeline · bends rents down in ~18 mos · −6 Trust now',
        description:
          'Eliminate discretionary permitting delays citywide and legalize affordable SRO/micro-apartments. Absorbs fierce short-term NIMBY heat to permanently lower future inflow.',
        apply: (state, policies) => ({
          policies: { ...policies, zoningReform: clamp(Math.max(policies.zoningReform + 28, 78), 0, 100) },
          state: {
            ...state,
            publicTrust: clamp(state.publicTrust - 6, 0, 100),
            modifiers: { ...state.modifiers, nimbyBacklashMonths: 10 },
          },
        }),
      },
      {
        id: 'commercial-downtown-conversion',
        label: 'Focus on Downtown Office-to-Housing Conversions + Social Housing Bond',
        impactTag: '+Zoning +14 · +$25M/yr Capital Bond · avoids neighborhood fight',
        description:
          'Convert half-empty downtown office towers and buy distressed hotels for PSH while leaving low-density neighborhoods untouched.',
        apply: (state, policies) => ({
          policies: {
            ...policies,
            zoningReform: clamp(policies.zoningReform + 14, 0, 100),
            capitalBondM: clamp(policies.capitalBondM + 25, 0, 200),
          },
          state: {
            ...state,
            publicTrust: clamp(state.publicTrust + 2, 0, 100),
          },
        }),
      },
      {
        id: 'appease-neighborhood-vetoes',
        label: 'Preserve Neighborhood Discretionary Review to Protect Coalition Peace',
        impactTag: '+4 Trust today · housing shortage & rent inflow worsen over time',
        description:
          'Back down from upzoning. Keeps peace with neighborhood associations today, while rising rents quietly push hundreds more low-income tenants into homelessness.',
        apply: (state, policies) => ({
          policies: { ...policies, zoningReform: clamp(policies.zoningReform - 12, 5, 100) },
          state: {
            ...state,
            publicTrust: clamp(state.publicTrust + 4, 0, 100),
          },
        }),
      },
    ],
  },
  {
    id: 'shelter-waitlist-90day',
    minMonth: 56,
    condition: () => true,
    category: 'Shelter Flow & Family Waitlist',
    headline: 'Waitlist Investigation: 60% of Adults Time Out in 3 Days; 224 Families Expire Waiting',
    summary:
      'Press reports reveal shelters sit 90% full with minimal turnover: 62% of adults lose bed offers because they lack a charged phone within a 3-day response window, while 224 families waited 124 days before being dropped for “inactivity.”',
    empiricalNote:
      'Real SF HOC FY26 shelter metrics & March 2027 90-day Shelter Engagement Policy debate: balancing bed turnover for waitlisted newcomers against street exits.',
    choices: [
      {
        id: 'engaged-90day-plus-cabins',
        label: 'Enact Engaged 90-Day Policy + Street Outreach Navigators + Family Rooms',
        impactTag: 'Higher bed turnover · fixes 3-day timeout · +$14M non-congregate',
        description:
          'Grant 90-day extensions to anyone engaged in a housing plan, deploy street navigators so waitlist offers connect, and add non-congregate family units.',
        apply: (state, policies) => ({
          policies: {
            ...policies,
            shelterStayPolicy: '90day-engaged',
            nonCongregateShare: clamp(policies.nonCongregateShare + 12, 0, 90),
            shelterBudgetM: clamp(policies.shelterBudgetM + 14, 80, 450),
            opsVacancyBlitz: clamp(policies.opsVacancyBlitz + 12, 0, 100),
          },
          state: {
            ...state,
            publicTrust: clamp(state.publicTrust + 4, 0, 100),
          },
        }),
      },
      {
        id: 'strict-90day-cutoff',
        label: 'Enforce Strict 90-Day Hard Cap & Revoke Extensions on Refusal',
        impactTag: 'Frees waitlist beds fast · pushes disconnected guests to sidewalks',
        description:
          'Mandate automatic exits at day 90 with zero extensions if a guest declines any bed or housing offer.',
        apply: (state, policies) => ({
          policies: { ...policies, shelterStayPolicy: '90day-strict' },
          state: {
            ...state,
            unsheltered: state.unsheltered + 90,
          },
        }),
      },
      {
        id: 'keep-unlimited-stays',
        label: 'Maintain Unlimited Shelter Stays Until Permanent Housing Opens',
        impactTag: 'Zero forced exits · waitlist remains clogged unless PSH churn rises',
        description:
          'Guarantee no one leaves shelter without an apartment key, pairing with a “Moving On” PSH step-down push to open permanent doors.',
        apply: (state, policies) => ({
          policies: {
            ...policies,
            shelterStayPolicy: 'unlimited',
            stepDownIntensity: clamp(policies.stepDownIntensity + 18, 0, 100),
          },
          state,
        }),
      },
    ],
  },
  {
    id: 'tech-ai-boom-bust-shock',
    minMonth: 70,
    condition: () => true,
    category: 'Tech Wealth, Inequality & Tax Policy',
    headline: 'AI Boom Reshapes Tax Base: Corporate Windfall Collides With Affordability Crunch',
    summary:
      'A wave of AI unicorn expansions lifts corporate gross receipts (+$65M one-time surplus), while luxury leasing bids up neighborhood rents. Business leaders warn against pushing taxes past the mobile-employer tipping point (t*), while advocates demand an eviction shield.',
    empiricalNote:
      'Mirrors SF Prop C (OCOH) corporate gross-receipts volatility (~44% of HSH budget) and the Laffer / mobile-tax-base tradeoff modeled on housing-sim.com.',
    choices: [
      {
        id: 'acquire-hotels-and-reserve',
        label: 'Buy Distressed Buildings for Permanent City-Owned PSH & Pad Reserves',
        impactTag: '+110 acquired PSH units ($20.5k/yr ops!) · +$30M Reserve',
        description:
          'Treat volatile tech receipts as one-time capital: acquire buildings outright to permanently slash annual operating costs in half vs. master leasing.',
        apply: (state, policies) => ({
          policies,
          state: {
            ...state,
            pshTotalUnits: state.pshTotalUnits + 110,
            pshAcquiredShare: clamp(state.pshAcquiredShare + 0.015, 0.25, 0.9),
            propCReserveM: state.propCReserveM + 30,
            publicTrust: clamp(state.publicTrust + 4, 0, 100),
          },
        }),
      },
      {
        id: 'surge-erap-and-shallow',
        label: 'Deploy Windfall Into Upstream ERAP Eviction Prevention & Shallow Aid',
        impactTag: '+$16M Prevention · +Shallow share · shields low-wage tenants',
        description:
          'Counteract tech-driven rent inflation directly at the bottom of the rental market before families lose their apartments.',
        apply: (state, policies) => ({
          policies: {
            ...policies,
            preventionBudgetM: clamp(policies.preventionBudgetM + 16, 0, 160),
            shallowSharePct: clamp(policies.shallowSharePct + 8, 0, 50),
          },
          state: {
            ...state,
            propCReserveM: state.propCReserveM + 15,
            publicTrust: clamp(state.publicTrust + 3, 0, 100),
          },
        }),
      },
      {
        id: 'hike-corporate-tax-aggressively',
        label: 'Enact Additional Corporate Surtax (+12 Tax Level)',
        impactTag: `Risk of crossing peak t* (${PEAK_TAX_LEVEL}) if already high`,
        description:
          'Capture more tech wealth permanently — raises ongoing revenue if you are well below t*, but risks headquarters flight if pushed past peak.',
        apply: (state, policies) => ({
          policies: { ...policies, taxLevel: clamp(policies.taxLevel + 12, 0, 100) },
          state: {
            ...state,
            propCReserveM: state.propCReserveM + 20,
          },
        }),
      },
    ],
  },
  {
    id: 'psh-clogged-drain-reform',
    minMonth: 86,
    condition: () => true,
    category: 'The Housing Lottery & Step-Down Reform',
    headline: 'Care Model Review: Thousands of Stabilized PSH Tenants Have Zero Step-Down Pathway',
    summary:
      'A joint Health & Housing clinical review finds hundreds of stabilized “Level 1” PSH residents no longer need $43,500/yr onsite clinical wraparound, yet remain locked in SRO units for 12+ years because stepping out means losing all rent support — while 450 “Level 4” acute street residents wait outside.',
    empiricalNote:
      'Directly reflects SF HSH’s 4-Tier Care Model ("Breaking the Cycle", March 2026) and housing-sim.com’s Cumulative Cost of Housing insight: doubling PSH turnover via voluntary step-downs doubles 10-year placements at $0 extra PSH build cost.',
    choices: [
      {
        id: 'launch-moving-on-ladder',
        label: 'Scale Voluntary “Moving On” Vouchers + Level-4 Intensive Subacute Care',
        impactTag: '+Step-Down churn · frees PSH for high-acuity · +CARE subacute',
        description:
          'Offer stabilized PSH tenants portable $1,200/mo Shallow Subsidies in standard apartments, freeing supportive SROs for high-acuity street residents.',
        apply: (state, policies) => ({
          policies: {
            ...policies,
            stepDownIntensity: clamp(policies.stepDownIntensity + 30, 0, 100),
            shallowSharePct: clamp(policies.shallowSharePct + 8, 0, 50),
            careCourtLevel: clamp(policies.careCourtLevel + 18, 0, 100),
          },
          state: {
            ...state,
            publicTrust: clamp(state.publicTrust + 5, 0, 100),
          },
        }),
      },
      {
        id: 'build-more-site-psh-only',
        label: 'Keep Lifetime PSH Tenancies & Issue $40M New Construction Bond',
        impactTag: '+$40M/yr Capital Bond · 20-mo construction wait · high cost',
        description:
          'Leave tenancies untouched and build our way out with new $600k/unit supportive buildings.',
        apply: (state, policies) => ({
          policies: { ...policies, capitalBondM: clamp(policies.capitalBondM + 40, 0, 200) },
          state,
        }),
      },
      {
        id: 'time-limit-all-psh',
        label: 'Impose Mandatory 5-Year Time Limits on All Supportive Housing',
        impactTag: 'High churn · triggers relapses & returns among disabled tenants',
        description:
          'Force exits at year 5 regardless of disability or clinical acuity — boosts raw turnover but sends vulnerable seniors and disabled adults back into crisis.',
        apply: (state, policies) => ({
          policies: { ...policies, stepDownIntensity: clamp(policies.stepDownIntensity + 35, 0, 100) },
          state: {
            ...state,
            publicTrust: clamp(state.publicTrust - 7, 0, 100),
            modifiers: { ...state.modifiers, pshEvictionRiskMod: state.modifiers.pshEvictionRiskMod * 1.55 },
          },
        }),
      },
    ],
  },
]

// Dynamic SimCity-style News Ticker Headlines reacting to live telemetry
export function generateLiveTickerItems(state, policies) {
  const items = []
  const f = state.lastFlows

  // 1. Inflow vs Outflow balance
  if (f.totalPositiveOutflow > f.totalInflowToHomeless + 25) {
    items.push({
      tone: 'good',
      tag: 'FLOW SHIFT',
      text: `Outflow (${f.totalPositiveOutflow}/mo) outpaces new homeless inflow (${f.totalInflowToHomeless}/mo) as placements and diversions gain traction.`,
    })
  } else if (f.totalInflowToHomeless > f.totalPositiveOutflow + 30) {
    items.push({
      tone: 'bad',
      tag: 'BATHTUB ALERT',
      text: `Monthly inflow (${f.totalInflowToHomeless}/mo) exceeds exits (${f.totalPositiveOutflow}/mo) — the bathtub is filling faster than it drains.`,
    })
  }

  // 2. Built environment & rent pressure
  const pipelineTotal = state.privateHousingPipeline.reduce((a, b) => a + b, 0)
  if (state.marketRentIndex <= 91) {
    items.push({
      tone: 'good',
      tag: 'HOUSING MARKET',
      text: `Median 1BR rent eases to $${state.medianRentDollars.toLocaleString()}/mo as ${pipelineTotal.toLocaleString()} permitted homes move through construction.`,
    })
  } else if (state.marketRentIndex >= 108) {
    items.push({
      tone: 'bad',
      tag: 'RENT SQUEEZE',
      text: `Median 1BR hits $${state.medianRentDollars.toLocaleString()}/mo (Rent Index ${state.marketRentIndex.toFixed(0)}) — tight vacancy accelerates eviction inflow.`,
    })
  } else if (policies.zoningReform >= 65) {
    items.push({
      tone: 'info',
      tag: 'BUILT ENV',
      text: `Tower cranes rise across transit corridors: ${pipelineTotal.toLocaleString()} infill & SRO units under construction (18-mo delivery pipeline).`,
    })
  }

  // 3. PSH Vacancy & Move-in bureaucracy
  if (state.medianMoveInDays >= 145) {
    items.push({
      tone: 'warn',
      tag: 'HOC WATCH',
      text: `PSH vacancy sits at ${state.pshVacancyRate.toFixed(1)}% with a ${Math.round(state.medianMoveInDays)}-day median move-in wait; only ${state.availableForReferral} units ready for referral.`,
    })
  } else if (state.medianMoveInDays <= 85) {
    items.push({
      tone: 'good',
      tag: 'OPS REFORM',
      text: `Paperwork & rehab blitz cuts PSH move-in time to ${Math.round(state.medianMoveInDays)} days and drops offline vacancy to ${state.pshVacancyRate.toFixed(1)}%.`,
    })
  }

  // 4. Opioid crisis & PSH mortality
  if (f.totalOverdoseDeaths >= 29) {
    items.push({
      tone: 'bad',
      tag: 'PUBLIC HEALTH',
      text: `Fentanyl claims ${f.totalOverdoseDeaths} unhoused & PSH lives this month (${state.coronerHoldUnits} PSH rooms on Coroner hold).`,
    })
  } else if (f.totalOverdoseDeaths <= 16) {
    items.push({
      tone: 'good',
      tag: 'LIVES SAVED',
      text: `Expanded buprenorphine (MAT) and recovery support cut monthly overdose deaths down to ${f.totalOverdoseDeaths}.`,
    })
  }

  // 5. Tax / Laffer / Fiscal Reserve
  if (policies.taxLevel > PEAK_TAX_LEVEL + 4) {
    items.push({
      tone: 'bad',
      tag: 'TAX BASE',
      text: `Tax rate sits above revenue peak (t*): employer relocations erode tax base health to ${Math.round(state.techBaseHealth * 100)}%.`,
    })
  } else if (!state.sandboxUnlimited && state.propCReserveM < 0) {
    items.push({
      tone: 'warn',
      tag: 'BUDGET DEFICIT',
      text: `Homelessness reserve is $${Math.abs(Math.round(state.propCReserveM))}M in deficit — Controller warns service delivery will slow without balance.`,
    })
  }

  // 6. Rapid Rehousing cliff or Undocumented gap
  if (f.returnedFromRrh >= 65) {
    items.push({
      tone: 'warn',
      tag: 'SUBSIDY CLIFF',
      text: `${f.returnedFromRrh} households returned to homelessness this month as 21-month Rapid Rehousing subsidies expired.`,
    })
  }
  if (f.undocumentedUnmetInflow >= 32) {
    items.push({
      tone: 'warn',
      tag: 'SAFETY NET',
      text: `${f.undocumentedUnmetInflow} mixed-status residents entered homelessness barred from federal HUD vouchers.`,
    })
  }

  // Always guarantee at least 2 informative items
  if (items.length < 2) {
    items.push({
      tone: 'info',
      tag: 'CIVIC PULSE',
      text: `Housing Lottery Odds: ${f.inflowLotteryOddsPct}% of newly homeless residents secure a housing subsidy slot at current turnover.`,
    })
  }

  return items.slice(0, 4)
}
