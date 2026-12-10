import React from 'react'
import { Moon, Sun } from 'lucide-react'

const navItems = [
  { path: '/', label: 'Home' },
  { path: '/models/housing-cost', label: 'Housing cost' },
  { path: '/models/housing', label: 'Cumulative Cost of Housing' },
  { path: '/models/tradeoffs', label: 'Public health tradeoffs' },
  { path: '/providers', label: 'Provider list' },
]

const Navigation = ({ currentRoute, onNavigate, theme, onToggleTheme }) => {
  const isLight = theme === 'light'
  return (
    <header className="app-nav">
      <div className="app-nav-inner">
        <a
          href="#/"
          onClick={() => onNavigate('/')}
          className="nav-brand"
        >
          Homeless Policy Concepts
        </a>
        <div className="nav-right">
          <nav className="nav-links" aria-label="Main navigation">
            {navItems.map((item) => {
              const isActive = currentRoute === item.path
              return (
                <a
                  key={item.path}
                  href={`#${item.path}`}
                  onClick={() => onNavigate(item.path)}
                  className={`nav-link ${isActive ? 'active' : ''}`}
                >
                  {item.label}
                </a>
              )
            })}
          </nav>
          <button
            type="button"
            className="theme-toggle-btn"
            onClick={onToggleTheme}
            aria-label={`Switch to ${isLight ? 'dark' : 'light'} theme`}
            title={`Switch to ${isLight ? 'dark' : 'light'} theme`}
          >
            {isLight ? <Moon size={15} /> : <Sun size={15} />}
            <span>{isLight ? 'Dark' : 'Light'}</span>
          </button>
        </div>
      </div>
    </header>
  )
}

export default Navigation
