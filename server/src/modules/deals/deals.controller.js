// Request handlers for uploading, replacing, listing, and downloading dealer quote deals.
import mongoose from 'mongoose'
import { readDocument } from '../../engine/readDocument.js'
import { verify } from '../../engine/verify.js'
import { validateQuoteFile } from '../../middleware/upload.js'
import { Deal } from '../../models/Deal.js'
import { Listing } from '../../models/Listing.js'
import { ApiError } from '../../utils/ApiError.js'
import {
  deleteFromGridFS,
  openGridFSDownloadStream,
  readBufferFromGridFS,
  uploadBufferToGridFS,
} from '../../utils/gridfs.js'

export function serializeDeal(deal) {
  const listingObj =
    deal.listingId && typeof deal.listingId === 'object' && deal.listingId.title
      ? {
          id: deal.listingId._id.toString(),
          title: deal.listingId.title,
          location: deal.listingId.location || '',
          status: deal.listingId.status,
          maxDays: deal.listingId.maxDays,
          requiredWarrantyMonths: deal.listingId.requiredWarrantyMonths,
        }
      : null

  const dealerObj =
    deal.dealerId && typeof deal.dealerId === 'object' && deal.dealerId.name
      ? {
          id: deal.dealerId._id.toString(),
          name: deal.dealerId.name,
          businessName: deal.dealerId.businessName || '',
          email: deal.dealerId.email || '',
        }
      : null

  return {
    id: deal._id.toString(),
    listingId: listingObj ? listingObj.id : deal.listingId.toString(),
    ...(listingObj ? { listing: listingObj } : {}),
    dealerId: dealerObj ? dealerObj.id : deal.dealerId.toString(),
    ...(dealerObj ? { dealer: dealerObj } : {}),
    status: deal.status,
    file: {
      gridFsId: deal.file.gridFsId.toString(),
      name: deal.file.name,
      mimeType: deal.file.mimeType,
      size: deal.file.size,
      sha256: deal.file.sha256,
    },
    extraction: {
      status: deal.extraction?.status || 'NONE',
      data: deal.extraction?.data ?? null,
      flags: deal.extraction?.flags ?? [],
      demoMode: Boolean(deal.extraction?.demoMode),
    },
    createdAt: deal.createdAt,
    updatedAt: deal.updatedAt,
  }
}

export async function createDeal(req, res) {
  const { listingId } = req.body

  // Validate file before any DB or GridFS write.
  const validatedFile = validateQuoteFile(req.file)

  const listing = await Listing.findById(listingId).select('_id status').lean()
  if (!listing) {
    throw new ApiError(404, 'Listing not found')
  }
  if (listing.status !== 'OPEN') {
    throw new ApiError(409, 'Cannot submit a quote for a closed listing')
  }

  const existing = await Deal.exists({ listingId: listing._id, dealerId: req.user.id })
  if (existing) {
    throw new ApiError(409, 'You have already submitted a quote for this listing')
  }

  const gridFsId = await uploadBufferToGridFS({
    buffer: validatedFile.buffer,
    filename: validatedFile.name,
    contentType: validatedFile.mimeType,
    metadata: {
      listingId: listing._id.toString(),
      dealerId: req.user.id,
      sha256: validatedFile.sha256,
    },
  })

  try {
    const deal = await Deal.create({
      listingId: listing._id,
      dealerId: req.user.id,
      status: 'SUBMITTED',
      file: {
        gridFsId,
        name: validatedFile.name,
        mimeType: validatedFile.mimeType,
        size: validatedFile.size,
        sha256: validatedFile.sha256,
      },
      extraction: {
        status: 'NONE',
        data: null,
        flags: [],
      },
    })

    res.status(201).json({
      data: {
        deal: serializeDeal(deal),
      },
    })
  } catch (err) {
    await deleteFromGridFS(gridFsId).catch(() => {})
    if (err?.code === 11000) {
      throw new ApiError(409, 'You have already submitted a quote for this listing')
    }
    throw err
  }
}

export async function replaceDealFile(req, res) {
  const { id } = req.params
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid deal ID')
  }

  // Validate file before mutating GridFS or DB.
  const validatedFile = validateQuoteFile(req.file)

  const deal = await Deal.findById(id)
  if (!deal) {
    throw new ApiError(404, 'Deal not found')
  }

  if (deal.dealerId.toString() !== req.user.id) {
    throw new ApiError(403, 'You do not have permission to modify this deal')
  }

  const listing = await Listing.findById(deal.listingId).select('_id status').lean()
  if (!listing) {
    throw new ApiError(404, 'Listing not found')
  }
  if (listing.status !== 'OPEN') {
    throw new ApiError(409, 'Cannot replace the file after the listing is closed')
  }
  if ((deal.extraction?.status || 'NONE') !== 'NONE') {
    throw new ApiError(409, 'Cannot replace the file after extraction has started')
  }

  const oldGridFsId = deal.file.gridFsId

  const newGridFsId = await uploadBufferToGridFS({
    buffer: validatedFile.buffer,
    filename: validatedFile.name,
    contentType: validatedFile.mimeType,
    metadata: {
      listingId: deal.listingId.toString(),
      dealerId: req.user.id,
      sha256: validatedFile.sha256,
    },
  })

  try {
    deal.file = {
      gridFsId: newGridFsId,
      name: validatedFile.name,
      mimeType: validatedFile.mimeType,
      size: validatedFile.size,
      sha256: validatedFile.sha256,
    }
    await deal.save()
  } catch (err) {
    await deleteFromGridFS(newGridFsId).catch(() => {})
    throw err
  }

  await deleteFromGridFS(oldGridFsId).catch(() => {})

  res.status(200).json({
    data: {
      deal: serializeDeal(deal),
    },
  })
}

