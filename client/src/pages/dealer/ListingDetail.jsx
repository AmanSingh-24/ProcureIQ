// Dealer page showing listing requirements without buyer budgets.
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { extractApiError } from '../../api/http.js'
import { listingsApi } from '../../api/listings.js'
import StatusBadge from '../../components/StatusBadge.jsx'

export default function ListingDetail() {
  const { id } = useParams()
  const [listing, setListing] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadListing = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await listingsApi.getById(id)
      setListing(data.listing)
    } catch (err) {
      setError(extractApiError(err, 'Could not load this listing.').message)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadListing()
  }, [loadListing])

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-slate-200" />
        <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Link to="/dealer" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
          ← Back to open listings
        </Link>
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6">
          <h1 className="text-lg font-semibold text-red-900">Unable to open listing</h1>
          <p className="mt-1 text-sm text-red-700">{error}</p>
        </div>
      </div>
    )
  }

  if (!listing) return null

  return (
    <div className="space-y-6">
      <Link to="/dealer" className="inline-block text-sm font-medium text-indigo-600 hover:text-indigo-700">
        ← Back to open listings
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{listing.title}</h1>
            {listing.location && (
              <p className="mt-1 text-sm text-slate-500">{listing.location}</p>
            )}
          </div>
          <StatusBadge status={listing.status} />
        </div>

        {listing.description && (
          <p className="mt-4 text-sm leading-relaxed text-slate-600">{listing.description}</p>
        )}

        <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium uppercase text-slate-500">Max delivery</dt>
            <dd className="mt-0.5 font-medium text-slate-900">{listing.maxDays} days</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase text-slate-500">Warranty required</dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {listing.requiredWarrantyMonths} months
            </dd>
          </div>
        </dl>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Required items</h2>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-6 py-3 font-medium">Item</th>
              <th className="px-6 py-3 font-medium">Category</th>
              <th className="px-6 py-3 font-medium">Quantity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {(listing.items || []).map((item) => (
              <tr key={item._id}>
                <td className="px-6 py-3.5">
                  <p className="font-medium text-slate-900">{item.name}</p>
                  {item.specification && (
                    <p className="text-xs text-slate-500">{item.specification}</p>
                  )}
                </td>
                <td className="px-6 py-3.5 text-slate-600">{item.category}</td>
                <td className="px-6 py-3.5 text-slate-600">
                  {item.quantity} {item.unit}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">Upload quotation</h2>
        <p className="mt-1 text-sm text-slate-600">
          PDF and Excel quote uploads will be available in Phase 3.
        </p>
      </div>
    </div>
  )
}
