// Request handlers for quote extraction, deterministic scoring, explanation, and retrieval.
import mongoose from 'mongoose'
import { explain } from '../../engine/explain.js'
import { extract } from '../../engine/extract.js'
import { readDocument } from '../../engine/readDocument.js'
import { score } from '../../engine/score.js'
import { verify } from '../../engine/verify.js'
import { Comparison } from '../../models/Comparison.js'
import { Deal } from '../../models/Deal.js'
import { Listing } from '../../models/Listing.js'
import { ApiError } from '../../utils/ApiError.js'
import { readBufferFromGridFS } from '../../utils/gridfs.js'
import { serializeDeal } from '../deals/deals.controller.js'

function serializeComparison(comparison) {
  return {
    id: comparison._id.toString(),
    listingId: comparison.listingId.toString(),
    buyerId: comparison.buyerId.toString(),
    dealIds: (comparison.dealIds || []).map((id) => id.toString()),
    lowestAdjustedTotal: comparison.lowestAdjustedTotal,
    results: comparison.results || [],
    recommendedDealId: comparison.recommendedDealId.toString(),
    explanation: comparison.explanation,
    explanationSource: comparison.explanationSource,
    createdAt: comparison.createdAt,
    updatedAt: comparison.updatedAt,
  }
}

export async function extractDeals(req, res) {
  const { listingId, dealIds, force = false } = req.body

  const listing = await Listing.findById(listingId).lean()
  if (!listing) {
    throw new ApiError(404, 'Listing not found')
  }
  if (listing.buyerId.toString() !== req.user.id) {
    throw new ApiError(403, 'You do not have permission to analyze deals for this listing')
  }

  const deals = await Deal.find({
    _id: { $in: dealIds },
    listingId: listing._id,
  }).populate('dealerId', 'name businessName email')

  if (deals.length !== dealIds.length) {
    throw new ApiError(404, 'One or more selected deals were not found for this listing')
  }

  const dealMap = new Map(deals.map((deal) => [deal._id.toString(), deal]))
  const orderedDeals = dealIds.map((id) => dealMap.get(id))

  for (const deal of orderedDeals) {
    const alreadyVerified = deal.extraction?.status === 'VERIFIED'
    const alreadyExtracted = deal.extraction?.status === 'NEEDS_REVIEW' && deal.extraction?.data
    if ((alreadyVerified || alreadyExtracted) && !force) {
      continue
    }

    const buffer = await readBufferFromGridFS(deal.file.gridFsId)
    const documentText = await readDocument(buffer, deal.file.mimeType)

    const { data: extractedData, demoMode } = await extract({
      listingItems: listing.items,
      documentText,
      sha256: deal.file.sha256,
    })

    const verified = verify({
      data: extractedData,
      listing,
      documentText,
    })

    deal.extraction = {
      status: verified.status,
      data: verified.data,
      flags: verified.flags,
      demoMode: Boolean(demoMode),
    }
    await deal.save()
  }

  res.status(200).json({
    data: {
      listingId: listing._id.toString(),
      deals: orderedDeals.map(serializeDeal),
    },
  })
}

export async function createComparison(req, res) {
  const { listingId, dealIds } = req.body

  const listing = await Listing.findById(listingId).lean()
  if (!listing) {
    throw new ApiError(404, 'Listing not found')
  }
  if (listing.buyerId.toString() !== req.user.id) {
    throw new ApiError(403, 'You do not have permission to compare deals for this listing')
  }

  const deals = await Deal.find({
    _id: { $in: dealIds },
    listingId: listing._id,
  }).populate('dealerId', 'name businessName email')

  if (deals.length !== dealIds.length) {
    throw new ApiError(404, 'One or more selected deals were not found for this listing')
  }

  const dealMap = new Map(deals.map((deal) => [deal._id.toString(), deal]))
  const orderedDeals = dealIds.map((id) => dealMap.get(id))

  // Never pass unverified data to score.js.
  const unverified = orderedDeals.filter((deal) => deal.extraction?.status !== 'VERIFIED')
  if (unverified.length > 0) {
    const names = unverified
      .map((d) => d.dealerId?.businessName || d.dealerId?.name || d._id.toString())
      .join(', ')
    throw new ApiError(
      400,
      `All selected deals must be VERIFIED before scoring. Pending review: ${names}`,
    )
  }

  const scored = score({
    listing,
    deals: orderedDeals.map((deal) => ({
      dealId: deal._id.toString(),
      data: deal.extraction.data,
    })),
  })

  const enrichedResults = scored.results.map((result) => {
    const deal = dealMap.get(result.dealId)
    return {
      ...result,
      dealerLabel: deal?.dealerId?.businessName || deal?.dealerId?.name || 'Dealer',
      dealerName: deal?.dealerId?.name || '',
      fileName: deal?.file?.name || '',
      demoMode: Boolean(deal?.extraction?.demoMode),
      flags: deal?.extraction?.flags || [],
    }
  })

  const { explanation, explanationSource } = await explain({
    listing,
    results: enrichedResults,
    recommendedDealId: scored.recommendedDealId,
    lowestAdjustedTotal: scored.lowestAdjustedTotal,
  })

  const comparison = await Comparison.create({
    listingId: listing._id,
    buyerId: req.user.id,
    dealIds: orderedDeals.map((deal) => deal._id),
    lowestAdjustedTotal: scored.lowestAdjustedTotal,
    results: enrichedResults,
    recommendedDealId: scored.recommendedDealId,
    explanation,
    explanationSource,
  })

  res.status(201).json({
    data: {
      comparison: serializeComparison(comparison),
    },
  })
}

export async function getLatestComparison(req, res) {
  const { listingId } = req.params
  if (!mongoose.isValidObjectId(listingId)) {
    throw new ApiError(400, 'Invalid listing ID')
  }

  const listing = await Listing.findById(listingId).select('_id buyerId').lean()
  if (!listing) {
    throw new ApiError(404, 'Listing not found')
  }
  if (listing.buyerId.toString() !== req.user.id) {
    throw new ApiError(403, 'You do not have permission to view comparisons for this listing')
  }

  const comparison = await Comparison.findOne({ listingId: listing._id })
    .sort({ createdAt: -1 })
    .lean()

  res.status(200).json({
    data: {
      comparison: comparison ? serializeComparison(comparison) : null,
    },
  })
}
