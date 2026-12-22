// Dealer page tracking submitted quotes, download links, and deal statuses.
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { dealsApi } from '../../api/deals.js'
import { extractApiError } from '../../api/http.js'
import StatusBadge from '../../components/StatusBadge.jsx'

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function MyDeals() {
  const [deals, setDeals] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [downloadingId, setDownloadingId] = useState('')

  const loadDeals = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await dealsApi.mine()
      setDeals(data.deals || [])
    } catch (err) {
      setError(extractApiError(err, 'Could not load your deals.').message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDeals()
  }, [loadDeals])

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          My deals and documents
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Track the quotations you have submitted and download your uploaded files.
        </p>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {actionError}
        </div>
      )}

      {loading && (
        <div className="space-y-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center"
        >
          <div>
            <p className="text-sm font-medium text-red-800">Failed to load deals</p>
            <p className="mt-1 text-sm text-red-700">{error}</p>
          </div>
          <button
            type="button"
            onClick={loadDeals}
            className="rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && deals.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h2 className="text-lg font-semibold text-slate-900">No quotations submitted yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            Browse open renovation listings and upload your PDF or Excel quotation to submit a
            deal.
          </p>
          <Link
            to="/dealer"
            className="mt-6 inline-flex items-center justify-center rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
          >
            Browse open listings
          </Link>
        </div>
      )}

      {!loading && !error && deals.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3 font-medium">Listing</th>
                <th className="px-6 py-3 font-medium">File</th>
                <th className="px-6 py-3 font-medium">Submitted</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {deals.map((deal) => (
                <tr key={deal.id}>
                  <td className="px-6 py-4">
                    <Link
                      to={`/dealer/listings/${deal.listingId}`}
                      className="font-medium text-indigo-600 hover:text-indigo-700"
                    >
                      {deal.listing?.title || 'View listing'}
                    </Link>
                    {deal.listing?.location && (
                      <p className="text-xs text-slate-500">{deal.listing.location}</p>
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
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
