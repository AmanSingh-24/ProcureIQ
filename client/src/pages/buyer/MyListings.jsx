// Buyer page listing the user's renovation listings with deal counts.
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { extractApiError } from '../../api/http.js'
import { listingsApi } from '../../api/listings.js'
import StatusBadge from '../../components/StatusBadge.jsx'

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export default function MyListings() {
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadListings = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await listingsApi.mine()
      setListings(data.listings || [])
    } catch (err) {
      setError(extractApiError(err, 'Could not load your listings.').message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadListings()
  }, [loadListings])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My listings</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your renovation procurements and incoming dealer quotes.
          </p>
        </div>
        <Link
          to="/buyer/new"
          className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
        >
          New procurement
        </Link>
      </div>

      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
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
            <p className="text-sm font-medium text-red-800">Failed to load listings</p>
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
          <h2 className="text-lg font-semibold text-slate-900">No renovation listings yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            Create your first procurement listing with materials, timelines, and private line
            budgets so dealers can submit quotes.
          </p>
          <Link
            to="/buyer/new"
            className="mt-6 inline-flex items-center justify-center rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
          >
            New procurement
          </Link>
        </div>
      )}

      {!loading && !error && listings.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((listing) => {
            const totalBudget = (listing.items || []).reduce(
              (sum, item) => sum + Number(item.budget || 0),
              0,
            )
            const dealLabel = `${listing.dealCount} ${listing.dealCount === 1 ? 'deal' : 'deals'}`

            return (
              <Link
                key={listing.id}
                to={`/buyer/listings/${listing.id}`}
                className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="line-clamp-2 text-base font-semibold text-slate-900 group-hover:text-indigo-700">
                    {listing.title}
                  </h2>
                  <StatusBadge status={listing.status} />
                </div>

                {listing.location && (
                  <p className="mt-2 truncate text-sm text-slate-500">{listing.location}</p>
                )}

                <div className="mt-auto space-y-2 border-t border-slate-100 pt-4 text-sm">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Quotes received</span>
                    <span className="font-medium text-slate-900">{dealLabel}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>
                      {listing.items?.length || 0}{' '}
                      {listing.items?.length === 1 ? 'item' : 'items'}
                    </span>
                    <span className="font-medium text-slate-900">
                      {formatCurrency(totalBudget)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Max {listing.maxDays} days</span>
                    <span>{listing.requiredWarrantyMonths} mo warranty</span>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
