// Express routes for renovation listing endpoints.
import { Router } from 'express'
import { auth } from '../../middleware/auth.js'
import { requireRole } from '../../middleware/requireRole.js'
import { validate } from '../../middleware/validate.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import {
  confirmListingDeal,
  createListing,
  getListingById,
  getMyListings,
  getOpenListings,
} from './listings.controller.js'
import { confirmDealSchema, createListingSchema } from './listings.validation.js'

const router = Router()

router.use(auth)

router.post('/', requireRole('BUYER'), validate(createListingSchema), asyncHandler(createListing))
router.get('/mine', requireRole('BUYER'), asyncHandler(getMyListings))
router.get('/open', requireRole('DEALER'), asyncHandler(getOpenListings))
router.post(
  '/:id/confirm',
  requireRole('BUYER'),
  validate(confirmDealSchema),
  asyncHandler(confirmListingDeal),
)
router.get('/:id', requireRole('BUYER', 'DEALER'), asyncHandler(getListingById))

export default router
