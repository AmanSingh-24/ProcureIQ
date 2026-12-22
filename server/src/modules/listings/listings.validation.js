// Zod validation schemas for renovation listing requests.
import mongoose from 'mongoose'
import { z } from 'zod'
import { ITEM_CATEGORIES, ITEM_UNITS } from '../../models/Listing.js'

const listingItemSchema = z.object({
  category: z.enum(ITEM_CATEGORIES, { error: 'Select a valid category' }),
  name: z
    .string({ error: 'Item name is required' })
    .trim()
    .min(1, 'Item name is required')
    .max(120, 'Item name must be 120 characters or fewer'),
  specification: z
    .string()
    .trim()
    .max(300, 'Specification must be 300 characters or fewer')
    .optional()
    .default(''),
  quantity: z.coerce
    .number({ error: 'Quantity must be a number' })
    .finite('Quantity must be a finite number')
    .positive('Quantity must be greater than 0'),
  unit: z.enum(ITEM_UNITS, { error: 'Select a valid unit' }),
  budget: z.coerce
    .number({ error: 'Budget must be a number' })
    .finite('Budget must be a finite number')
    .positive('Budget must be greater than 0'),
})

export const createListingSchema = z.object({
  title: z
    .string({ error: 'Title is required' })
    .trim()
    .min(5, 'Title must be between 5 and 100 characters')
    .max(100, 'Title must be between 5 and 100 characters'),
  description: z
    .string()
    .trim()
    .max(2000, 'Description must be 2000 characters or fewer')
    .optional()
    .default(''),
  location: z
    .string()
    .trim()
    .max(200, 'Location must be 200 characters or fewer')
    .optional()
    .default(''),
  maxDays: z.coerce
    .number({ error: 'Max delivery days must be a number' })
    .int('Max delivery days must be a whole number')
    .min(1, 'Max delivery days must be between 1 and 365')
    .max(365, 'Max delivery days must be between 1 and 365'),
  requiredWarrantyMonths: z.coerce
    .number({ error: 'Warranty months must be a number' })
    .int('Warranty months must be a whole number')
    .min(0, 'Warranty months must be between 0 and 120')
    .max(120, 'Warranty months must be between 0 and 120'),
  items: z
    .array(listingItemSchema, { error: 'Items must be a list' })
    .min(1, 'Add at least 1 item')
    .max(20, 'You can add at most 20 items'),
})

export const confirmDealSchema = z.object({
  dealId: z
    .string({ error: 'Deal ID is required' })
    .trim()
    .refine((value) => mongoose.isValidObjectId(value), {
      message: 'Invalid deal ID',
    }),
})
