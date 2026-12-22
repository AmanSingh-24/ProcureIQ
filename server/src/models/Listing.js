// Mongoose model representing a buyer renovation listing and its line items.
import mongoose from 'mongoose'

export const ITEM_CATEGORIES = ['MATERIAL', 'PAINT', 'FURNITURE']
export const ITEM_UNITS = ['sqft', 'litre', 'kg', 'piece', 'lot']
export const LISTING_STATUSES = ['OPEN', 'CLOSED']

const listingItemSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: ITEM_CATEGORIES,
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    specification: {
      type: String,
      trim: true,
      default: '',
    },
    quantity: {
      type: Number,
      required: true,
      min: 0.000001,
    },
    unit: {
      type: String,
      enum: ITEM_UNITS,
      required: true,
    },
    budget: {
      type: Number,
      required: true,
      min: 0.000001,
    },
  },
  { _id: true },
)

const listingSchema = new mongoose.Schema(
  {
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    location: {
      type: String,
      trim: true,
      default: '',
    },
    maxDays: {
      type: Number,
      required: true,
      min: 1,
      max: 365,
    },
    requiredWarrantyMonths: {
      type: Number,
      required: true,
      min: 0,
      max: 120,
    },
    status: {
      type: String,
      enum: LISTING_STATUSES,
      default: 'OPEN',
      index: true,
    },
    confirmedDealId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Deal',
      default: null,
    },
    items: {
      type: [listingItemSchema],
      required: true,
      validate: {
        validator(items) {
          return Array.isArray(items) && items.length >= 1 && items.length <= 20
        },
        message: 'A listing must have between 1 and 20 items',
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v
        return ret
      },
    },
  },
)

export const Listing = mongoose.models.Listing ?? mongoose.model('Listing', listingSchema)
