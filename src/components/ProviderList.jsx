import React, { useEffect, useMemo, useState } from 'react'
import { ChevronRight, Search, X } from 'lucide-react'
import { PROVIDERS, PROVIDER_SUMMARY } from '../data/providerListData'

const ProviderList = () => {
  const [query, setQuery] = useState('')
  const [expandedIds, setExpandedIds] = useState(() => new Set())
  const [highlightedId, setHighlightedId] = useState(null)

  // Support deep linking via #/providers?id=prov-...
  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash || ''
      const qIdx = hash.indexOf('?')
      if (qIdx === -1) return
      const params = new URLSearchParams(hash.slice(qIdx + 1))
      const provId = params.get('id')
      if (!provId) return
      const match = PROVIDERS.find((p) => p.id === provId)
      if (!match) return
      setExpandedIds((prev) => {
        const next = new Set(prev)
        next.add(provId)
        return next
      })
      setHighlightedId(provId)
      setTimeout(() => {
        const el = document.getElementById(provId)
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 60)
    }
    syncFromHash()
    window.addEventListener('hashchange', syncFromHash)
    return () => window.removeEventListener('hashchange', syncFromHash)
  }, [])

  const filteredProviders = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return PROVIDERS
    return PROVIDERS.filter((prov) => {
      if (prov.name.toLowerCase().includes(q)) return true
      if (prov.note && prov.note.toLowerCase().includes(q)) return true
      return prov.agreements.some(
        (agr) =>
          agr.agreement.toLowerCase().includes(q) ||
          agr.programArea.toLowerCase().includes(q),
      )
    })
  }, [query])

  const toggleProvider = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const allFilteredExpanded =
    filteredProviders.length > 0 && filteredProviders.every((p) => expandedIds.has(p.id))

  const handleToggleAll = () => {
    if (allFilteredExpanded) {
      setExpandedIds(new Set())
    } else {
      setExpandedIds(new Set(filteredProviders.map((p) => p.id)))
    }
  }

  return (
    <div className="page-shell pl-shell">
      {/* Header panel */}
      <section className="panel">
        <div className="kicker">San Francisco HSH Contracts · FY 2026–27</div>
        <h1 className="page-title">Provider List</h1>
        <p className="page-subtitle">{PROVIDER_SUMMARY.meta}</p>

        <div className="pl-tiles">
          <div className="stat-pill pl-tile">
            <span className="k">Budgets this year</span>
            <span className="v">{PROVIDER_SUMMARY.totalBudget}</span>
          </div>
          <div className="stat-pill pl-tile">
            <span className="k">Providers</span>
            <span className="v">{PROVIDER_SUMMARY.providerCount}</span>
          </div>
          <div className="stat-pill pl-tile">
            <span className="k">Active agreements</span>
            <span className="v">{PROVIDER_SUMMARY.activeAgreements}</span>
          </div>
          <div className="stat-pill pl-tile">
            <span className="k">Held by the top 10</span>
            <span className="v">{PROVIDER_SUMMARY.topTenShare}</span>
          </div>
        </div>

        <p className="pl-note">
          Ranked from the largest budget to the smallest. Click a provider to see its agreements.{' '}
          <strong>Share of budget</strong> is the provider&apos;s budget divided by the{' '}
          {PROVIDER_SUMMARY.totalBudget} total; it is calculated here and is not on the Department&apos;s
          spreadsheet. <strong>Invoiced so far</strong> is spending to date against this year&apos;s budget.
          Most providers had invoiced through September, and the average is {PROVIDER_SUMMARY.averageInvoiced}.
        </p>
      </section>

      {/* Filter & Provider Table panel */}
      <section className="panel">
        <div className="pl-toolbar">
          <div className="pl-search-group">
            <label htmlFor="provfilter" className="hc-micro-label">
              Find a provider or program
            </label>
            <div className="pl-search-wrap">
              <Search size={15} className="pl-search-icon" aria-hidden="true" />
              <input
                type="search"
                id="provfilter"
                className="pl-search-input"
                placeholder="Type a name, for example Larkin"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoComplete="off"
              />
              {query && (
                <button
                  type="button"
                  className="pl-search-clear"
                  aria-label="Clear search"
                  onClick={() => setQuery('')}
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          <div className="pl-toolbar-right">
            <span className="helper pl-match-count">
              {query.trim()
                ? `Showing ${filteredProviders.length} of ${PROVIDERS.length} providers`
                : `${PROVIDERS.length} entries (${PROVIDER_SUMMARY.providerCount} budgeted)`}
            </span>
            <button type="button" className="hc-ghost-btn" onClick={handleToggleAll}>
              {allFilteredExpanded ? 'Collapse all' : 'Expand all'}
            </button>
          </div>
        </div>

        <div className="pl-table-scroll">
          <table className="pl-table" id="provtable">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Provider</th>
                <th className="num">Agreements</th>
                <th className="num">Budget, fiscal year 2026-27</th>
                <th className="num">Share of budget</th>
                <th className="num">Total not-to-exceed</th>
                <th className="num">Invoiced so far</th>
              </tr>
            </thead>
            <tbody>
              {filteredProviders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="pl-empty">
                    No providers or agreements match &ldquo;{query}&rdquo;.
                  </td>
                </tr>
              ) : (
                filteredProviders.map((prov) => {
                  const isOpen = expandedIds.has(prov.id)
                  const isHighlighted = highlightedId === prov.id
                  return (
                    <React.Fragment key={prov.id}>
                      <tr
                        id={prov.id}
                        className={`pl-row ${isOpen ? 'open' : ''} ${isHighlighted ? 'hl' : ''}`}
                      >
                        <td className="pl-rank">{prov.rank ?? ''}</td>
                        <td className="pl-name-cell">
                          <button
                            type="button"
                            className="pl-pbtn"
                            aria-expanded={isOpen}
                            onClick={() => toggleProvider(prov.id)}
                          >
                            <ChevronRight size={15} className="pl-chevron" aria-hidden="true" />
                            <span>{prov.name}</span>
                          </button>
                        </td>
                        <td className="num">{prov.agreementsCount}</td>
                        <td className="num">{prov.budget}</td>
                        <td className="num">{prov.share}</td>
                        <td className="num">{prov.notToExceed}</td>
                        <td className="num">{prov.invoiced}</td>
                      </tr>
                      {isOpen && (
                        <tr className="pl-detail">
                          <td />
                          <td colSpan={6}>
                            {prov.agreements.length > 0 ? (
                              <table className="pl-agr-table">
                                <thead>
                                  <tr>
                                    <th>Agreement</th>
                                    <th>Program area</th>
                                    <th className="num">Budget this year</th>
                                    <th className="num">Not-to-exceed</th>
                                    <th className="num">Invoiced</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {prov.agreements.map((agr, idx) => (
                                    <tr key={`${prov.id}-agr-${idx}`}>
                                      <td>{agr.agreement}</td>
                                      <td className="pl-program-area">{agr.programArea}</td>
                                      <td className="num">{agr.budget}</td>
                                      <td className="num">{agr.notToExceed}</td>
                                      <td className="num">{agr.invoiced}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            ) : (
                              <p className="pl-detail-note">{prov.note}</p>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  )
                })
              )}

              <tr className="pl-total">
                <td />
                <td>{PROVIDER_SUMMARY.totalLabel}</td>
                <td className="num">{PROVIDER_SUMMARY.activeAgreements}</td>
                <td className="num">{PROVIDER_SUMMARY.totalBudget}</td>
                <td className="num">100%</td>
                <td className="num">{PROVIDER_SUMMARY.totalNotToExceed}</td>
                <td className="num">{PROVIDER_SUMMARY.averageInvoiced}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="pl-source-note">
          Source: &ldquo;Provider List.xlsx&rdquo; from the Department (expenditure summary and contract tracker, run
          November 18, 2026). Active agreements only. Agreement names are the Department&apos;s own program titles with
          common abbreviations spelled out.
        </p>
      </section>
    </div>
  )
}

export default ProviderList