export async function getMyDeals(req, res) {
  const deals = await Deal.find({ dealerId: req.user.id })
    .populate('listingId', 'title location status maxDays requiredWarrantyMonths')
    .sort({ createdAt: -1 })
    .lean()

  res.status(200).json({
    data: {
      deals: deals.map(serializeDeal),
    },
  })
}

export async function getDealsByListing(req, res) {
  const { listingId } = req.params
  if (!mongoose.isValidObjectId(listingId)) {
    throw new ApiError(400, 'Invalid listing ID')
  }

  const listing = await Listing.findById(listingId).select('_id buyerId').lean()
  if (!listing) {
    throw new ApiError(404, 'Listing not found')
  }

  if (listing.buyerId.toString() !== req.user.id) {
    throw new ApiError(403, 'You do not have permission to view deals for this listing')
  }

  const deals = await Deal.find({ listingId: listing._id })
    .populate('dealerId', 'name businessName email')
    .sort({ createdAt: -1 })
    .lean()

  res.status(200).json({
    data: {
      deals: deals.map(serializeDeal),
    },
  })
}

export async function downloadDealFile(req, res) {
  const { id } = req.params
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid deal ID')
  }

  const deal = await Deal.findById(id).lean()
  if (!deal) {
    throw new ApiError(404, 'Deal not found')
  }

  if (req.user.role === 'DEALER') {
    if (deal.dealerId.toString() !== req.user.id) {
      throw new ApiError(403, 'You do not have permission to download this file')
    }
  } else {
    const listing = await Listing.findById(deal.listingId).select('buyerId').lean()
    if (!listing || listing.buyerId.toString() !== req.user.id) {
      throw new ApiError(403, 'You do not have permission to download this file')
    }
  }

  const safeDownloadName = deal.file.name.replace(/[\r\n"\\]/g, '_')
  res.setHeader('Content-Type', deal.file.mimeType)
  res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}"`)
  res.setHeader('Content-Length', String(deal.file.size))
  res.setHeader('X-Content-Type-Options', 'nosniff')

  const downloadStream = openGridFSDownloadStream(deal.file.gridFsId)
  downloadStream.on('error', () => {
    if (!res.headersSent) {
      res.status(404).json({ error: { message: 'Stored file not found' } })
    } else {
      res.destroy()
    }
  })

  downloadStream.pipe(res)
}

export async function updateDealExtraction(req, res) {
  const { id } = req.params
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid deal ID')
  }

  const deal = await Deal.findById(id).populate('dealerId', 'name businessName email')
  if (!deal) {
    throw new ApiError(404, 'Deal not found')
  }

  const listing = await Listing.findById(deal.listingId).lean()
  if (!listing) {
    throw new ApiError(404, 'Listing not found')
  }
  if (listing.buyerId.toString() !== req.user.id) {
    throw new ApiError(403, 'You do not have permission to review this deal')
  }

  const buffer = await readBufferFromGridFS(deal.file.gridFsId)
  const documentText = await readDocument(buffer, deal.file.mimeType)

  const verified = verify({
    data: req.body.data,
    listing,
    documentText,
  })

  if (verified.blockingCount > 0) {
    deal.extraction = {
      status: 'NEEDS_REVIEW',
      data: verified.data,
      flags: verified.flags,
      demoMode: Boolean(deal.extraction?.demoMode),
    }
    await deal.save()

    const fields = {}
    for (const flag of verified.flags) {
      if (flag.severity === 'blocking' && !fields[flag.field]) {
        fields[flag.field] = flag.message
      }
    }
    throw new ApiError(
      400,
      'Fix all blocking issues before verifying this quotation',
      fields,
    )
  }

  const canVerify = verified.warningCount === 0 || Boolean(req.body.acceptWarnings)
  const nextStatus = canVerify ? 'VERIFIED' : 'NEEDS_REVIEW'

  deal.extraction = {
    status: nextStatus,
    data: verified.data,
    flags: verified.flags,
    demoMode: Boolean(deal.extraction?.demoMode),
  }
  await deal.save()

  res.status(200).json({
    data: {
      deal: serializeDeal(deal),
    },
  })
}
