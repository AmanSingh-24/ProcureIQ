// Express routes for dealer quote upload, replacement, listing, download, and extraction review.
import { Router } from 'express'
import { auth } from '../../middleware/auth.js'
import { requireRole } from '../../middleware/requireRole.js'
import { uploadSingleQuote } from '../../middleware/upload.js'
import { validate } from '../../middleware/validate.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import {
  createDeal,
  downloadDealFile,
  getDealsByListing,
  getMyDeals,
  replaceDealFile,
  updateDealExtraction,
} from './deals.controller.js'
import { createDealSchema, updateExtractionSchema } from './deals.validation.js'

const router = Router()

router.use(auth)

router.get('/mine', requireRole('DEALER'), asyncHandler(getMyDeals))
router.get('/listing/:listingId', requireRole('BUYER'), asyncHandler(getDealsByListing))

router.post(
  '/',
  requireRole('DEALER'),
  uploadSingleQuote,
  validate(createDealSchema),
  asyncHandler(createDeal),
)

router.put(
  '/:id/file',
  requireRole('DEALER'),
  uploadSingleQuote,
  asyncHandler(replaceDealFile),
)

router.put(
  '/:id/extraction',
  requireRole('BUYER'),
  validate(updateExtractionSchema),
  asyncHandler(updateDealExtraction),
)

router.get('/:id/file', requireRole('BUYER', 'DEALER'), asyncHandler(downloadDealFile))

export default router
