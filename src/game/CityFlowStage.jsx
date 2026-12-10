import React, { useState } from 'react'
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
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Compass,
  GitBranch,
  HeartPulse,
  Home,
  Layers,
  ShieldCheck,
  Tent,
  TrendingUp,
  Truck,
} from 'lucide-react'

const fmtNum = (n) => Math.round(n).toLocaleString('en-US')

const CityFlowStage = ({ state, counterfactualState, policies, theme, isPlaying, onSelectDesk }) => {
  const isLight = theme === 'light'
  const [stageTab, setStageTab] = useState('city') // 'city' | 'flows' | 'charts'
  const [chartMode, setChartMode] = useState('flows') // 'flows' | 'rents' | 'overdoses' | 'budget'
  const [hoveredZone, setHoveredZone] = useState(null)

  const f = state.lastFlows
  const totalHomeless = Math.round(state.unsheltered + state.sheltered)
  const cfTotal = counterfactualState
    ? Math.round(counterfactualState.unsheltered + counterfactualState.sheltered)
    : totalHomeless

  const pipelineMarket = state.privateHousingPipeline.reduce((a, b) => a + b, 0)
  const pipelinePublic =
    state.pshAcqPipeline.reduce((a, b) => a + b, 0) + state.pshNewPipeline.reduce((a, b) => a + b, 0)

  // Visual scaling for Living City SVG elements
  const craneCount = policies.zoningReform >= 72 ? 3 : policies.zoningReform >= 42 ? 2 : policies.zoningReform >= 24 ? 1 : 0
  const tentCount = Math.min(12, Math.max(1, Math.round((state.unsheltered / 3400) * 7)))
  const rvCount = Math.min(6, Math.max(1, Math.round((state.vehicleHouseholds / 259) * 3.5)))
  const cabinCount = Math.min(6, Math.max(1, Math.round((policies.nonCongregateShare / 100) * 6)))
  const pshOfflineWindows = Math.min(8, Math.max(1, Math.round((state.pshVacancyRate / 12) * 8)))
  const techGlowOpacity = Math.max(0.22, Math.min(0.95, state.techBaseHealth * state.techBoomIndex * 0.78))

  const chartColors = {
    grid: isLight ? '#e2e8f0' : '#1f2431',
    tick: isLight ? '#475569' : '#cbd5e1',
    unsheltered: isLight ? '#dc2626' : '#f87171',
    unshelteredFill: isLight ? 'rgba(220, 38, 38, 0.22)' : 'rgba(248, 113, 113, 0.24)',
    sheltered: isLight ? '#0284c7' : '#38bdf8',
    shelteredFill: isLight ? 'rgba(2, 132, 199, 0.2)' : 'rgba(56, 189, 248, 0.2)',
    cfLine: isLight ? '#ea580c' : '#fb923c',
    outflow: isLight ? '#0d9488' : '#2dd4bf',
    inflow: isLight ? '#dc2626' : '#f87171',
    rent: isLight ? '#7c3aed' : '#a78bfa',
    rev: isLight ? '#0b5c7a' : '#60a5fa',
    spend: isLight ? '#ea580c' : '#fb923c',
    tooltipBg: isLight ? '#ffffff' : '#0f1118',
    tooltipBorder: isLight ? '#cbd5e1' : '#2a3144',
    tooltipText: isLight ? '#15202b' : '#e9eef7',
  }

  const zones = {
    tech: {
      title: 'Tech & Corporate Tax Base',
      desk: 'governance',
      stat: `Prop C: $${Math.round(state.propCRevenueM)}M/yr · Base Health ${Math.round(state.techBaseHealth * 100)}%`,
      detail: 'Click to tune Tax Policy relative to the mobile-employer peak (t*) & contracting reforms.',
    },
    housingMarket: {
      title: 'Built Environment & Infill Pipeline',
      desk: 'built',
      stat: `Median 1BR: $${fmtNum(state.medianRentDollars)}/mo · ${fmtNum(pipelineMarket)} units building`,
      detail: 'Click to reform Zoning, legalize SROs/infill, and issue Social Housing Capital Bonds.',
    },
    prevention: {
      title: 'Upstream Prevention & Front-Door Diversion',
      desk: 'built',
      stat: `${fmtNum(f.preventedByErap + f.divertedAtFrontDoor)} people/mo kept out of homelessness`,
      detail: 'Click to adjust ERAP Eviction Shield & Problem Solving / Journey Home aid.',
    },
    streets: {
      title: 'Unsheltered Streets & RV Corridors',
      desk: 'streets',
      stat: `${fmtNum(state.unsheltered)} unsheltered · ${fmtNum(state.vehicleHouseholds)} occupied RVs`,
      detail: 'Click to manage RV Buybacks, Safe Parking, Outreach, and Sanctuary family access.',
    },
    shelter: {
      title: 'Navigation Centers & Cabin Shelters',
      desk: 'streets',
      stat: `${fmtNum(state.sheltered)} sheltered · ${policies.nonCongregateShare}% non-congregate`,
      detail: 'Click to expand Shelter capacity, non-congregate cabins, and 90-day stay rules.',
    },
    pshHealth: {
      title: 'Supportive Housing (PSH) & MAT Health Hub',
      desk: 'housing',
      stat: `${fmtNum(state.pshOccupied)} in PSH · ${state.pshVacancyRate.toFixed(1)}% offline · ${Math.round(state.medianMoveInDays)}d move-in`,
      detail: 'Click to adjust Housing Subsidies, Shallow/RRH mix, Step-Down churn, or Opioid care.',
    },
  }

  const activeZoneInfo = hoveredZone ? zones[hoveredZone] : null

  return (
    <section className="panel gm-stage-panel">
      <div className="gm-stage-header">
        <div>
          <div className="gm-stage-eyebrow">Civic Systems View · Click any district to open its policy desk</div>
          <h2 className="gm-stage-title">
            {stageTab === 'city'
              ? 'San Francisco Civic Panorama'
              : stageTab === 'flows'
              ? 'Monthly Inflow & Outflow Pipeline (“The Bathtub”)'
              : 'Historical Trajectory & Housing Lottery'}
          </h2>
        </div>

        <div className="hs-segmented" role="tablist" aria-label="Visualization mode">
          <button
            type="button"
            role="tab"
            aria-selected={stageTab === 'city'}
            className={`hs-seg-btn ${stageTab === 'city' ? 'active' : ''}`}
            onClick={() => setStageTab('city')}
          >
            <Compass size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
            Living City
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={stageTab === 'flows'}
            className={`hs-seg-btn ${stageTab === 'flows' ? 'active' : ''}`}
            onClick={() => setStageTab('flows')}
          >
            <GitBranch size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
            Bathtub Flows
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={stageTab === 'charts'}
            className={`hs-seg-btn ${stageTab === 'charts' ? 'active' : ''}`}
            onClick={() => setStageTab('charts')}
          >
            <TrendingUp size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
            Charts &amp; Lottery
          </button>
        </div>
      </div>

      {/* ===================================================================
          TAB 1: LIVING CITY PANORAMA (Interactive SimCity-Inspired SVG)
          =================================================================== */}
      {stageTab === 'city' && (
        <div className="gm-city-wrap">
          <div className={`gm-city-canvas ${isPlaying ? 'is-playing' : ''}`}>
            <svg
              viewBox="0 0 920 345"
              className="gm-city-svg"
              role="img"
              aria-label="Interactive San Francisco policy cityscape showing downtown tax base, housing cranes, prevention shield, unsheltered tents and RVs, shelters, and supportive housing"
            >
              <defs>
                <linearGradient id="gmSky" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={isLight ? '#dbeafe' : '#0b1324'} />
                  <stop offset="68%" stopColor={isLight ? '#f1f5f9' : '#131c31'} />
                  <stop offset="100%" stopColor={isLight ? '#e2e8f0' : '#192236'} />
                </linearGradient>
                <linearGradient id="gmBay" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor={isLight ? '#bae6fd' : '#0c2d48'} />
                  <stop offset="100%" stopColor={isLight ? '#7dd3fc' : '#144266'} />
                </linearGradient>
                <linearGradient id="gmTower" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={isLight ? '#334155' : '#1e293b'} />
                  <stop offset="100%" stopColor={isLight ? '#475569' : '#0f172a'} />
                </linearGradient>
              </defs>

              {/* Sky & Twin Peaks / Bay Horizon */}
              <rect x="0" y="0" width="920" height="345" fill="url(#gmSky)" />
              <path
                d="M0,215 Q140,152 290,202 T610,185 T920,205 L920,248 L0,248 Z"
                fill={isLight ? '#cbd5e1' : '#162033'}
                opacity="0.65"
              />
              {/* Golden Gate / Bay Bridge silhouette on horizon */}
              <g stroke={isLight ? '#dc2626' : '#ef4444'} strokeOpacity="0.45" fill="none">
                <line x1="36" y1="162" x2="36" y2="225" strokeWidth="3.5" />
                <line x1="108" y1="162" x2="108" y2="225" strokeWidth="3.5" />
                <path d="M10,202 Q36,168 36,168 Q72,208 108,168 Q108,168 136,202" strokeWidth="2" />
                <line x1="8" y1="204" x2="138" y2="204" strokeWidth="2.5" />
              </g>
              {/* Bay water strip */}
              <rect x="0" y="222" width="210" height="22" fill="url(#gmBay)" opacity="0.7" />

              {/* Ground & Civic Corridors */}
              <rect x="0" y="242" width="920" height="103" fill={isLight ? '#d6dde6' : '#111622'} />
              <rect x="0" y="278" width="920" height="30" fill={isLight ? '#94a3b8' : '#1e2536'} />
              <line
                x1="0"
                y1="293"
                x2="920"
                y2="293"
                stroke={isLight ? '#f8fafc' : '#475569'}
                strokeWidth="1.5"
                strokeDasharray="10 10"
              />

              {/* =======================================================
                  ZONE 1: TECH & CORPORATE SKYLINE (Tax Base & Inequality)
                  ======================================================= */}
              <g
                className="gm-svg-zone"
                onClick={() => onSelectDesk('governance')}
                onMouseEnter={() => setHoveredZone('tech')}
                onMouseLeave={() => setHoveredZone(null)}
              >
                <rect x="128" y="66" width="44" height="176" rx="4" fill="url(#gmTower)" />
                {/* Salesforce-inspired tapered crown */}
                <path d="M132,66 L140,38 L160,38 L168,66 Z" fill={isLight ? '#475569' : '#334155'} />
                <rect x="178" y="96" width="38" height="146" rx="3" fill="url(#gmTower)" />
                {/* Lit office windows scaling with techBaseHealth */}
                {Array.from({ length: 10 }, (_, r) =>
                  Array.from({ length: 3 }, (_, c) => (
                    <rect
                      key={`tw-${r}-${c}`}
                      x={135 + c * 11}
                      y={76 + r * 15}
                      width="7"
                      height="8"
                      rx="1"
                      fill={policies.taxLevel > 55 ? '#f87171' : '#38bdf8'}
                      opacity={techGlowOpacity}
                    />
                  )),
                )}
                <g transform="translate(124, 18)">
                  <rect x="0" y="0" width="98" height="20" rx="10" fill={isLight ? '#0f172a' : '#1e293b'} opacity="0.86" />
                  <text x="49" y="13.5" textAnchor="middle" fill="#e2e8f0" fontSize="9.5" fontWeight="700">
                    Prop C ${Math.round(state.propCRevenueM)}M
                  </text>
                </g>
              </g>

              {/* =======================================================
                  ZONE 2: BUILT ENVIRONMENT, INFILL HOMES & CRANES
                  ======================================================= */}
              <g
                className="gm-svg-zone"
                onClick={() => onSelectDesk('built')}
                onMouseEnter={() => setHoveredZone('housingMarket')}
                onMouseLeave={() => setHoveredZone(null)}
              >
                {/* Existing Victorian / Mid-rise row */}
                <rect x="234" y="148" width="42" height="94" rx="3" fill={isLight ? '#0b5c7a' : '#1d4ed8'} opacity="0.88" />
                <rect x="282" y="132" width="48" height="110" rx="3" fill={isLight ? '#0d9488' : '#0f766e'} opacity="0.9" />
                {/* New Infill Apartment rising when zoningReform > 38 */}
                <rect
                  x="336"
                  y={policies.zoningReform >= 50 ? 112 : 164}
                  width="46"
                  height={policies.zoningReform >= 50 ? 130 : 78}
                  rx="3"
                  fill={isLight ? '#0284c7' : '#2563eb'}
                  stroke="#38bdf8"
                  strokeWidth={policies.zoningReform >= 50 ? '1.5' : '0'}
                />
                {/* Windows on apartments */}
                {Array.from({ length: 5 }, (_, r) => (
                  <g key={`apw-${r}`}>
                    <rect x="242" y={158 + r * 15} width="10" height="8" rx="1" fill="#fef08a" opacity="0.85" />
                    <rect x="258" y={158 + r * 15} width="10" height="8" rx="1" fill="#fef08a" opacity="0.85" />
                    <rect x="291" y={142 + r * 17} width="12" height="9" rx="1" fill="#bae6fd" opacity="0.9" />
                    <rect x="310" y={142 + r * 17} width="12" height="9" rx="1" fill="#bae6fd" opacity="0.9" />
                  </g>
                ))}

                {/* Construction Cranes scaling with zoningReform */}
                {craneCount >= 1 && (
                  <g stroke="#f59e0b" strokeWidth="2.5" fill="none">
                    <line x1="358" y1="64" x2="358" y2="114" />
                    <line x1="332" y1="68" x2="402" y2="68" />
                    <line x1="358" y1="68" x2="392" y2="82" strokeWidth="1.2" />
                    <line x1="392" y1="68" x2="392" y2="92" strokeWidth="1.4" />
                  </g>
                )}
                {craneCount >= 2 && (
                  <g stroke="#fb923c" strokeWidth="2.2" fill="none">
                    <line x1="304" y1="78" x2="304" y2="132" />
                    <line x1="284" y1="82" x2="342" y2="82" />
                    <line x1="334" y1="82" x2="334" y2="102" strokeWidth="1.3" />
                  </g>
                )}

                <g transform="translate(242, 40)">
                  <rect x="0" y="0" width="136" height="20" rx="10" fill={isLight ? '#0f172a' : '#1e293b'} opacity="0.88" />
                  <text x="68" y="13.5" textAnchor="middle" fill="#f8fafc" fontSize="9.5" fontWeight="700">
                    Rent ${fmtNum(state.medianRentDollars)} · +{fmtNum(pipelineMarket)} Pipe
                  </text>
                </g>
              </g>

              {/* =======================================================
                  ZONE 3: UPSTREAM PREVENTION & DIVERSION SHIELD
                  ======================================================= */}
              <g
                className="gm-svg-zone"
                onClick={() => onSelectDesk('built')}
                onMouseEnter={() => setHoveredZone('prevention')}
                onMouseLeave={() => setHoveredZone(null)}
              >
                <rect x="400" y="182" width="76" height="60" rx="6" fill={isLight ? '#16a34a' : '#15803d'} />
                <path d="M396,184 L438,162 L480,184 Z" fill={isLight ? '#15803d' : '#166534'} />
                <text x="438" y="206" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="800">
                  ERAP SHIELD
                </text>
                <text x="438" y="222" textAnchor="middle" fill="#dcfce7" fontSize="9" fontWeight="600">
                  {fmtNum(f.preventedByErap + f.divertedAtFrontDoor)}/mo saved
                </text>
              </g>

              {/* =======================================================
                  ZONE 4: UNSHELTERED ENCAMPMENTS & RV CORRIDOR (Front)
                  ======================================================= */}
              <g
                className="gm-svg-zone"
                onClick={() => onSelectDesk('streets')}
                onMouseEnter={() => setHoveredZone('streets')}
                onMouseLeave={() => setHoveredZone(null)}
              >
                {/* RVs parked along corridor */}
                {Array.from({ length: rvCount }, (_, i) => {
                  const rx = 28 + i * 54
                  return (
                    <g key={`rv-${i}`} transform={`translate(${rx}, 256)`}>
                      <rect x="0" y="2" width="40" height="19" rx="4" fill={isLight ? '#f8fafc' : '#cbd5e1'} stroke="#475569" strokeWidth="1.3" />
                      <rect x="28" y="6" width="9" height="7" rx="1" fill="#38bdf8" />
                      <rect x="6" y="6" width="14" height="6" rx="1" fill="#f59e0b" opacity="0.8" />
                      <circle cx="9" cy="22" r="4" fill="#1e293b" />
                      <circle cx="30" cy="22" r="4" fill="#1e293b" />
                    </g>
                  )
                })}

                {/* Street Tents scaling dynamically with unsheltered count */}
                {Array.from({ length: tentCount }, (_, i) => {
                  const tx = 360 + i * 26
                  const ty = i % 2 === 0 ? 253 : 311
                  return (
                    <polygon
                      key={`tent-${i}`}
                      points={`${tx},${ty + 18} ${tx + 11},${ty} ${tx + 22},${ty + 18}`}
                      fill={i % 3 === 0 ? '#ea580c' : '#ef4444'}
                      stroke={isLight ? '#ffffff' : '#0f172a'}
                      strokeWidth="1.2"
                    />
                  )
                })}

                <g transform="translate(362, 316)">
                  <rect x="0" y="0" width="188" height="21" rx="10" fill="#dc2626" opacity="0.92" />
                  <text x="94" y="14" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="700">
                    Unsheltered: {fmtNum(state.unsheltered)} ({fmtNum(state.vehicleHouseholds)} RVs)
                  </text>
                </g>
              </g>

              {/* =======================================================
                  ZONE 5: NAVIGATION CENTERS & NON-CONGREGATE CABINS
                  ======================================================= */}
              <g
                className="gm-svg-zone"
                onClick={() => onSelectDesk('streets')}
                onMouseEnter={() => setHoveredZone('shelter')}
                onMouseLeave={() => setHoveredZone(null)}
              >
                <rect x="492" y="168" width="124" height="74" rx="6" fill={isLight ? '#0284c7' : '#0369a1'} />
                <text x="554" y="191" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="800">
                  NAVIGATION &amp; SHELTER
                </text>
                <text x="554" y="206" textAnchor="middle" fill="#e0f2fe" fontSize="9" fontWeight="600">
                  {fmtNum(state.sheltered)} beds occupied
                </text>
                {/* Tiny home cabins along front */}
                {Array.from({ length: cabinCount }, (_, i) => (
                  <rect
                    key={`cab-${i}`}
                    x={504 + i * 17}
                    y="216"
                    width="12"
                    height="16"
                    rx="2"
                    fill="#bae6fd"
                  />
                ))}
              </g>

              {/* =======================================================
                  ZONE 6: PERMANENT SUPPORTIVE HOUSING (PSH) & MAT CLINIC
                  ======================================================= */}
              <g
                className="gm-svg-zone"
                onClick={() => onSelectDesk('housing')}
                onMouseEnter={() => setHoveredZone('pshHealth')}
                onMouseLeave={() => setHoveredZone(null)}
              >
                {/* PSH Main Building */}
                <rect x="632" y="92" width="136" height="150" rx="5" fill={isLight ? '#0f766e' : '#115e59'} />
                <text x="700" y="111" textAnchor="middle" fill="#ccfbf1" fontSize="9.5" fontWeight="800">
                  SUPPORTIVE HOUSING
                </text>
                {/* 24 Windows: lit teal = occupied, amber = offline/vacancy bottleneck! */}
                {Array.from({ length: 4 }, (_, r) =>
                  Array.from({ length: 6 }, (_, c) => {
                    const idx = r * 6 + c
                    const isOffline = idx >= 24 - pshOfflineWindows
                    return (
                      <rect
                        key={`pshw-${idx}`}
                        x={644 + c * 19}
                        y={122 + r * 24}
                        width="13"
                        height="15"
                        rx="2"
                        fill={isOffline ? '#f59e0b' : '#5eead4'}
                        opacity={isOffline ? 0.95 : 0.88}
                      />
                    )
                  }),
                )}

                {/* MAT & Recovery Health Wing */}
                <rect x="780" y="152" width="116" height="90" rx="6" fill={isLight ? '#334155' : '#1e293b'} stroke="#2dd4bf" strokeWidth="1.5" />
                <rect x="831" y="164" width="14" height="5" rx="1" fill="#2dd4bf" />
                <rect x="835.5" y="159.5" width="5" height="14" rx="1" fill="#2dd4bf" />
                <text x="838" y="192" textAnchor="middle" fill="#f8fafc" fontSize="9.5" fontWeight="800">
                  MAT &amp; RECOVERY
                </text>
                <text x="838" y="208" textAnchor="middle" fill="#99f6e4" fontSize="9" fontWeight="600">
                  ODs: {f.totalOverdoseDeaths}/mo
                </text>
                <text x="838" y="223" textAnchor="middle" fill="#cbd5e1" fontSize="8.5">
                  Move-in: {Math.round(state.medianMoveInDays)}d wait
                </text>

                <g transform="translate(634, 62)">
                  <rect x="0" y="0" width="166" height="20" rx="10" fill={isLight ? '#0f172a' : '#1e293b'} opacity="0.9" />
                  <text x="83" y="13.5" textAnchor="middle" fill="#5eead4" fontSize="9.5" fontWeight="700">
                    {fmtNum(state.pshOccupied + state.shallowOccupied + state.rrhOccupied)} Housed · {state.pshVacancyRate.toFixed(1)}% Vacant
                  </text>
                </g>
              </g>

              {/* Animated Civic Flow Particles along Transit/Pathway Line */}
              <g className="gm-flow-particles">
                <circle cx="450" cy="293" r="4" fill="#22c55e" className="gm-particle gm-p1" />
                <circle cx="560" cy="293" r="4" fill="#38bdf8" className="gm-particle gm-p2" />
                <circle cx="675" cy="293" r="4.5" fill="#2dd4bf" className="gm-particle gm-p3" />
              </g>
            </svg>

            {/* Interactive Hover / Click Callout Strip */}
            <div className="gm-city-HudStrip">
              {activeZoneInfo ? (
                <div className="gm-zone-Readout is-hovered">
                  <span className="gm-zone-Title">{activeZoneInfo.title}:</span>
                  <span className="gm-zone-Stat">{activeZoneInfo.stat}</span>
                  <span className="gm-zone-Hint">{activeZoneInfo.detail}</span>
                </div>
              ) : (
                <div className="gm-zone-Readout">
                  <span className="gm-zone-Legend">
                    <span className="gm-swatch teal" /> Lit PSH = Occupied ({fmtNum(state.pshOccupied)})
                  </span>
                  <span className="gm-zone-Legend">
                    <span className="gm-swatch amber" /> Amber PSH = Offline/Paperwork ({state.pshVacancyRate.toFixed(1)}% · {Math.round(state.medianMoveInDays)}d delay)
                  </span>
                  <span className="gm-zone-Legend">
                    <span className="gm-swatch crane" /> Pipeline: {fmtNum(pipelineMarket + pipelinePublic)} homes building
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          TAB 2: THE BATHTUB — MONTHLY STOCK & FLOW PIPELINE
          =================================================================== */}
      {stageTab === 'flows' && (
        <div className="gm-bathtub-grid">
          {/* Column 1: Inflow Faucet */}
          <div className="gm-flow-col tone-inflow">
            <div className="gm-flow-col-head">
              <span className="gm-flow-tag bad">1. Monthly Inflow Faucet</span>
              <span className="gm-flow-big bad">+{fmtNum(f.totalInflowToHomeless)}/mo</span>
            </div>

            <div className="gm-flow-rows">
              <div className="gm-flow-item">
                <span>Rent &amp; eviction pressure</span>
                <strong>{fmtNum(f.grossCrisisPressure)}/mo</strong>
              </div>
              <div className="gm-flow-item good">
                <span>
                  <ShieldCheck size={13} /> Caught by ERAP Prevention
                </span>
                <strong>−{fmtNum(f.preventedByErap)}/mo</strong>
              </div>
              <div className="gm-flow-item good">
                <span>
                  <Compass size={13} /> Front-door Diversion
                </span>
                <strong>−{fmtNum(f.divertedAtFrontDoor)}/mo</strong>
              </div>
              <hr />
              <div className="gm-flow-item">
                <span>First-time street/shelter entries</span>
                <strong>+{fmtNum(f.newFirstTimeHomeless)}/mo</strong>
              </div>
              <div className="gm-flow-item warn">
                <span>Rapid Rehousing 21-mo cliff returns</span>
                <strong>+{fmtNum(f.returnedFromRrh)}/mo</strong>
              </div>
              <div className="gm-flow-item warn">
                <span>Undocumented federal-gap entries</span>
                <strong>+{fmtNum(f.undocumentedUnmetInflow)}/mo</strong>
              </div>
              <div className="gm-flow-item">
                <span>PSH returns / evictions</span>
                <strong>+{fmtNum(f.returnedFromPsh)}/mo</strong>
              </div>
            </div>
          </div>

          {/* Column 2: The Bathtub Stock */}
          <div className="gm-flow-col tone-stock">
            <div className="gm-flow-col-head">
              <span className="gm-flow-tag">2. Nightly Homeless Stock</span>
              <span className="gm-flow-big">{fmtNum(totalHomeless)}</span>
            </div>

            <div className="gm-bathtub-visual">
              <div className="gm-tub-bar">
                <div
                  className="gm-tub-unsheltered"
                  style={{
                    height: `${Math.min(100, Math.max(12, (state.unsheltered / Math.max(1, totalHomeless)) * 100))}%`,
                  }}
                >
                  <span>
                    <Tent size={13} /> Unsheltered: {fmtNum(state.unsheltered)}
                  </span>
                </div>
                <div
                  className="gm-tub-sheltered"
                  style={{
                    height: `${Math.min(88, Math.max(12, (state.sheltered / Math.max(1, totalHomeless)) * 100))}%`,
                  }}
                >
                  <span>
                    <Home size={13} /> Sheltered: {fmtNum(state.sheltered)}
                  </span>
                </div>
              </div>

              <div className={`gm-net-badge ${f.netHomelessChange <= 0 ? 'good' : 'bad'}`}>
                {f.netHomelessChange <= 0 ? <ArrowDownRight size={16} /> : <ArrowUpRight size={16} />}
                <span>
                  Net {f.netHomelessChange > 0 ? `+${fmtNum(f.netHomelessChange)}` : fmtNum(f.netHomelessChange)} people/mo
                </span>
              </div>

              <div className="gm-tub-subfacts">
                <div>
                  <Truck size={13} /> Occupied RVs: <strong>{fmtNum(state.vehicleHouseholds)}</strong>
                </div>
                <div>
                  Status Quo Counterfactual: <strong>{fmtNum(cfTotal)}</strong>
                </div>
                <div>
                  Housing Lottery Odds: <strong>{f.inflowLotteryOddsPct}%</strong> of inflow housed
                </div>
              </div>
            </div>
          </div>

          {/* Column 3: Outflows & Tragic Losses */}
          <div className="gm-flow-col tone-outflow">
            <div className="gm-flow-col-head">
              <span className="gm-flow-tag good">3. Monthly Exits &amp; Losses</span>
              <span className="gm-flow-big good">−{fmtNum(f.totalPositiveOutflow)}/mo</span>
            </div>

            <div className="gm-flow-rows">
              <div className="gm-flow-item good">
                <span>
                  <Building2 size={13} /> PSH move-ins ({Math.round(state.medianMoveInDays)}d wait)
                </span>
                <strong>{fmtNum(f.pshMoveIns)}/mo</strong>
              </div>
              <div className="gm-flow-item good">
                <span>
                  <Layers size={13} /> Shallow Subsidy ($14.2k/yr)
                </span>
                <strong>{fmtNum(f.shallowMoveIns)}/mo</strong>
              </div>
              <div className="gm-flow-item">
                <span>
                  <ArrowRight size={13} /> Rapid Rehousing move-ins
                </span>
                <strong>{fmtNum(f.rrhMoveIns)}/mo</strong>
              </div>
              <div className="gm-flow-item good">
                <span>Self-resolution &amp; Journey Home</span>
                <strong>{fmtNum(f.postEntryDiversionAndSelfRes)}/mo</strong>
              </div>
              <div className="gm-flow-item good">
                <span>Recovery / Care graduations</span>
                <strong>{fmtNum(f.treatmentGraduations)}/mo</strong>
              </div>
              <hr />
              <div className="gm-flow-item bad">
                <span>
                  <HeartPulse size={13} /> Street/shelter overdose deaths
                </span>
                <strong>{fmtNum(f.streetOverdoseDeaths)}/mo</strong>
              </div>
              <div className="gm-flow-item bad">
                <span>PSH overdose deaths ({state.coronerHoldUnits} holds)</span>
                <strong>{fmtNum(f.pshOverdoseDeaths)}/mo</strong>
              </div>
              <div className="gm-flow-item bad">
                <span>Exposure &amp; acute health deaths</span>
                <strong>{fmtNum(f.exposureHealthDeaths)}/mo</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          TAB 3: REAL-TIME CHARTS & 100-NEWCOMER HOUSING LOTTERY
          =================================================================== */}
      {stageTab === 'charts' && (
        <div className="gm-charts-wrap">
          <div className="gm-charts-grid">
            {/* Left Chart: Unsheltered + Sheltered vs Counterfactual */}
            <div className="gm-chart-card">
              <div className="gm-chart-card-head">
                <div>
                  <h3>Homeless Population vs. Status Quo</h3>
                  <p>Stacked Unsheltered + Sheltered vs. dashed Do-Nothing trajectory</p>
                </div>
              </div>
              <div className="gm-chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={state.history} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis dataKey="label" tick={{ fill: chartColors.tick, fontSize: 11 }} />
                    <YAxis tick={{ fill: chartColors.tick, fontSize: 11 }} width={44} />
                    <Tooltip
                      contentStyle={{
                        background: chartColors.tooltipBg,
                        border: `1px solid ${chartColors.tooltipBorder}`,
                        borderRadius: 10,
                        color: chartColors.tooltipText,
                        fontSize: 12,
                      }}
                    />
                    <Legend verticalAlign="top" height={28} wrapperStyle={{ fontSize: 11.5 }} />
                    <Area
                      type="monotone"
                      dataKey="sheltered"
                      stackId="1"
                      name="Sheltered"
                      stroke={chartColors.sheltered}
                      fill={chartColors.shelteredFill}
                      strokeWidth={2}
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="unsheltered"
                      stackId="1"
                      name="Unsheltered"
                      stroke={chartColors.unsheltered}
                      fill={chartColors.unshelteredFill}
                      strokeWidth={2}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="cfTotalHomeless"
                      name="Status Quo Total"
                      stroke={chartColors.cfLine}
                      strokeDasharray="5 4"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Right Chart: Switchable Secondary Telemetry */}
            <div className="gm-chart-card">
              <div className="gm-chart-card-head">
                <div>
                  <h3>
                    {chartMode === 'flows'
                      ? 'Monthly Inflow vs. Positive Exits'
                      : chartMode === 'rents'
                      ? 'Median 1BR Rent ($/mo)'
                      : chartMode === 'overdoses'
                      ? 'Annualized Overdose Mortality'
                      : 'Annual Revenue vs. Spending ($M)'}
                  </h3>
                </div>
                <div className="hs-segmented hs-segmented-sm">
                  <button
                    type="button"
                    className={`hs-seg-btn ${chartMode === 'flows' ? 'active' : ''}`}
                    onClick={() => setChartMode('flows')}
                  >
                    Flows
                  </button>
                  <button
                    type="button"
                    className={`hs-seg-btn ${chartMode === 'rents' ? 'active' : ''}`}
                    onClick={() => setChartMode('rents')}
                  >
                    Rents
                  </button>
                  <button
                    type="button"
                    className={`hs-seg-btn ${chartMode === 'overdoses' ? 'active' : ''}`}
                    onClick={() => setChartMode('overdoses')}
                  >
                    ODs
                  </button>
                  <button
                    type="button"
                    className={`hs-seg-btn ${chartMode === 'budget' ? 'active' : ''}`}
                    onClick={() => setChartMode('budget')}
                  >
                    Budget
                  </button>
                </div>
              </div>
              <div className="gm-chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={state.history} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis dataKey="label" tick={{ fill: chartColors.tick, fontSize: 11 }} />
                    <YAxis tick={{ fill: chartColors.tick, fontSize: 11 }} width={46} />
                    <Tooltip
                      contentStyle={{
                        background: chartColors.tooltipBg,
                        border: `1px solid ${chartColors.tooltipBorder}`,
                        borderRadius: 10,
                        color: chartColors.tooltipText,
                        fontSize: 12,
                      }}
                    />
                    <Legend verticalAlign="top" height={28} wrapperStyle={{ fontSize: 11.5 }} />
                    {chartMode === 'flows' && (
                      <>
                        <Line
                          type="monotone"
                          dataKey="monthlyInflow"
                          name="Inflow (/mo)"
                          stroke={chartColors.inflow}
                          strokeWidth={2.2}
                          dot={false}
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="monthlyOutflow"
                          name="Positive Exits (/mo)"
                          stroke={chartColors.outflow}
                          strokeWidth={2.2}
                          dot={false}
                          isAnimationActive={false}
                        />
                      </>
                    )}
                    {chartMode === 'rents' && (
                      <Line
                        type="monotone"
                        dataKey="medianRentDollars"
                        name="Median 1BR Rent ($)"
                        stroke={chartColors.rent}
                        strokeWidth={2.4}
                        dot={false}
                        isAnimationActive={false}
                      />
                    )}
                    {chartMode === 'overdoses' && (
                      <Line
                        type="monotone"
                        dataKey="overdoseDeathsAnnualized"
                        name="Annualized OD Deaths"
                        stroke={chartColors.inflow}
                        strokeWidth={2.4}
                        dot={false}
                        isAnimationActive={false}
                      />
                    )}
                    {chartMode === 'budget' && (
                      <>
                        <Line
                          type="monotone"
                          dataKey="annualRevenueM"
                          name="Revenue ($M/yr)"
                          stroke={chartColors.rev}
                          strokeWidth={2.2}
                          dot={false}
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="annualSpendM"
                          name="Spend ($M/yr)"
                          stroke={chartColors.spend}
                          strokeWidth={2.2}
                          strokeDasharray="5 3"
                          dot={false}
                          isAnimationActive={false}
                        />
                      </>
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Compact 50-Tile Housing Lottery Strip (Echoing Cumulative Cost of Housing Model) */}
          <div className="gm-lottery-strip">
            <div className="gm-lottery-info">
              <div className="gm-lottery-title">
                <Activity size={14} /> Live “Housing Lottery” Odds:{' '}
                <strong>{f.inflowLotteryOddsPct}% of monthly newcomers</strong> secure a housing placement
              </div>
              <div className="gm-lottery-sub">
                {fmtNum(f.totalHousingMoveIns)} placements/mo vs. {fmtNum(f.totalInflowToHomeless)} new entries/mo ·
                Clear PSH vacancies, add Shallow Subsidies, or enable voluntary Step-Downs to raise odds.
              </div>
            </div>
            <div className="gm-lottery-bar" aria-hidden="true">
              {Array.from({ length: 40 }, (_, i) => {
                const winner = i < Math.round((f.inflowLotteryOddsPct / 100) * 40)
                return <span key={i} className={`gm-lot-cell ${winner ? 'win' : 'miss'}`} />
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default CityFlowStage
