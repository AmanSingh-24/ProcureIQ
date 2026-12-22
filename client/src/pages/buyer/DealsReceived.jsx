// Buyer page displaying listing details, deals received, and Analyze extraction trigger.
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { comparisonsApi } from '../../api/comparisons.js'
import { dealsApi } from '../../api/deals.js'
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

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function DealsReceived() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [listing, setListing] = useState(null)
  const [deals, setDeals] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [downloadingId, setDownloadingId] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [listingData, dealsData] = await Promise.all([
        listingsApi.getById(id),
        dealsApi.byListing(id),
      ])
      setListing(listingData.listing)
      setDeals(dealsData.deals || [])
    } catch (err) {
      setError(extractApiError(err, 'Could not load this listing.').message)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadData()
  }, [loadData])

  function toggleSelect(dealId) {
    setActionError('')
    setSelectedIds((prev) => {
      if (prev.includes(dealId)) {
        return prev.filter((item) => item !== dealId)
      }
      if (prev.length >= 3) {
        return prev
      }
      return [...prev, dealId]
    })
  }

  async function handleDownload(deal) {
    setActionError('')
    setDownloadingId(deal.id)
    try {
      await dealsApi.downloadFile(deal.id, deal.file.name)
    } catch (err) {
      setActionError(extractApiError(err, 'Could not download file.').message)
    } finally {
      setDownloadingId('')
    }
  }

  async function handleAnalyze() {
    setActionError('')
    setAnalyzing(true)
    try {
      await comparisonsApi.extract(id, selectedIds)
      navigate(`/buyer/listings/${id}/compare?deals=${selectedIds.join(',')}`)
    } catch (err) {
      setActionError(
        extractApiError(err, 'Could not extract selected quotations. Please try again.').message,
      )
    } finally {
      setAnalyzing(false)
    }
  }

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
        <Link to="/buyer" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
          ← Back to my listings
        </Link>
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6">
          <h1 className="text-lg font-semibold text-red-900">Unable to open listing</h1>
          <p className="mt-1 text-sm text-red-700">{error}</p>
        </div>
      </div>
    )
  }

  if (!listing) return null

  const totalBudget = (listing.items || []).reduce(
    (sum, item) => sum + Number(item.budget || 0),
    0,
  )
  const canAnalyze = selectedIds.length >= 2 && selectedIds.length <= 3 && !analyzing

  return (
    <div className="space-y-6">
      <Link to="/buyer" className="inline-block text-sm font-medium text-indigo-600 hover:text-indigo-700">
        ← Back to my listings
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

        <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-5 text-sm sm:grid-cols-3">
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
          <div>
            <dt className="text-xs font-medium uppercase text-slate-500">Deals received</dt>
            <dd className="mt-0.5 font-medium text-slate-900">{deals.length}</dd>
          </div>
        </dl>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Deals received</h2>
            <p className="text-xs text-slate-500">
              Select 2 to 3 quotations to extract and review.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {deals.some((d) => d.extraction?.status && d.extraction.status !== 'NONE') && (
              <Link
                to={`/buyer/listings/${id}/compare`}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                View comparison
              </Link>
            )}
            <button
              type="button"
              disabled={!canAnalyze}
              onClick={handleAnalyze}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {analyzing
                ? 'Extracting...'
                : `Analyze${selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}`}
            </button>
          </div>
        </div>

        {actionError && (
          <div
            role="alert"
            className="mx-6 mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {actionError}
          </div>
        )}

        {deals.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-slate-900">No quotations received yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Once dealers upload PDF or Excel quotes for this listing, they will appear here.
            </p>
          </div>
        ) : (
          <table className="mt-2 w-full min-w-[700px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="w-12 px-6 py-3 font-medium">Select</th>
                <th className="px-6 py-3 font-medium">Dealer</th>
                <th className="px-6 py-3 font-medium">File</th>
                <th className="px-6 py-3 font-medium">Date</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Extraction</th>
                <th className="px-6 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {deals.map((deal) => {
                const checked = selectedIds.includes(deal.id)
                const disableCheckbox = (!checked && selectedIds.length >= 3) || analyzing
                return (
                  <tr key={deal.id} className={checked ? 'bg-indigo-50/40' : undefined}>
                    <td className="px-6 py-4">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disableCheckbox}
                        onChange={() => toggleSelect(deal.id)}
                        aria-label={`Select quote from ${deal.dealer?.businessName || deal.dealer?.name || 'dealer'}`}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-40"
                      />
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-medium text-slate-900">
                        {deal.dealer?.businessName || deal.dealer?.name || 'Dealer'}
                      </p>
                      {deal.dealer?.businessName && deal.dealer?.name && (
                        <p className="text-xs text-slate-500">{deal.dealer.name}</p>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-medium text-slate-900">{deal.file.name}</p>
                      <p className="text-xs text-slate-500">{formatBytes(deal.file.size)}</p>
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      {new Date(deal.updatedAt || deal.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={deal.status} />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={deal.extraction?.status || 'NONE'} />
                        {deal.extraction?.demoMode && <StatusBadge status="DEMO" />}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDownload(deal)}
                        disabled={downloadingId === deal.id}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {downloadingId === deal.id ? 'Downloading...' : 'Download'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Items & private budgets</h2>
        </div>
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-6 py-3 font-medium">Item</th>
              <th className="px-6 py-3 font-medium">Category</th>
              <th className="px-6 py-3 font-medium">Quantity</th>
              <th className="px-6 py-3 text-right font-medium">Budget (tax-incl.)</th>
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
                <td className="px-6 py-3.5 text-right font-medium text-slate-900">
                  {formatCurrency(item.budget)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-slate-50">
            <tr>
              <td colSpan={3} className="px-6 py-3 text-right text-sm font-medium text-slate-700">
                Total private budget
              </td>
              <td className="px-6 py-3 text-right text-sm font-bold text-slate-900">
                {formatCurrency(totalBudget)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
