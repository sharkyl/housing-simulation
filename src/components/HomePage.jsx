import React from 'react'

const ModelCard = ({ eyebrow = 'Model', title, description, href }) => (
  <a href={`#${href}`} className="model-card">
    <div className="eyebrow">{eyebrow}</div>
    <h3>{title}</h3>
    <p>{description}</p>
    <div className="cta">Open →</div>
  </a>
)

const HomePage = () => {
  return (
    <div className="page-shell">
      <section className="panel">
        <div className="kicker">Homeless policy toolkit</div>
        <h1 className="page-title">Helpful concepts and tools for thinking about homeless policy</h1>
        <p className="page-subtitle">
          Explore interactive models and San Francisco data that show how system design affects people, budgets, and
          tradeoffs, then watch the overview video below. Each tool has a dedicated link you can share.
        </p>
      </section>

      <section className="panel">
        <div className="section-heading">
          <h2>Explore the interactive models &amp; data</h2>
          <span className="helper">Click a card to open a dedicated view</span>
        </div>
        <div className="model-grid">
          <ModelCard
            eyebrow="Calculator"
            title="Housing Cost calculator"
            description="Compare SF housing and shelter unit costs, adjust capital financing assumptions, and see how unit counts and budgets stack up against current HSH spending."
            href="/models/housing-cost"
          />
          <ModelCard
            eyebrow="Model"
            title="Cumulative Cost of Housing"
            description="See the cumulative cost and 'housing lottery' effect of permanent subsidies — how stay length and inflow determine who gets housed, who is left behind, and what it costs."
            href="/models/housing"
          />
          <ModelCard
            eyebrow="Model"
            title="Public health allocation tradeoffs"
            description="See the breadth vs depth tradeoff while adjusting tax rates, revenue, and impact in a scarcity setting."
            href="/models/tradeoffs"
          />
          <ModelCard
            eyebrow="SF HSH Data"
            title="Provider List (FY 2026–27)"
            description="Browse all 75 budgeted San Francisco HSH providers and 309 active agreements totaling $542.6M, searchable by organization or program."
            href="/providers"
          />
        </div>
      </section>

      <section className="panel">
        <div className="section-heading">
          <h2>Watch the overview</h2>
          <span className="helper">Background presentation on inflow, outflow, and system capacity.</span>
        </div>
        <div className="video-container">
          <iframe
            className="video"
            src="https://www.youtube.com/embed/yachetMaSwE?si=tbtIUSTAjGVI5CIl"
            title="YouTube video player"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          ></iframe>
        </div>
      </section>
    </div>
  )
}

export default HomePage
