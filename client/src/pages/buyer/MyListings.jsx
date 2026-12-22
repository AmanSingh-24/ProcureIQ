// Buyer page listing the user's renovation listings (Phase 1 placeholder).
import { useAuth } from '../../context/AuthContext.jsx'

export default function MyListings() {
  const { user } = useAuth()

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-xl font-semibold text-slate-900">My listings</h1>
      <p className="mt-2 text-sm text-slate-600">
        Welcome, {user?.name}. Buyer listing management will be added in Phase 2.
      </p>
    </div>
  )
}
