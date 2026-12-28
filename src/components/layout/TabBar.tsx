import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { useDiscoverStore } from '../../store/discoverStore'

function TabIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

const TABS = [
  {
    to: '/books/read',
    label: 'Read',
    // A closed book.
    icon: (
      <TabIcon>
        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
      </TabIcon>
    ),
  },
  {
    to: '/books/to-read',
    label: 'To-Read',
    // A bookmark.
    icon: (
      <TabIcon>
        <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
      </TabIcon>
    ),
  },
  {
    to: '/books/discover',
    label: 'Discover',
    // A compass.
    icon: (
      <TabIcon>
        <circle cx="12" cy="12" r="10" />
        <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
      </TabIcon>
    ),
  },
]

export function TabBar() {
  const discovering = useDiscoverStore((s) => s.loading)

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-surface/95 backdrop-blur pb-[env(safe-area-inset-bottom,0px)] sm:sticky sm:top-0 sm:border-t-0 sm:border-b">
      <ul className="mx-auto flex max-w-3xl">
        {TABS.map((tab) => (
          <li key={tab.to} className="flex-1">
            <NavLink
              to={tab.to}
              className={({ isActive }) =>
                `block px-2 py-2 text-center text-[13px] font-medium tracking-wide transition-colors sm:py-3 ${
                  isActive ? 'text-ink' : 'text-muted'
                }`
              }
            >
              {({ isActive }) => (
                <span className="relative inline-flex flex-col items-center gap-0.5 sm:flex-row sm:gap-1.5">
                  {tab.icon}
                  {tab.label}
                  {tab.to === '/books/discover' && discovering && (
                    <span
                      aria-label="Finding recommendations"
                      className="absolute -right-2.5 top-0 h-1.5 w-1.5 animate-pulse rounded-full bg-ink"
                    />
                  )}
                  {isActive && (
                    <span className="absolute -bottom-[6px] left-0 right-0 h-[2px] bg-ink sm:-bottom-3" />
                  )}
                </span>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
