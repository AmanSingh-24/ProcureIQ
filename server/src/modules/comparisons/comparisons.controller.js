// Request handlers for quote extraction (Phase 5; scoring/explanation in Phase 6).
import { extract } from '../../engine/extract.js'
import { readDocument } from '../../engine/readDocument.js'
import { verify } from '../../engine/verify.js'
import { Deal } from '../../models/Deal.js'
import { Listing } from '../../models/Listing.js'
import { ApiError } from '../../utils/ApiError.js'
import { readBufferFromGridFS } from '../../utils/gridfs.js'
import { serializeDeal } from '../deals/deals.controller.js'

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

  // Keep original dealIds order.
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
