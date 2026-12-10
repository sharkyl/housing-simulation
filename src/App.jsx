import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import HousingSimulation from './components/HousingSimulation'
import HousingCostCalculator from './components/HousingCostCalculator'
import HomePage from './components/HomePage'
import TradeoffsModel from './components/TradeoffsModel'
import ProviderList from './components/ProviderList'
import Navigation from './components/Navigation'

const HomelessPolicyGame = lazy(() => import('./game/HomelessPolicyGame'))

const ROUTES = {
  '/': 'home',
  '/models/housing': 'housing',
  '/models/housing-cost': 'housing-cost',
  '/models/tradeoffs': 'tradeoffs',
  '/providers': 'providers',
  '/game': 'game', // Hidden test route — intentionally omitted from Navigation & HomePage
}

const THEME_STORAGE_KEY = 'hpc-theme-pref'

const readInitialTheme = () => {
  let theme = 'light'
  try {
    const hashQuery = (window.location.hash || '').split('?')[1] || ''
    const urlTheme =
      new URLSearchParams(window.location.search).get('theme') ||
      new URLSearchParams(hashQuery).get('theme')
    if (urlTheme === 'light' || urlTheme === 'dark') {
      theme = urlTheme
    } else {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
      if (saved === 'light' || saved === 'dark') theme = saved
    }
  } catch {
    // ignore storage errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme)
  }
  return theme
}

const readCurrentRoute = () => {
  if (typeof window !== 'undefined') {
    const pathname = (window.location.pathname || '').replace(/\/+$/, '')
    if (pathname === '/game') return '/game'
  }
  const hash = window.location.hash || '#/'
  const raw = hash.replace('#', '') || '/'
  const path = (raw.split('?')[0] || '/').replace(/\/+$/, '') || '/'
  return ROUTES[path] ? path : '/'
}

function App() {
  const [currentRoute, setCurrentRoute] = useState(readCurrentRoute())
  const [theme, setTheme] = useState(readInitialTheme)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    if (currentRoute !== '/game' && !window.location.hash) {
      window.location.hash = '#/'
    }
    const handleHashChange = () => {
      setCurrentRoute(readCurrentRoute())
    }
    window.addEventListener('hashchange', handleHashChange)
    window.addEventListener('popstate', handleHashChange)
    return () => {
      window.removeEventListener('hashchange', handleHashChange)
      window.removeEventListener('popstate', handleHashChange)
    }
  }, [currentRoute])

  const navigate = (path) => {
    if (!ROUTES[path]) return
    window.location.hash = path
    setCurrentRoute(path)
  }

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark'
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next)
      } catch {
        // ignore storage errors
      }
      return next
    })
  }

  const content = useMemo(() => {
    switch (currentRoute) {
      case '/models/housing':
        return <HousingSimulation theme={theme} />
      case '/models/housing-cost':
        return <HousingCostCalculator theme={theme} />
      case '/models/tradeoffs':
        return <TradeoffsModel theme={theme} />
      case '/providers':
        return <ProviderList />
      default:
        return <HomePage />
    }
  }, [currentRoute, theme])

  if (currentRoute === '/game') {
    return (
      <Suspense fallback={<div className="page-shell">Loading policy simulation…</div>}>
        <HomelessPolicyGame theme={theme} onToggleTheme={toggleTheme} />
      </Suspense>
    )
  }

  return (
    <div className="app-shell">
      <Navigation
        currentRoute={currentRoute}
        onNavigate={navigate}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
      {content}
    </div>
  )
}

export default App
