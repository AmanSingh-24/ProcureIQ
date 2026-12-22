// Request handlers for renovation listing creation and retrieval endpoints.
import mongoose from 'mongoose'
import { Deal } from '../../models/Deal.js'
import { Listing } from '../../models/Listing.js'
import { User } from '../../models/User.js'
import { ApiError } from '../../utils/ApiError.js'

function serializeItemForBuyer(item) {
  return {
    _id: item._id.toString(),
    category: item.category,
    name: item.name,
    specification: item.specification || '',
    quantity: item.quantity,
    unit: item.unit,
    budget: item.budget,
  }
}

function serializeItemForDealer(item) {
  // Never include budget in any dealer-facing response.
  return {
    _id: item._id.toString(),
    category: item.category,
    name: item.name,
    specification: item.specification || '',
    quantity: item.quantity,
    unit: item.unit,
  }
}

function serializeListingForBuyer(listing, dealCount = 0) {
  return {
    id: listing._id.toString(),
    buyerId: listing.buyerId.toString(),
    title: listing.title,
    description: listing.description || '',
    location: listing.location || '',
    maxDays: listing.maxDays,
    requiredWarrantyMonths: listing.requiredWarrantyMonths,
    status: listing.status,
    confirmedDealId: listing.confirmedDealId ? listing.confirmedDealId.toString() : null,
    items: (listing.items || []).map(serializeItemForBuyer),
    dealCount,
    createdAt: listing.createdAt,
    updatedAt: listing.updatedAt,
  }
}

function serializeListingForDealer(listing, { isNew } = {}) {
  const payload = {
    id: listing._id.toString(),
    title: listing.title,
    description: listing.description || '',
    location: listing.location || '',
    maxDays: listing.maxDays,
    requiredWarrantyMonths: listing.requiredWarrantyMonths,
    status: listing.status,
    items: (listing.items || []).map(serializeItemForDealer),
    createdAt: listing.createdAt,
    updatedAt: listing.updatedAt,
  }
  if (typeof isNew === 'boolean') {
    payload.isNew = isNew
  }
  return payload
}

export async function createListing(req, res) {
  const { title, description, location, maxDays, requiredWarrantyMonths, items } = req.body

  const listing = await Listing.create({
    buyerId: req.user.id,
    title,
    description,
    location,
    maxDays,
    requiredWarrantyMonths,
    status: 'OPEN',
    items,
  })

  res.status(201).json({
    data: {
      listing: serializeListingForBuyer(listing, 0),
    },
  })
}

export async function getMyListings(req, res) {
  const listings = await Listing.find({ buyerId: req.user.id }).sort({ createdAt: -1 }).lean()

  const listingIds = listings.map((listing) => listing._id)
  const countMap = new Map()

  if (listingIds.length > 0) {
    const counts = await Deal.aggregate([
      { $match: { listingId: { $in: listingIds } } },
      { $group: { _id: '$listingId', count: { $sum: 1 } } },
    ])
    for (const row of counts) {
      countMap.set(row._id.toString(), row.count)
    }
  }

  res.status(200).json({
    data: {
      listings: listings.map((listing) =>
        serializeListingForBuyer(listing, countMap.get(listing._id.toString()) || 0),
      ),
    },
  })
}

export async function getOpenListings(req, res) {
  const dealer = await User.findById(req.user.id).select('lastSeenListingsAt').lean()
  if (!dealer) {
    throw new ApiError(401, 'Authentication required')
  }

  const lastSeenAt = dealer.lastSeenListingsAt ? new Date(dealer.lastSeenListingsAt) : null
  const now = new Date()

  const listings = await Listing.find({ status: 'OPEN' })
    .select('-items.budget')
    .sort({ createdAt: -1 })
    .lean()

  const serialized = listings.map((listing) => {
    const isNew = !lastSeenAt || new Date(listing.createdAt) > lastSeenAt
    return serializeListingForDealer(listing, { isNew })
  })

  await User.findByIdAndUpdate(req.user.id, { lastSeenListingsAt: now })

  res.status(200).json({
    data: {
      listings: serialized,
    },
  })
}

export async function getListingById(req, res) {
  const { id } = req.params
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid listing ID')
  }

  if (req.user.role === 'BUYER') {
    const listing = await Listing.findById(id).lean()
    if (!listing) {
      throw new ApiError(404, 'Listing not found')
    }
    if (listing.buyerId.toString() !== req.user.id) {
      throw new ApiError(403, 'You do not have permission to access this listing')
    }
    const dealCount = await Deal.countDocuments({ listingId: listing._id })
    res.status(200).json({
      data: {
        listing: serializeListingForBuyer(listing, dealCount),
      },
    })
    return
  }

  // Dealer: omit budget at the query level as well as serialization level.
  const listing = await Listing.findById(id).select('-items.budget').lean()
  if (!listing) {
    throw new ApiError(404, 'Listing not found')
  }

  if (listing.status !== 'OPEN') {
    const hasQuoted = await Deal.exists({
      listingId: listing._id,
      dealerId: req.user.id,
    })
    if (!hasQuoted) {
      throw new ApiError(403, 'You do not have permission to access this listing')
    }
  }

  res.status(200).json({
    data: {
      listing: serializeListingForDealer(listing),
    },
  })
}

export async function confirmListingDeal(req, res) {
  const { id } = req.params
  const { dealId } = req.body

  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid listing ID')
  }

  // Ensure the target deal belongs to this listing before closing it.
  const deal = await Deal.findOne({ _id: dealId, listingId: id }).select('_id listingId').lean()
  if (!deal) {
    // Give clear status if the listing itself does not exist or belongs to another buyer.
    const existingListing = await Listing.findById(id).select('_id buyerId').lean()
    if (!existingListing) {
      throw new ApiError(404, 'Listing not found')
    }
    if (existingListing.buyerId.toString() !== req.user.id) {
      throw new ApiError(403, 'You do not have permission to confirm a deal for this listing')
    }
    throw new ApiError(404, 'Selected deal does not belong to this listing')
  }

  // Atomically transition listing from OPEN to CLOSED only when owned by this buyer.
  const updatedListing = await Listing.findOneAndUpdate(
    { _id: id, buyerId: req.user.id, status: 'OPEN' },
    { $set: { status: 'CLOSED', confirmedDealId: deal._id } },
    { new: true },
  ).lean()

  if (!updatedListing) {
    const existingListing = await Listing.findById(id).select('_id buyerId status').lean()
    if (!existingListing) {
      throw new ApiError(404, 'Listing not found')
    }
    if (existingListing.buyerId.toString() !== req.user.id) {
      throw new ApiError(403, 'You do not have permission to confirm a deal for this listing')
    }
    throw new ApiError(409, 'This listing has already been confirmed and closed')
  }

  await Promise.all([
    Deal.updateOne({ _id: deal._id }, { $set: { status: 'CONFIRMED' } }),
    Deal.updateMany(
      { listingId: updatedListing._id, _id: { $ne: deal._id } },
      { $set: { status: 'NOT_SELECTED' } },
    ),
  ])

  const dealCount = await Deal.countDocuments({ listingId: updatedListing._id })

  res.status(200).json({
    data: {
      listing: serializeListingForBuyer(updatedListing, dealCount),
      confirmedDealId: deal._id.toString(),
    },
  })
}
