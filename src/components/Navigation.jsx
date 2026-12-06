import React, { useEffect, useState } from 'react';
import {
  BudgetIcon,
  ChevronRightIcon,
  CloseIcon,
  GoalsIcon,
  HomeIcon,
  IncomeIcon,
  MoreIcon,
  PlusIcon,
  ReportsIcon,
  SettingsIcon,
} from './Icons';
import './Navigation.css';

const DESKTOP_NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: HomeIcon },
  { id: 'budget', label: 'Budget', icon: BudgetIcon },
  { id: 'income', label: 'Income', icon: IncomeIcon },
  { id: 'goals', label: 'Goals', icon: GoalsIcon },
  { id: 'reports', label: 'Reports', icon: ReportsIcon },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

const MOBILE_MORE_ITEMS = [
  { id: 'budget', label: 'Budget', desc: 'Monthly budget & exchange rates', icon: BudgetIcon },
  { id: 'income', label: 'Income', desc: 'Yearly estimator & this month', icon: IncomeIcon },
  { id: 'settings', label: 'Settings', desc: 'My categories, backup & account', icon: SettingsIcon },
];

export default function Navigation({ activeScreen, onNavigate }) {
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  // Keep Home highlighted on secondary sub-pages not in main nav
  const effectiveActive =
    activeScreen === 'reminders' || activeScreen === 'transactions'
      ? 'home'
      : activeScreen;
  const isMoreActive = ['budget', 'income', 'settings'].includes(effectiveActive);

  useEffect(() => {
    if (!isMoreOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') setIsMoreOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [isMoreOpen]);

  const handleMobileNavigate = (screenId) => {
    setIsMoreOpen(false);
    onNavigate(screenId);
  };

  return (
    <>
      {/* Mobile Top Bar with Logo */}
      <header className="mobile-topbar">
        <button
          type="button"
          onClick={() => handleMobileNavigate('home')}
          aria-label="Budgetly Home"
        >
          <img
            src="/logo.png"
            alt="Budgetly"
            width={44}
            height={44}
            className="mobile-topbar-logo"
          />
        </button>
      </header>

      {/* Desktop Left Sidebar: Highlighted Add expense directly under logo */}
      <aside className="sidebar" aria-label="Main navigation">
        <button
          type="button"
          className="sidebar-brand"
          onClick={() => onNavigate('home')}
          aria-label="Budgetly Home"
        >
          <img
            src="/logo.png"
            alt="Budgetly"
            width={80}
            height={80}
            className="sidebar-logo-img"
          />
        </button>

        <button
          type="button"
          className={`sidebar-add-cta ${effectiveActive === 'add' ? 'is-active' : ''}`}
          onClick={() => onNavigate('add')}
          aria-current={effectiveActive === 'add' ? 'page' : undefined}
        >
          <PlusIcon width={19} height={19} />
          <span>Add expense</span>
        </button>

        <nav className="sidebar-nav">
          {DESKTOP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = effectiveActive === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`sidebar-item ${isActive ? 'is-active' : ''}`}
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon width={20} height={20} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Mobile Bottom Navigation Bar (5 slots: Home, Goals, Add, Reports, More) */}
      <nav className="bottom-nav" aria-label="Main navigation">
        <button
          type="button"
          className={`bottom-nav-item ${effectiveActive === 'home' && !isMoreOpen ? 'is-active' : ''}`}
          onClick={() => handleMobileNavigate('home')}
          aria-current={effectiveActive === 'home' ? 'page' : undefined}
        >
          <span className="bottom-nav-icon">
            <HomeIcon width={22} height={22} />
          </span>
          <span className="bottom-nav-label">Home</span>
        </button>

        <button
          type="button"
          className={`bottom-nav-item ${effectiveActive === 'goals' && !isMoreOpen ? 'is-active' : ''}`}
          onClick={() => handleMobileNavigate('goals')}
          aria-current={effectiveActive === 'goals' ? 'page' : undefined}
        >
          <span className="bottom-nav-icon">
            <GoalsIcon width={22} height={22} />
          </span>
          <span className="bottom-nav-label">Goals</span>
        </button>

        <button
          type="button"
          className={`bottom-nav-item is-center-highlight ${
            effectiveActive === 'add' && !isMoreOpen ? 'is-active' : ''
          }`}
          onClick={() => handleMobileNavigate('add')}
          aria-current={effectiveActive === 'add' ? 'page' : undefined}
        >
          <span className="bottom-nav-icon">
            <PlusIcon width={22} height={22} />
          </span>
          <span className="bottom-nav-label">Add</span>
        </button>

        <button
          type="button"
          className={`bottom-nav-item ${effectiveActive === 'reports' && !isMoreOpen ? 'is-active' : ''}`}
          onClick={() => handleMobileNavigate('reports')}
          aria-current={effectiveActive === 'reports' ? 'page' : undefined}
        >
          <span className="bottom-nav-icon">
            <ReportsIcon width={22} height={22} />
          </span>
          <span className="bottom-nav-label">Reports</span>
        </button>

        <button
          type="button"
          className={`bottom-nav-item ${isMoreOpen || isMoreActive ? 'is-active' : ''}`}
          onClick={() => setIsMoreOpen((open) => !open)}
          aria-expanded={isMoreOpen}
          aria-haspopup="dialog"
        >
          <span className="bottom-nav-icon">
            <MoreIcon width={22} height={22} />
          </span>
          <span className="bottom-nav-label">More</span>
        </button>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      {isMoreOpen && (
        <div
          className="more-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="More pages"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsMoreOpen(false);
          }}
        >
          <div className="more-sheet">
            <div className="more-sheet-handle" aria-hidden="true" />
            <div className="more-sheet-header">
              <h2 className="more-sheet-title">More</h2>
              <button
                type="button"
                className="more-sheet-close"
                onClick={() => setIsMoreOpen(false)}
                aria-label="Close menu"
              >
                <CloseIcon width={20} height={20} />
              </button>
            </div>

            <div className="more-sheet-list">
              {MOBILE_MORE_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = effectiveActive === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`more-sheet-item ${isActive ? 'is-active' : ''}`}
                    onClick={() => handleMobileNavigate(item.id)}
                  >
                    <span className="more-sheet-item-icon">
                      <Icon width={20} height={20} />
                    </span>
                    <span className="more-sheet-item-text">
                      <span className="more-sheet-item-label">{item.label}</span>
                      <span className="more-sheet-item-desc">{item.desc}</span>
                    </span>
                    <ChevronRightIcon width={18} height={18} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
