// Zod validation schemas for dealer quote deal requests and extraction updates.
import mongoose from 'mongoose'
import { z } from 'zod'

export const createDealSchema = z.object({
  listingId: z
    .string({ error: 'Listing ID is required' })
    .trim()
    .refine((value) => mongoose.isValidObjectId(value), {
      message: 'Invalid listing ID',
    }),
})

export const updateExtractionSchema = z.object({
  data: z.record(z.string(), z.any(), { error: 'Extraction data object is required' }),
  acceptWarnings: z.boolean().optional().default(false),
})
