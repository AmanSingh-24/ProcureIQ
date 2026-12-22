// Buyer extraction review panel, deterministic comparison, charts, explanation, and confirm flow.
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { comparisonsApi } from '../../api/comparisons.js'
import { dealsApi } from '../../api/deals.js'
import { extractApiError } from '../../api/http.js'
import { listingsApi } from '../../api/listings.js'
import ScoreChart from '../../components/ScoreChart.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'

function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0)
}

function toFormDraft(data) {
  const safe = data && typeof data === 'object' ? data : {}
  return {
    items: (Array.isArray(safe.items) ? safe.items : []).map((item) => ({
      listingItemId: item.listingItemId ?? '',
      description: item.description ?? '',
      quantity: item.quantity ?? '',
      unit: item.unit ?? '',
      unitPrice: item.unitPrice ?? '',
      amount: item.amount ?? '',
      specMatch: item.specMatch ?? 'unclear',
      specNote: item.specNote ?? '',
      sourceLine: item.sourceLine ?? '',
    })),
    taxIncluded:
      safe.taxIncluded === true ? 'true' : safe.taxIncluded === false ? 'false' : 'null',
    taxRatePercent: safe.taxRatePercent ?? '',
    extraCharges: (Array.isArray(safe.extraCharges) ? safe.extraCharges : []).map((charge) => ({
      label: charge.label ?? '',
      amount: charge.amount ?? 0,
      sourceLine: charge.sourceLine ?? '',
    })),
    deliveryDays: safe.deliveryDays ?? '',
    deliverySource: safe.deliverySource ?? '',
    warrantyMonths: safe.warrantyMonths ?? '',
    warrantySource: safe.warrantySource ?? '',
    statedTotal: safe.statedTotal ?? '',
  }
}

function toPayload(draft) {
  const nullableNum = (value) =>
    value === '' || value === null || value === undefined ? null : Number(value)
  return {
    items: draft.items.map((item) => ({
      listingItemId: item.listingItemId === '' ? null : item.listingItemId,
      description: item.description,
      quantity: nullableNum(item.quantity),
      unit: item.unit === '' ? null : item.unit,
      unitPrice: nullableNum(item.unitPrice),
      amount: nullableNum(item.amount),
      specMatch: item.specMatch,
      specNote: item.specNote,
      sourceLine: item.sourceLine,
    })),
    taxIncluded:
      draft.taxIncluded === 'true' ? true : draft.taxIncluded === 'false' ? false : null,
    taxRatePercent: nullableNum(draft.taxRatePercent),
    extraCharges: draft.extraCharges.map((charge) => ({
      label: charge.label,
      amount: Number(charge.amount) || 0,
      sourceLine: charge.sourceLine,
    })),
    deliveryDays: nullableNum(draft.deliveryDays),
    deliverySource: draft.deliverySource,
    warrantyMonths: nullableNum(draft.warrantyMonths),
    warrantySource: draft.warrantySource,
    statedTotal: nullableNum(draft.statedTotal),
  }
}

