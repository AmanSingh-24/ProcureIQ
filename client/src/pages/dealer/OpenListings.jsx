// Dealer page browsing open renovation listings with New badges.
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { extractApiError } from '../../api/http.js'
import { listingsApi } from '../../api/listings.js'
import StatusBadge from '../../components/StatusBadge.jsx'

export default function OpenListings() {
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadListings = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await listingsApi.open()
      setListings(data.listings || [])
    } catch (err) {
      setError(extractApiError(err, 'Could not load open listings.').message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadListings()
  }, [loadListings])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Open listings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Browse active renovation procurements and review their requirements.
        </p>
      </div>

      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            >
              <div className="h-5 w-2/3 rounded bg-slate-200" />
              <div className="mt-3 h-4 w-1/3 rounded bg-slate-100" />
              <div className="mt-8 h-4 w-1/2 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center"
        >
          <div>
            <p className="text-sm font-medium text-red-800">Failed to load open listings</p>
            <p className="mt-1 text-sm text-red-700">{error}</p>
          </div>
          <button
            type="button"
            onClick={loadListings}
            className="rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && listings.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h2 className="text-lg font-semibold text-slate-900">No open listings right now</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            Check back soon for new renovation procurements from buyers.
          </p>
        </div>
      )}

      {!loading && !error && listings.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((listing) => (
            <Link
              key={listing.id}
              to={`/dealer/listings/${listing.id}`}
              className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow"
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="line-clamp-2 text-base font-semibold text-slate-900 group-hover:text-indigo-700">
                  {listing.title}
                </h2>
                <div className="flex shrink-0 items-center gap-1.5">
                  {listing.isNew && <StatusBadge status="NEW" />}
                </div>
              </div>

              {listing.location && (
                <p className="mt-2 truncate text-sm text-slate-500">{listing.location}</p>
              )}

              <div className="mt-auto space-y-2 border-t border-slate-100 pt-4 text-sm">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Items requested</span>
                  <span className="font-medium text-slate-900">{listing.items?.length || 0}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Max {listing.maxDays} days</span>
                  <span>{listing.requiredWarrantyMonths} mo warranty</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
