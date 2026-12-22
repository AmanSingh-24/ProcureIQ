// Unit tests verifying all ProcureIQ scoring formulas, edge cases, and tie-breaking.
import { describe, expect, it } from 'vitest'
import { score } from '../src/engine/score.js'

const BASE_LISTING = {
  maxDays: 30,
  requiredWarrantyMonths: 12,
  items: [
    { _id: 'paint', name: 'Paint', quantity: 1, budget: 18000 },
    { _id: 'tiles', name: 'Tiles', quantity: 1, budget: 28000 },
    { _id: 'wardrobe', name: 'Wardrobe', quantity: 1, budget: 40000 },
  ],
}

describe('score engine', () => {
  it('matches spec example A = 99.0 and B = 76.7 with adjusted total 79000', () => {
    const output = score({
      listing: BASE_LISTING,
      deals: [
        {
          dealId: 'A',
          data: {
            items: [
              { listingItemId: 'paint', unitPrice: 16000, specMatch: 'match' },
              { listingItemId: 'tiles', unitPrice: 27000, specMatch: 'match' },
              { listingItemId: 'wardrobe', unitPrice: 38000, specMatch: 'match' },
            ],
            taxIncluded: true,
            taxRatePercent: null,
            extraCharges: [],
            deliveryDays: 28,
            warrantyMonths: 12,
          },
        },
        {
          dealId: 'B',
          data: {
            items: [
              { listingItemId: 'paint', unitPrice: 14000, specMatch: 'match' },
              { listingItemId: 'tiles', unitPrice: 25000, specMatch: 'match' },
            ],
            taxIncluded: true,
            taxRatePercent: null,
            extraCharges: [],
            deliveryDays: 35,
            warrantyMonths: 6,
          },
        },
      ],
    })

    const dealA = output.results.find((r) => r.dealId === 'A')
    const dealB = output.results.find((r) => r.dealId === 'B')

    expect(output.lowestAdjustedTotal).toBe(79000)
    expect(output.recommendedDealId).toBe('A')

    expect(dealA.rank).toBe(1)
    expect(dealA.totals.adjustedTotal).toBe(81000)
    expect(dealA.total).toBe(99.0)

    expect(dealB.rank).toBe(2)
    expect(dealB.totals.quotedSubtotal).toBe(39000)
    expect(dealB.totals.missingItemsBudget).toBe(40000)
    expect(dealB.totals.adjustedTotal).toBe(79000)
    expect(dealB.total).toBe(76.7)
    expect(dealB.missingItems).toEqual([
      { listingItemId: 'wardrobe', name: 'Wardrobe', budget: 40000 },
    ])
  })

  it('adds tax when taxIncluded is false using unitPrice * listing quantity', () => {
    const listing = {
      maxDays: 30,
      requiredWarrantyMonths: 12,
      items: [{ _id: 'tiles', name: 'Tiles', quantity: 100, budget: 25000 }],
    }

    const output = score({
      listing,
      deals: [
        {
          dealId: 'tax-excl',
          data: {
            items: [{ listingItemId: 'tiles', unitPrice: 200, specMatch: 'match' }],
            taxIncluded: false,
            taxRatePercent: 18,
            extraCharges: [],
            deliveryDays: 30,
            warrantyMonths: 12,
          },
        },
      ],
    })

    const deal = output.results[0]
    expect(deal.totals.lineSubtotal).toBe(20000)
    expect(deal.totals.taxAmount).toBe(3600)
    expect(deal.totals.quotedSubtotal).toBe(23600)
    expect(deal.totals.adjustedTotal).toBe(23600)
    expect(deal.total).toBe(100.0)
  })

  it('treats extra charges as tax-inclusive even when taxIncluded is false', () => {
    const listing = {
      maxDays: 30,
      requiredWarrantyMonths: 12,
      items: [{ _id: 'paint', name: 'Paint', quantity: 10, budget: 20000 }],
    }

    const output = score({
      listing,
      deals: [
        {
          dealId: 'with-extras',
          data: {
            items: [{ listingItemId: 'paint', unitPrice: 1000, specMatch: 'match' }],
            taxIncluded: false,
            taxRatePercent: 18,
            extraCharges: [
              { label: 'Delivery', amount: 1500 },
              { label: 'Unloading', amount: 500 },
            ],
            deliveryDays: 25,
            warrantyMonths: 12,
          },
        },
      ],
    })

    const deal = output.results[0]
    expect(deal.totals.lineSubtotal).toBe(10000)
    expect(deal.totals.taxAmount).toBe(1800)
    expect(deal.totals.quotedSubtotal).toBe(11800)
    expect(deal.totals.extraChargesTotal).toBe(2000)
    // Tax must NOT be applied to extraCharges
    expect(deal.totals.adjustedTotal).toBe(13800)
  })

  it('scores timeline as 0 when deliveryDays is missing', () => {
    const output = score({
      listing: {
        maxDays: 30,
        requiredWarrantyMonths: 12,
        items: [{ _id: 'paint', name: 'Paint', quantity: 1, budget: 18000 }],
      },
      deals: [
        {
          dealId: 'no-delivery',
          data: {
            items: [{ listingItemId: 'paint', unitPrice: 15000, specMatch: 'match' }],
            taxIncluded: true,
            taxRatePercent: null,
            extraCharges: [],
            deliveryDays: null,
            warrantyMonths: 12,
          },
        },
      ],
    })

    const deal = output.results[0]
    expect(deal.breakdown.timeline).toBe(0)
    expect(deal.total).toBe(90.0)
  })

  it('scores warranty as 0 when warrantyMonths is missing and warranty is required', () => {
    const output = score({
      listing: {
        maxDays: 30,
        requiredWarrantyMonths: 12,
        items: [{ _id: 'paint', name: 'Paint', quantity: 1, budget: 18000 }],
      },
      deals: [
        {
          dealId: 'no-warranty',
          data: {
            items: [{ listingItemId: 'paint', unitPrice: 15000, specMatch: 'match' }],
            taxIncluded: true,
            taxRatePercent: null,
            extraCharges: [],
            deliveryDays: 20,
            warrantyMonths: null,
          },
        },
      ],
    })

    const deal = output.results[0]
    expect(deal.breakdown.warranty).toBe(0)
    expect(deal.total).toBe(90.0)
  })

  it('scores warranty as 10 when requiredWarrantyMonths is 0 even if deal warranty is missing', () => {
    const output = score({
      listing: {
        maxDays: 30,
        requiredWarrantyMonths: 0,
        items: [{ _id: 'paint', name: 'Paint', quantity: 1, budget: 18000 }],
      },
      deals: [
        {
          dealId: 'zero-req',
          data: {
            items: [{ listingItemId: 'paint', unitPrice: 15000, specMatch: 'match' }],
            taxIncluded: true,
            taxRatePercent: null,
            extraCharges: [],
            deliveryDays: 30,
            warrantyMonths: null,
          },
        },
      ],
    })

    const deal = output.results[0]
    expect(deal.breakdown.warranty).toBe(10)
    expect(deal.total).toBe(100.0)
  })

  it('breaks ties in favor of the lower adjusted total', () => {
    // Both deals tie at 95.0:
    // Lower (10000): price 40, coverage 25, spec 15, timeline 5 (35d vs 30d), warranty 10 = 95.0
    // Higher (11428.57): price 35, coverage 25, spec 15, timeline 10 (30d vs 30d), warranty 10 = 95.0
    const output = score({
      listing: {
        maxDays: 30,
        requiredWarrantyMonths: 12,
        items: [{ _id: 'paint', name: 'Paint', quantity: 1, budget: 18000 }],
      },
      deals: [
        {
          dealId: 'higher',
          data: {
            items: [{ listingItemId: 'paint', unitPrice: 11428.57142857143, specMatch: 'match' }],
            taxIncluded: true,
            taxRatePercent: null,
            extraCharges: [],
            deliveryDays: 30,
            warrantyMonths: 12,
          },
        },
        {
          dealId: 'lower',
          data: {
            items: [{ listingItemId: 'paint', unitPrice: 10000, specMatch: 'match' }],
            taxIncluded: true,
            taxRatePercent: null,
            extraCharges: [],
            deliveryDays: 35,
            warrantyMonths: 12,
          },
        },
      ],
    })

    expect(output.results[0].total).toBe(95.0)
    expect(output.results[1].total).toBe(95.0)
    expect(output.results[0].dealId).toBe('lower')
    expect(output.results[1].dealId).toBe('higher')
    expect(output.recommendedDealId).toBe('lower')
  })

  it('counts only specMatch === "match" toward specification score', () => {
    const output = score({
      listing: {
        maxDays: 30,
        requiredWarrantyMonths: 12,
        items: [
          { _id: 'a', name: 'A', quantity: 1, budget: 1000 },
          { _id: 'b', name: 'B', quantity: 1, budget: 1000 },
          { _id: 'c', name: 'C', quantity: 1, budget: 1000 },
        ],
      },
      deals: [
        {
          dealId: 'mixed-spec',
          data: {
            items: [
              { listingItemId: 'a', unitPrice: 1000, specMatch: 'match' },
              { listingItemId: 'b', unitPrice: 1000, specMatch: 'mismatch' },
              { listingItemId: 'c', unitPrice: 1000, specMatch: 'unclear' },
            ],
            taxIncluded: true,
            taxRatePercent: null,
            extraCharges: [],
            deliveryDays: 30,
            warrantyMonths: 12,
          },
        },
      ],
    })

    expect(output.results[0].counts.matchingItems).toBe(1)
    expect(output.results[0].breakdown.specification).toBe(5)
    expect(output.results[0].total).toBe(90.0)
  })

  it('includes unmapped quoted lines (listingItemId null) in adjusted total and tax without affecting coverage or specification', () => {
    const listing = {
      maxDays: 30,
      requiredWarrantyMonths: 12,
      items: [
        { _id: 'paint', name: 'Paint', quantity: 1, budget: 18000 },
        { _id: 'tiles', name: 'Tiles', quantity: 1, budget: 28000 },
      ],
    }

    const output = score({
      listing,
      deals: [
        {
          dealId: 'with-unmapped',
          data: {
            items: [
              { listingItemId: 'paint', description: 'Paint', quantity: 1, unitPrice: 10000, specMatch: 'match' },
              { listingItemId: null, description: 'Site cleanup kit', quantity: 2, unitPrice: 500, specMatch: 'match' },
            ],
            taxIncluded: false,
            taxRatePercent: 18,
            extraCharges: [],
            deliveryDays: 30,
            warrantyMonths: 12,
          },
        },
      ],
    })

    const deal = output.results[0]
    // Mapped paint (10000) + unmapped cleanup kit (2 * 500 = 1000) = 11000
    expect(deal.totals.unmappedSubtotal).toBe(1000)
    expect(deal.totals.lineSubtotal).toBe(11000)
    // 18% tax applies to both mapped and unmapped lines: 11000 * 0.18 = 1980
    expect(deal.totals.taxAmount).toBe(1980)
    expect(deal.totals.quotedSubtotal).toBe(12980)
    // Plus missing tiles budget (28000)
    expect(deal.totals.adjustedTotal).toBe(40980)
    // Unmapped line does NOT affect coverage or specification (1 of 2 listing items)
    expect(deal.counts.quotedItems).toBe(1)
    expect(deal.counts.matchingItems).toBe(1)
    expect(deal.counts.unmappedCount).toBe(1)
    expect(deal.breakdown.coverage).toBe(12.5)
    expect(deal.breakdown.specification).toBe(7.5)
    expect(deal.total).toBe(80.0)
  })
})
