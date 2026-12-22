// Pure scoring engine calculating normalized quote totals, component scores, and rankings.

function round1(value) {
  return Math.round((value + Number.EPSILON) * 10) / 10
}

function isPresentNumber(value) {
  return typeof value === 'number' && Number.isFinite(value)
}

export function calculateDealTotals(listing, data) {
  const listingItems = Array.isArray(listing?.items) ? listing.items : []
  const listingItemMap = new Map(
    listingItems.map((item) => [String(item._id ?? item.id), item]),
  )

  const quotedByListingId = new Map()
  const unmappedItems = []
  let unmappedSubtotal = 0

  for (const quotedItem of Array.isArray(data?.items) ? data.items : []) {
    if (quotedItem?.listingItemId === null || quotedItem?.listingItemId === undefined || quotedItem?.listingItemId === '') {
      const qty = isPresentNumber(quotedItem?.quantity) ? quotedItem.quantity : 1
      const unitPrice = Number(quotedItem?.unitPrice) || 0
      const lineCost = unitPrice * qty
      unmappedSubtotal += lineCost
      unmappedItems.push({
        description: quotedItem?.description ?? '',
        quantity: qty,
        unit: quotedItem?.unit ?? null,
        unitPrice,
        lineCost,
        sourceLine: quotedItem?.sourceLine ?? '',
      })
      continue
    }

    const key = String(quotedItem.listingItemId)
    if (!listingItemMap.has(key)) continue
    quotedByListingId.set(key, quotedItem)
  }

  let mappedLineSubtotal = 0
  let matchingItems = 0
  const missingItems = []

  for (const [id, listingItem] of listingItemMap.entries()) {
    const quotedItem = quotedByListingId.get(id)
    if (!quotedItem) {
      missingItems.push({
        listingItemId: id,
        name: listingItem.name ?? '',
        budget: Number(listingItem.budget) || 0,
      })
      continue
    }

    const lineCost = Number(quotedItem.unitPrice) * Number(listingItem.quantity)
    mappedLineSubtotal += lineCost

    if (quotedItem.specMatch === 'match') {
      matchingItems += 1
    }
  }

  // Unmapped quoted lines are included in lineSubtotal and taxed like other quoted lines.
  const lineSubtotal = mappedLineSubtotal + unmappedSubtotal

  const taxIncluded = data?.taxIncluded !== false
  const taxRatePercent = isPresentNumber(data?.taxRatePercent) ? data.taxRatePercent : 0
  const taxAmount = taxIncluded ? 0 : lineSubtotal * (taxRatePercent / 100)
  const quotedSubtotal = lineSubtotal + taxAmount

  const extraChargesTotal = (Array.isArray(data?.extraCharges) ? data.extraCharges : []).reduce(
    (sum, charge) => sum + (Number(charge?.amount) || 0),
    0,
  )

  const missingItemsBudget = missingItems.reduce((sum, item) => sum + item.budget, 0)
  const adjustedTotal = quotedSubtotal + extraChargesTotal + missingItemsBudget

  return {
    totals: {
      lineSubtotal,
      unmappedSubtotal,
      taxAmount,
      quotedSubtotal,
      extraChargesTotal,
      missingItemsBudget,
      adjustedTotal,
    },
    counts: {
      totalItems: listingItems.length,
      quotedItems: quotedByListingId.size,
      matchingItems,
      unmappedCount: unmappedItems.length,
    },
    missingItems,
    unmappedItems,
  }
}

export function score({ listing, deals }) {
  const safeDeals = Array.isArray(deals) ? deals : []
  if (safeDeals.length === 0) {
    return {
      lowestAdjustedTotal: 0,
      recommendedDealId: null,
      results: [],
    }
  }

  const prepared = safeDeals.map((deal) => ({
    dealId: String(deal.dealId),
    data: deal.data,
    ...calculateDealTotals(listing, deal.data),
  }))

  const lowestAdjustedTotal = Math.min(...prepared.map((entry) => entry.totals.adjustedTotal))
  const maxDays = Number(listing?.maxDays) || 0
  const requiredWarrantyMonths = Number(listing?.requiredWarrantyMonths) || 0

  const scored = prepared.map((entry) => {
    const { totalItems, quotedItems, matchingItems } = entry.counts
    const thisAdjustedTotal = entry.totals.adjustedTotal

    const price =
      thisAdjustedTotal > 0 ? (40 * lowestAdjustedTotal) / thisAdjustedTotal : 0
    const coverage = totalItems > 0 ? (25 * quotedItems) / totalItems : 0
    const specification = totalItems > 0 ? (15 * matchingItems) / totalItems : 0

    const deliveryDays = entry.data?.deliveryDays
    const timeline = isPresentNumber(deliveryDays)
      ? Math.max(0, 10 - Math.max(0, deliveryDays - maxDays))
      : 0

    const warrantyMonths = entry.data?.warrantyMonths
    let warranty = 0
    if (requiredWarrantyMonths === 0) {
      warranty = 10
    } else if (isPresentNumber(warrantyMonths)) {
      warranty = 10 * Math.min(1, warrantyMonths / requiredWarrantyMonths)
    }

    const total = round1(price + coverage + specification + timeline + warranty)

    return {
      dealId: entry.dealId,
      total,
      breakdown: {
        price,
        coverage,
        specification,
        timeline,
        warranty,
      },
      totals: entry.totals,
      counts: entry.counts,
      missingItems: entry.missingItems,
      unmappedItems: entry.unmappedItems,
      data: entry.data,
    }
  })

  scored.sort((a, b) => {
    if (b.total !== a.total) {
      return b.total - a.total
    }
    if (a.totals.adjustedTotal !== b.totals.adjustedTotal) {
      return a.totals.adjustedTotal - b.totals.adjustedTotal
    }
    return a.dealId.localeCompare(b.dealId)
  })

  const results = scored.map((entry, index) => ({
    rank: index + 1,
    ...entry,
  }))

  return {
    lowestAdjustedTotal,
    recommendedDealId: results[0]?.dealId ?? null,
    results,
  }
}
