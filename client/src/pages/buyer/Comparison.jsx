// Buyer extraction review panel for fixing blocking flags and accepting warnings before scoring.
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { dealsApi } from '../../api/deals.js'
import { extractApiError } from '../../api/http.js'
import { listingsApi } from '../../api/listings.js'
import StatusBadge from '../../components/StatusBadge.jsx'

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
  const nullableNum = (value) => (value === '' || value === null || value === undefined ? null : Number(value))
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
  const requestedIds = (searchParams.get('deals') || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)

  const [listing, setListing] = useState(null)
  const [deals, setDeals] = useState([])
  const [drafts, setDrafts] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [savingId, setSavingId] = useState('')
  const [dealMessages, setDealMessages] = useState({})

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [listingData, dealsData] = await Promise.all([
        listingsApi.getById(id),
        dealsApi.byListing(id),
      ])
      setListing(listingData.listing)

      const allDeals = dealsData.deals || []
      const filtered =
        requestedIds.length > 0
          ? requestedIds
              .map((dealId) => allDeals.find((d) => d.id === dealId))
              .filter(Boolean)
          : allDeals.filter((d) => d.extraction?.status && d.extraction.status !== 'NONE')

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
  }, [id, searchParams.toString()])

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
          text: fieldMessages.length > 0 ? `${parsed.message}: ${fieldMessages.join(' · ')}` : parsed.message,
        },
      }))
      // Refresh flags saved by the server on blocking rejection
      try {
        const refreshed = await dealsApi.byListing(id)
        const updated = (refreshed.deals || []).find((d) => d.id === deal.id)
        if (updated) {
          setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)))
        }
      } catch {
        // Keep existing state if refresh fails
      }
    } finally {
      setSavingId('')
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
        <Link to={`/buyer/listings/${id}`} className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
          ← Back to deals received
        </Link>
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6">
          <h1 className="text-lg font-semibold text-red-900">Unable to load review panel</h1>
          <p className="mt-1 text-sm text-red-700">{error}</p>
        </div>
      </div>
    )
  }

  const allVerified = deals.length > 0 && deals.every((d) => d.extraction?.status === 'VERIFIED')

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to={`/buyer/listings/${id}`}
            className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            ← Back to deals received
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Review extracted quotations
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {listing?.title} · Fix any blocking issues and accept warnings before scoring.
          </p>
        </div>
        {allVerified && <StatusBadge status="VERIFIED" />}
      </div>

      {deals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h2 className="text-lg font-semibold text-slate-900">No extracted quotations yet</h2>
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
                    <h2 className="text-lg font-semibold text-slate-900">
                      {deal.dealer?.businessName || deal.dealer?.name || 'Dealer'}
                    </h2>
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

                {/* Items table */}
                <div className="mt-5 overflow-x-auto">
                  <h3 className="mb-2 text-sm font-semibold text-slate-900">Extracted item lines</h3>
                  <table className="w-full min-w-[820px] text-left text-xs">
                    <thead className="bg-slate-50 uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2 font-medium">Map to listing item</th>
                        <th className="px-3 py-2 font-medium">Description</th>
                        <th className="px-3 py-2 font-medium">Qty</th>
                        <th className="px-3 py-2 font-medium">Unit</th>
                        <th className="px-3 py-2 font-medium">Unit price (₹)</th>
                        <th className="px-3 py-2 font-medium">Amount (₹)</th>
                        <th className="px-3 py-2 font-medium">Spec</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {draft.items.map((item, idx) => {
                        const isUnmapped = item.listingItemId === ''
                        return (
                          <tr key={idx} className={isUnmapped ? 'bg-amber-50/50 align-top' : 'align-top'}>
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
                                  No matching listing item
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
                                className="w-40 rounded border border-slate-300 px-2 py-1.5 text-xs"
                              />
                              {item.sourceLine && (
                                <p className="mt-1 max-w-[180px] truncate text-[11px] text-slate-400" title={item.sourceLine}>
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
                                className="w-20 rounded border border-slate-300 px-2 py-1.5 text-xs"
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
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Terms */}
                <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Tax included?</label>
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
                    <label className="block text-xs font-medium text-slate-700">Tax rate (%)</label>
                    <input
                      type="number"
                      value={draft.taxRatePercent}
                      disabled={isSaving}
                      onChange={(e) =>
                        updateDraft(deal.id, (prev) => ({ ...prev, taxRatePercent: e.target.value }))
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">Delivery days</label>
                    <input
                      type="number"
                      value={draft.deliveryDays}
                      disabled={isSaving}
                      onChange={(e) =>
                        updateDraft(deal.id, (prev) => ({ ...prev, deliveryDays: e.target.value }))
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    {draft.deliverySource && (
                      <p className="mt-1 truncate text-[11px] text-slate-400" title={draft.deliverySource}>
                        {draft.deliverySource}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">Warranty (months)</label>
                    <input
                      type="number"
                      value={draft.warrantyMonths}
                      disabled={isSaving}
                      onChange={(e) =>
                        updateDraft(deal.id, (prev) => ({ ...prev, warrantyMonths: e.target.value }))
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    {draft.warrantySource && (
                      <p className="mt-1 truncate text-[11px] text-slate-400" title={draft.warrantySource}>
                        {draft.warrantySource}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">Stated total (₹)</label>
                    <input
                      type="number"
                      value={draft.statedTotal}
                      disabled={isSaving}
                      onChange={(e) =>
                        updateDraft(deal.id, (prev) => ({ ...prev, statedTotal: e.target.value }))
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

          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-600">
            Scoring, AI explanation, charts, and deal confirmation will be enabled in Phase 6 once
            all selected quotations are verified.
          </div>
        </div>
      )}
    </div>
  )
}
