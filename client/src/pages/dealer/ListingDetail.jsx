// Dealer page showing listing requirements (no budgets) and quote upload/replace box.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { dealsApi } from '../../api/deals.js'
import { extractApiError } from '../../api/http.js'
import { listingsApi } from '../../api/listings.js'
import StatusBadge from '../../components/StatusBadge.jsx'

const MAX_BYTES = 5 * 1024 * 1024
const ACCEPTED_EXT = ['.pdf', '.xlsx']

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function validateLocalFile(file) {
  if (!file) return 'Please choose a PDF or XLSX file.'
  const lower = file.name.toLowerCase()
  if (!ACCEPTED_EXT.some((ext) => lower.endsWith(ext))) {
    return 'Only .pdf and .xlsx files are allowed.'
  }
  if (file.size === 0) return 'Selected file is empty.'
  if (file.size > MAX_BYTES) return 'File size must not exceed 5 MB.'
  return ''
}

export default function ListingDetail() {
  const { id } = useParams()
  const fileInputRef = useRef(null)

  const [listing, setListing] = useState(null)
  const [deal, setDeal] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [selectedFile, setSelectedFile] = useState(null)
  const [uploadError, setUploadError] = useState('')
  const [uploadSuccess, setUploadSuccess] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [listingData, myDealsData] = await Promise.all([
        listingsApi.getById(id),
        dealsApi.mine(),
      ])
      setListing(listingData.listing)
      const matchingDeal = (myDealsData.deals || []).find((d) => d.listingId === id) || null
      setDeal(matchingDeal)
    } catch (err) {
      setError(extractApiError(err, 'Could not load this listing.').message)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadData()
  }, [loadData])

  function handleFileChange(event) {
    const file = event.target.files?.[0] || null
    setUploadSuccess('')
    if (!file) {
      setSelectedFile(null)
      setUploadError('')
      return
    }
    const errMsg = validateLocalFile(file)
    setUploadError(errMsg)
    setSelectedFile(errMsg ? null : file)
  }

  async function handleUpload(event) {
    event.preventDefault()
    setUploadSuccess('')
    const errMsg = validateLocalFile(selectedFile)
    if (errMsg) {
      setUploadError(errMsg)
      return
    }

    setUploadError('')
    setSubmitting(true)
    try {
      const data = deal
        ? await dealsApi.replaceFile(deal.id, selectedFile)
        : await dealsApi.upload(listing.id, selectedFile)
      setDeal(data.deal)
      setSelectedFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      setUploadSuccess(deal ? 'Quotation file replaced.' : 'Quotation submitted successfully.')
    } catch (err) {
      const parsed = extractApiError(err, 'Upload failed. Please try again.')
      setUploadError(parsed.fields?.file || parsed.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDownload() {
    if (!deal) return
    setUploadError('')
    setDownloading(true)
    try {
      await dealsApi.downloadFile(deal.id, deal.file.name)
    } catch (err) {
      setUploadError(extractApiError(err, 'Could not download file.').message)
    } finally {
      setDownloading(false)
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

  const canUploadNew = !deal && listing.status === 'OPEN'
  const canReplace =
    Boolean(deal) && listing.status === 'OPEN' && (deal.extraction?.status || 'NONE') === 'NONE'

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
        <table className="w-full min-w-[480px] text-left text-sm">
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

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {deal ? 'Your submitted quotation' : 'Upload quotation'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {deal
                ? 'Your quote document has been saved securely.'
                : 'Attach your quotation as a text-based PDF or Excel (.xlsx) file, up to 5 MB.'}
            </p>
          </div>
          {deal && <StatusBadge status={deal.status} />}
        </div>

        {uploadSuccess && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {uploadSuccess}
          </div>
        )}

        {uploadError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {uploadError}
          </div>
        )}

        {deal && (
          <div className="mt-4 flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900">{deal.file.name}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {formatBytes(deal.file.size)} · Uploaded{' '}
                {new Date(deal.updatedAt || deal.createdAt).toLocaleString()}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {downloading ? 'Downloading...' : 'Download'}
            </button>
          </div>
        )}

        {(canUploadNew || canReplace) && (
          <form onSubmit={handleUpload} className="mt-5 space-y-4">
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-5">
              <label htmlFor="quote-file" className="block text-sm font-medium text-slate-700">
                {deal ? 'Replace quotation file (.pdf or .xlsx, max 5 MB)' : 'Choose file (.pdf or .xlsx, max 5 MB)'}
              </label>
              <input
                ref={fileInputRef}
                id="quote-file"
                type="file"
                accept=".pdf,.xlsx,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={handleFileChange}
                disabled={submitting}
                className="mt-2 block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:text-sm file:font-medium file:text-indigo-700 hover:file:bg-indigo-100 disabled:opacity-60"
              />
              {selectedFile && (
                <p className="mt-2 text-xs text-slate-600">
                  Selected: <span className="font-medium">{selectedFile.name}</span> (
                  {formatBytes(selectedFile.size)})
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || !selectedFile}
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? deal
                  ? 'Replacing...'
                  : 'Uploading...'
                : deal
                  ? 'Replace file'
                  : 'Submit quotation'}
            </button>
          </form>
        )}

        {deal && !canReplace && (
          <p className="mt-4 text-xs text-slate-500">
            {listing.status !== 'OPEN'
              ? 'This listing is closed, so the quotation file can no longer be replaced.'
              : 'Extraction has already started on this quotation, so the file can no longer be replaced.'}
          </p>
        )}

        {!deal && listing.status !== 'OPEN' && (
          <p className="mt-4 text-sm text-slate-500">
            This listing is closed and no longer accepts quotations.
          </p>
        )}
      </div>
    </div>
  )
}
