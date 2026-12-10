import React, { useEffect, useState } from 'react'
import ReactDOM from 'react-dom/client'
import HomelessPolicyGame from './game/HomelessPolicyGame'
import './index.css'
import './game/game.css'

const THEME_STORAGE_KEY = 'hpc-theme-pref'

const readInitialTheme = () => {
  let theme = 'light'
  try {
    const urlTheme = new URLSearchParams(window.location.search).get('theme')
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

function StandaloneGameApp() {
  const [theme, setTheme] = useState(readInitialTheme)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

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

  return <HomelessPolicyGame theme={theme} onToggleTheme={toggleTheme} isStandalone />
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <StandaloneGameApp />
  </React.StrictMode>,
)
