// Dealer page browsing open renovation listings (Phase 1 placeholder).
import { useAuth } from '../../context/AuthContext.jsx'

export default function OpenListings() {
  const { user } = useAuth()

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-xl font-semibold text-slate-900">Open listings</h1>
      <p className="mt-2 text-sm text-slate-600">
        Welcome, {user?.name}. Open renovation listings will be added in Phase 2.
      </p>
    </div>
  )
}
