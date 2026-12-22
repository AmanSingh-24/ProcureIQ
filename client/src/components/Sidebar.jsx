// Role-aware navigation sidebar component for dashboard layouts.
import { NavLink } from 'react-router'
import { useAuth } from '../context/AuthContext.jsx'

const BUYER_LINKS = [
  { to: '/buyer', label: 'My listings', end: true },
  { to: '/buyer/new', label: 'New procurement', end: true },
]

const DEALER_LINKS = [
  { to: '/dealer', label: 'Open listings', end: true },
  { to: '/dealer/deals', label: 'My deals and documents', end: true },
]

export default function Sidebar({ open = false, onClose }) {
  const { user, signOut } = useAuth()
  const links = user?.role === 'BUYER' ? BUYER_LINKS : DEALER_LINKS

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              PQ
            </span>
            <span className="text-lg tracking-tight">ProcureIQ</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-4">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              onClick={onClose}
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="mb-3 rounded-lg bg-slate-50 p-3">
            <p className="truncate text-sm font-medium text-slate-900">{user?.name}</p>
            {user?.businessName && (
              <p className="truncate text-xs text-slate-500">{user.businessName}</p>
            )}
            <span className="mt-2 inline-flex rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
              {user?.role}
            </span>
          </div>

          <button
            type="button"
            onClick={() => signOut(true)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
          >
            Sign out
          </button>
        </div>
      </aside>
    </>
  )
}
