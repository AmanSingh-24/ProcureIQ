// Zod validation schemas for dealer quote deal requests.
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