export default function Comparison() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const dealsParam = searchParams.get('deals') || ''

  const [listing, setListing] = useState(null)
  const [deals, setDeals] = useState([])
  const [drafts, setDrafts] = useState({})
  const [comparison, setComparison] = useState(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState('')
  const [dealMessages, setDealMessages] = useState({})

  const [comparing, setComparing] = useState(false)
  const [compareError, setCompareError] = useState('')

  const [confirmCandidate, setConfirmCandidate] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [confirmError, setConfirmError] = useState('')
  const [confirmSuccess, setConfirmSuccess] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [listingData, dealsData, latestCompData] = await Promise.all([
        listingsApi.getById(id),
        dealsApi.byListing(id),
        comparisonsApi.getLatest(id),
      ])
      setListing(listingData.listing)
      setComparison(latestCompData.comparison || null)

      const requestedIds = dealsParam
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean)

      const allDeals = dealsData.deals || []
      const latestCompDealIds = latestCompData.comparison?.dealIds || []
      const filtered =
        requestedIds.length > 0
          ? requestedIds.map((dealId) => allDeals.find((d) => d.id === dealId)).filter(Boolean)
          : latestCompDealIds.length > 0
            ? latestCompDealIds.map((dealId) => allDeals.find((d) => d.id === dealId)).filter(Boolean)
            : allDeals.filter((d) => d.extraction?.status && d.extraction.status !== 'NONE').slice(0, 3)

      setDeals(filtered)
      const nextDrafts = {}
      for (const deal of filtered) {
        nextDrafts[deal.id] = toFormDraft(deal.extraction?.data)
      }
      setDrafts(nextDrafts)
    } catch (err) {
      setError(extractApiError(err, 'Could not load extracted quotations.').message)
    } finally {
      setLoading(false)
    }
  }, [id, dealsParam])

  useEffect(() => {
    loadData()
  }, [loadData])

  function updateDraft(dealId, updater) {
    setDrafts((prev) => ({
      ...prev,
      [dealId]: updater(prev[dealId]),
    }))
    setDealMessages((prev) => ({ ...prev, [dealId]: null }))
  }

  async function saveDeal(deal, acceptWarnings) {
    setSavingId(deal.id)
    setDealMessages((prev) => ({ ...prev, [deal.id]: null }))
    setCompareError('')
    try {
      const result = await dealsApi.updateExtraction(deal.id, {
        data: toPayload(drafts[deal.id]),
        acceptWarnings,
      })
      const updated = result.deal
      setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)))
      setDrafts((prev) => ({ ...prev, [updated.id]: toFormDraft(updated.extraction?.data) }))
      setDealMessages((prev) => ({
        ...prev,
        [deal.id]: {
          type: updated.extraction?.status === 'VERIFIED' ? 'success' : 'warning',
          text:
            updated.extraction?.status === 'VERIFIED'
              ? 'Extraction verified and ready for scoring.'
              : 'Saved. Review the remaining warnings and accept them to verify.',
        },
      }))
    } catch (err) {
      const parsed = extractApiError(err, 'Could not save extraction changes.')
      const fieldMessages = Object.values(parsed.fields || {})
      setDealMessages((prev) => ({
        ...prev,
        [deal.id]: {
          type: 'error',
          text:
            fieldMessages.length > 0
              ? `${parsed.message}: ${fieldMessages.join(' · ')}`
              : parsed.message,
        },
      }))
      try {
        const refreshed = await dealsApi.byListing(id)
        const updated = (refreshed.deals || []).find((d) => d.id === deal.id)
        if (updated) {
          setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)))
        }
      } catch {
        // Ignore secondary refresh error
      }
    } finally {
      setSavingId('')
    }
  }

  async function handleCompare() {
    setCompareError('')
    setComparing(true)
    try {
      const dealIds = deals.map((d) => d.id)
      const data = await comparisonsApi.create(id, dealIds)
      setComparison(data.comparison)
    } catch (err) {
      setCompareError(extractApiError(err, 'Could not score and compare deals.').message)
    } finally {
      setComparing(false)
    }
  }

  async function handleConfirmDeal() {
    if (!confirmCandidate) return
    setConfirmError('')
    setConfirmSuccess('')
    setConfirming(true)
    try {
      const data = await listingsApi.confirm(id, confirmCandidate.dealId)
      setListing(data.listing)
      const refreshedDeals = await dealsApi.byListing(id)
      const allDeals = refreshedDeals.deals || []
      setDeals((prev) =>
        prev.map((d) => allDeals.find((updated) => updated.id === d.id) || d),
      )
      setConfirmSuccess(`Confirmed ${confirmCandidate.dealerLabel}. All other quotes marked Not selected.`)
      setConfirmCandidate(null)
    } catch (err) {
      setConfirmError(extractApiError(err, 'Could not confirm this deal.').message)
    } finally {
      setConfirming(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Link
          to={`/buyer/listings/${id}`}
          className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          ← Back to deals received
        </Link>
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6">
          <h1 className="text-lg font-semibold text-red-900">Unable to load comparison</h1>
          <p className="mt-1 text-sm text-red-700">{error}</p>
        </div>
      </div>
    )
  }

  const allVerified =
    deals.length >= 2 && deals.length <= 3 && deals.every((d) => d.extraction?.status === 'VERIFIED')
  const anyDemo =
    deals.some((d) => d.extraction?.demoMode) ||
    Boolean(comparison?.results?.some((r) => r.demoMode))
  const isListingOpen = listing?.status === 'OPEN'

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to={`/buyer/listings/${id}`}
            className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            ← Back to deals received
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Review & compare quotations
          </h1>
          <p className="mt-1 text-sm text-slate-600">{listing?.title}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {anyDemo && <StatusBadge status="DEMO" />}
          {listing?.status && <StatusBadge status={listing.status} />}
          {allVerified && (
            <button
              type="button"
              disabled={comparing}
              onClick={handleCompare}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {comparing
                ? 'Scoring...'
                : comparison
                  ? 'Re-run comparison'
                  : 'Compare & score'}
            </button>
          )}
        </div>
      </div>

      {compareError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {compareError}
        </div>
      )}

      {confirmSuccess && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {confirmSuccess}
        </div>
      )}

      {confirmError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {confirmError}
        </div>
      )}

      {/* Comparison Results (Phase 6) */}
      {comparison && (
        <section className="space-y-6">
          {/* Recommendation card */}
          {(() => {
            const recommended = (comparison.results || []).find(
              (r) => r.dealId === comparison.recommendedDealId,
            )
            if (!recommended) return null
            return (
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex rounded-full bg-indigo-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                        Recommended #1
                      </span>
                      <StatusBadge status={comparison.explanationSource} />
                    </div>
                    <h2 className="mt-3 text-xl font-bold text-slate-900">
                      {recommended.dealerLabel}
                    </h2>
                    <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-700">
                      {comparison.explanation?.summary}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-xs font-medium uppercase text-indigo-700">Total score</p>
                    <p className="text-3xl font-bold text-indigo-900">
                      {Number(recommended.total).toFixed(1)}
                      <span className="text-base font-medium text-indigo-600"> /100</span>
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Adjusted total: {formatINR(recommended.totals?.adjustedTotal)}
                    </p>
                  </div>
                </div>
              </div>
            )
          })()}

          {/* Score table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">Score comparison table</h2>
            </div>
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Rank</th>
                  <th className="px-4 py-3 font-medium">Dealer</th>
                  <th className="px-4 py-3 text-right font-medium">Total</th>
                  <th className="px-4 py-3 text-right font-medium">Price /40</th>
                  <th className="px-4 py-3 text-right font-medium">Cov /25</th>
                  <th className="px-4 py-3 text-right font-medium">Spec /15</th>
                  <th className="px-4 py-3 text-right font-medium">Time /10</th>
                  <th className="px-4 py-3 text-right font-medium">Warr /10</th>
                  <th className="px-4 py-3 text-right font-medium">Adjusted total</th>
                  <th className="px-4 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(comparison.results || []).map((result) => {
                  const dealRecord = deals.find((d) => d.id === result.dealId)
                  const isConfirmed =
                    listing?.confirmedDealId === result.dealId ||
                    dealRecord?.status === 'CONFIRMED'
                  const isNotSelected =
                    listing?.status === 'CLOSED' && !isConfirmed

                  return (
                    <tr
                      key={result.dealId}
                      className={result.rank === 1 ? 'bg-indigo-50/30' : undefined}
                    >
                      <td className="px-4 py-3.5 font-semibold text-slate-900">#{result.rank}</td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">{result.dealerLabel}</p>
                        {(result.missingItems?.length || 0) > 0 && (
                          <p className="text-xs text-amber-700">
                            Missing: {result.missingItems.map((m) => m.name).join(', ')}
                          </p>
                        )}
                        {(result.unmappedItems?.length || 0) > 0 && (
                          <p className="text-xs text-slate-500">
                            +{result.unmappedItems.length} unmapped line(s) (
                            {formatINR(result.totals?.unmappedSubtotal)})
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold text-slate-900">
                        {Number(result.total).toFixed(1)}
                      </td>
                      <td className="px-4 py-3.5 text-right text-slate-700">
                        {Number(result.breakdown?.price || 0).toFixed(1)}
                      </td>
                      <td className="px-4 py-3.5 text-right text-slate-700">
                        {Number(result.breakdown?.coverage || 0).toFixed(1)}
                      </td>
                      <td className="px-4 py-3.5 text-right text-slate-700">
                        {Number(result.breakdown?.specification || 0).toFixed(1)}
                      </td>
                      <td className="px-4 py-3.5 text-right text-slate-700">
                        {Number(result.breakdown?.timeline || 0).toFixed(1)}
                      </td>
                      <td className="px-4 py-3.5 text-right text-slate-700">
                        {Number(result.breakdown?.warranty || 0).toFixed(1)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-medium text-slate-900">
                        {formatINR(result.totals?.adjustedTotal)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {isConfirmed ? (
                          <StatusBadge status="CONFIRMED" />
                        ) : isNotSelected ? (
                          <StatusBadge status="NOT_SELECTED" />
                        ) : (
                          <button
                            type="button"
                            disabled={!isListingOpen || confirming}
                            onClick={() => {
                              setConfirmError('')
                              setConfirmCandidate(result)
                            }}
                            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Confirm
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* In-page confirmation panel */}
          {confirmCandidate && isListingOpen && (
            <div
              role="dialog"
              aria-modal="true"
              className="rounded-2xl border border-indigo-300 bg-white p-6 shadow-md"
            >
              <h3 className="text-lg font-semibold text-slate-900">
                Confirm {confirmCandidate.dealerLabel}?
              </h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Score {Number(confirmCandidate.total).toFixed(1)}/100 · Adjusted total{' '}
                {formatINR(confirmCandidate.totals?.adjustedTotal)}. Confirming closes this listing
                and marks all other quotes as Not selected. This cannot be undone.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={confirming}
                  onClick={handleConfirmDeal}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {confirming ? 'Confirming...' : 'Yes, confirm this deal'}
                </button>
                <button
                  type="button"
                  disabled={confirming}
                  onClick={() => setConfirmCandidate(null)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Bar charts */}
          <ScoreChart results={comparison.results} />

          {/* Per-deal reasons with source lines */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {(comparison.results || []).map((result) => {
              const detail = (comparison.explanation?.perDeal || []).find(
                (item) => item.dealId === result.dealId,
              )
              const sourceLines = (result.data?.items || [])
                .map((it) => it.sourceLine)
                .filter(Boolean)

              return (
                <div
                  key={result.dealId}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-slate-900">
                      #{result.rank} {result.dealerLabel}
                    </h3>
                    <span className="text-sm font-bold text-indigo-700">
                      {Number(result.total).toFixed(1)}
                    </span>
                  </div>

                  <div className="mt-4 space-y-3 text-sm">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                        Strengths
                      </p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-700">
                        {(detail?.strengths || []).map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                        Risks & gaps
                      </p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-700">
                        {(detail?.risks || []).map((risk, idx) => (
                          <li key={idx}>{risk}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {sourceLines.length > 0 && (
                    <div className="mt-auto border-t border-slate-100 pt-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        Source lines
                      </p>
                      <ul className="mt-1 space-y-1 text-[11px] text-slate-500">
                        {sourceLines.map((line, idx) => (
                          <li key={idx} className="truncate" title={line}>
                            {line}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Extraction Review Panel (Phase 5) */}
      <section className="space-y-6">
        <div className="border-t border-slate-200 pt-6">
          <h2 className="text-lg font-semibold text-slate-900">Extraction review panel</h2>
          <p className="mt-1 text-sm text-slate-600">
            Only VERIFIED quotations can be scored. Fix blocking issues, remove any unmapped extra
            lines if desired, and accept warnings before comparing.
          </p>
        </div>

        {deals.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <h3 className="text-lg font-semibold text-slate-900">No extracted quotations yet</h3>
            <p className="mt-2 text-sm text-slate-600">
              Select 2 to 3 deals on the Deals received page and click Analyze to extract them.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {deals.map((deal) => {
              const draft = drafts[deal.id]
              if (!draft) return null

              const flags = deal.extraction?.flags || []
              const blockingFlags = flags.filter((f) => f.severity === 'blocking')
              const warningFlags = flags.filter((f) => f.severity === 'warning')
              const status = deal.extraction?.status || 'NONE'
              const message = dealMessages[deal.id]
              const isSaving = savingId === deal.id

              return (
                <section
                  key={deal.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-slate-900">
                        {deal.dealer?.businessName || deal.dealer?.name || 'Dealer'}
                      </h3>
                      <p className="text-xs text-slate-500">{deal.file.name}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {deal.extraction?.demoMode && <StatusBadge status="DEMO" />}
                      <StatusBadge status={status} />
                    </div>
                  </div>

                  {message && (
                    <div
                      role="alert"
                      className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
                        message.type === 'success'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : message.type === 'warning'
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-red-200 bg-red-50 text-red-700'
                      }`}
                    >
                      {message.text}
                    </div>
                  )}

                  {blockingFlags.length > 0 && (
                    <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4">
                      <p className="text-sm font-semibold text-red-900">
                        Blocking issues ({blockingFlags.length}) — must be fixed
                      </p>
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-red-800">
                        {blockingFlags.map((flag, idx) => (
                          <li key={`${flag.field}-${idx}`}>{flag.message}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {warningFlags.length > 0 && (
                    <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                      <p className="text-sm font-semibold text-amber-900">
                        Warnings ({warningFlags.length}) — review and accept if accurate
                      </p>
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-800">
                        {warningFlags.map((flag, idx) => (
                          <li key={`${flag.field}-${idx}`}>{flag.message}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="mt-5 overflow-x-auto">
                    <h4 className="mb-2 text-sm font-semibold text-slate-900">
                      Extracted item lines
                    </h4>
                    <table className="w-full min-w-[860px] text-left text-xs">
                      <thead className="bg-slate-50 uppercase text-slate-500">
                        <tr>
                          <th className="px-3 py-2 font-medium">Map to listing item</th>
                          <th className="px-3 py-2 font-medium">Description</th>
                          <th className="px-3 py-2 font-medium">Qty</th>
                          <th className="px-3 py-2 font-medium">Unit</th>
                          <th className="px-3 py-2 font-medium">Unit price (₹)</th>
                          <th className="px-3 py-2 font-medium">Amount (₹)</th>
                          <th className="px-3 py-2 font-medium">Spec</th>
                          <th className="px-3 py-2 font-medium">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {draft.items.map((item, idx) => {
                          const isUnmapped = item.listingItemId === ''
                          return (
                            <tr
                              key={idx}
                              className={isUnmapped ? 'bg-amber-50/50 align-top' : 'align-top'}
                            >
                              <td className="px-3 py-2.5">
                                <select
                                  value={item.listingItemId}
                                  disabled={isSaving}
                                  onChange={(e) =>
                                    updateDraft(deal.id, (prev) => ({
                                      ...prev,
                                      items: prev.items.map((it, i) =>
                                        i === idx ? { ...it, listingItemId: e.target.value } : it,
                                      ),
                                    }))
                                  }
                                  className="w-44 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                                >
                                  <option value="">None / Unmapped</option>
                                  {(listing?.items || []).map((li) => (
                                    <option key={li._id} value={li._id}>
                                      {li.name} ({li.quantity} {li.unit})
                                    </option>
                                  ))}
                                </select>
                                {isUnmapped && (
                                  <p className="mt-1 text-[11px] font-medium text-amber-700">
                                    Included in adjusted total & taxed; does not affect coverage
                                  </p>
                                )}
                              </td>
                              <td className="px-3 py-2.5">
                                <input
                                  type="text"
                                  value={item.description}
                                  disabled={isSaving}
                                  onChange={(e) =>
                                    updateDraft(deal.id, (prev) => ({
                                      ...prev,
                                      items: prev.items.map((it, i) =>
                                        i === idx ? { ...it, description: e.target.value } : it,
                                      ),
                                    }))
                                  }
                                  className="w-36 rounded border border-slate-300 px-2 py-1.5 text-xs"
                                />
                                {item.sourceLine && (
                                  <p
                                    className="mt-1 max-w-[160px] truncate text-[11px] text-slate-400"
                                    title={item.sourceLine}
                                  >
                                    Source: {item.sourceLine}
                                  </p>
                                )}
                              </td>
                              <td className="px-3 py-2.5">
                                <input
                                  type="number"
                                  value={item.quantity}
                                  disabled={isSaving}
                                  onChange={(e) =>
                                    updateDraft(deal.id, (prev) => ({
                                      ...prev,
                                      items: prev.items.map((it, i) =>
                                        i === idx ? { ...it, quantity: e.target.value } : it,
                                      ),
                                    }))
                                  }
                                  className="w-16 rounded border border-slate-300 px-2 py-1.5 text-xs"
                                />
                              </td>
                              <td className="px-3 py-2.5">
                                <input
                                  type="text"
                                  value={item.unit}
                                  disabled={isSaving}
                                  onChange={(e) =>
                                    updateDraft(deal.id, (prev) => ({
                                      ...prev,
                                      items: prev.items.map((it, i) =>
                                        i === idx ? { ...it, unit: e.target.value } : it,
                                      ),
                                    }))
                                  }
                                  className="w-16 rounded border border-slate-300 px-2 py-1.5 text-xs"
                                />
                              </td>
                              <td className="px-3 py-2.5">
                                <input
                                  type="number"
                                  value={item.unitPrice}
                                  disabled={isSaving}
                                  onChange={(e) =>
                                    updateDraft(deal.id, (prev) => ({
                                      ...prev,
                                      items: prev.items.map((it, i) =>
                                        i === idx ? { ...it, unitPrice: e.target.value } : it,
                                      ),
                                    }))
                                  }
                                  className="w-24 rounded border border-slate-300 px-2 py-1.5 text-xs"
                                />
                              </td>
                              <td className="px-3 py-2.5">
                                <input
                                  type="number"
                                  value={item.amount}
                                  disabled={isSaving}
                                  onChange={(e) =>
                                    updateDraft(deal.id, (prev) => ({
                                      ...prev,
                                      items: prev.items.map((it, i) =>
                                        i === idx ? { ...it, amount: e.target.value } : it,
                                      ),
                                    }))
                                  }
                                  className="w-24 rounded border border-slate-300 px-2 py-1.5 text-xs"
                                />
                              </td>
                              <td className="px-3 py-2.5">
                                <select
                                  value={item.specMatch}
                                  disabled={isSaving}
                                  onChange={(e) =>
                                    updateDraft(deal.id, (prev) => ({
                                      ...prev,
                                      items: prev.items.map((it, i) =>
                                        i === idx ? { ...it, specMatch: e.target.value } : it,
                                      ),
                                    }))
                                  }
                                  className="w-24 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                                >
                                  <option value="match">match</option>
                                  <option value="mismatch">mismatch</option>
                                  <option value="unclear">unclear</option>
                                </select>
                              </td>
                              <td className="px-3 py-2.5">
                                {isUnmapped && (
                                  <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() =>
                                      updateDraft(deal.id, (prev) => ({
                                        ...prev,
                                        items: prev.items.filter((_, i) => i !== idx),
                                      }))
                                    }
                                    className="rounded border border-red-200 bg-white px-2 py-1 text-[11px] font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                                  >
                                    Remove
                                  </button>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-5">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Tax included?
                      </label>
                      <select
                        value={draft.taxIncluded}
                        disabled={isSaving}
                        onChange={(e) =>
                          updateDraft(deal.id, (prev) => ({ ...prev, taxIncluded: e.target.value }))
                        }
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="null">Unknown</option>
                        <option value="true">Included</option>
                        <option value="false">Excluded</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Tax rate (%)
                      </label>
                      <input
                        type="number"
                        value={draft.taxRatePercent}
                        disabled={isSaving}
                        onChange={(e) =>
                          updateDraft(deal.id, (prev) => ({
                            ...prev,
                            taxRatePercent: e.target.value,
                          }))
                        }
                        className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Delivery days
                      </label>
                      <input
                        type="number"
                        value={draft.deliveryDays}
                        disabled={isSaving}
                        onChange={(e) =>
                          updateDraft(deal.id, (prev) => ({
                            ...prev,
                            deliveryDays: e.target.value,
                          }))
                        }
                        className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      {draft.deliverySource && (
                        <p
                          className="mt-1 truncate text-[11px] text-slate-400"
                          title={draft.deliverySource}
                        >
                          {draft.deliverySource}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Warranty (months)
                      </label>
                      <input
                        type="number"
                        value={draft.warrantyMonths}
                        disabled={isSaving}
                        onChange={(e) =>
                          updateDraft(deal.id, (prev) => ({
                            ...prev,
                            warrantyMonths: e.target.value,
                          }))
                        }
                        className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      {draft.warrantySource && (
                        <p
                          className="mt-1 truncate text-[11px] text-slate-400"
                          title={draft.warrantySource}
                        >
                          {draft.warrantySource}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Stated total (₹)
                      </label>
                      <input
                        type="number"
                        value={draft.statedTotal}
                        disabled={isSaving}
                        onChange={(e) =>
                          updateDraft(deal.id, (prev) => ({
                            ...prev,
                            statedTotal: e.target.value,
                          }))
                        }
                        className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => saveDeal(deal, false)}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSaving ? 'Saving...' : 'Save & re-verify'}
                    </button>
                    {blockingFlags.length === 0 && warningFlags.length > 0 && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => saveDeal(deal, true)}
                        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isSaving ? 'Verifying...' : 'Accept warnings & verify'}
                      </button>
                    )}
                  </div>
                </section>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
