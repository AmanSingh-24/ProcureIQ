// Express routes for quote extraction, comparison scoring, and retrieval endpoints.
import mongoose from 'mongoose'
import { Router } from 'express'
import { z } from 'zod'
import { auth } from '../../middleware/auth.js'
import { requireRole } from '../../middleware/requireRole.js'
import { validate } from '../../middleware/validate.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import {
  createComparison,
  extractDeals,
  getLatestComparison,
} from './comparisons.controller.js'

const dealSelectionSchema = z.object({
  listingId: z
    .string({ error: 'Listing ID is required' })
    .trim()
    .refine((value) => mongoose.isValidObjectId(value), {
      message: 'Invalid listing ID',
    }),
  dealIds: z
    .array(
      z
        .string()
        .trim()
        .refine((value) => mongoose.isValidObjectId(value), {
          message: 'Invalid deal ID',
        }),
    )
    .min(2, 'Select at least 2 deals')
    .max(3, 'Select at most 3 deals')
    .refine((ids) => new Set(ids).size === ids.length, {
      message: 'Deal IDs must be unique',
    }),
  force: z.boolean().optional().default(false),
})

const router = Router()

router.use(auth)

router.post(
  '/extract',
  requireRole('BUYER'),
  validate(dealSelectionSchema),
  asyncHandler(extractDeals),
)

router.post(
  '/',
  requireRole('BUYER'),
  validate(dealSelectionSchema),
  asyncHandler(createComparison),
)

router.get(
  '/listing/:listingId',
  requireRole('BUYER'),
  asyncHandler(getLatestComparison),
)

export default router
