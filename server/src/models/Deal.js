// Mongoose model representing a dealer quote deal submission and uploaded file.
import mongoose from 'mongoose'

export const DEAL_STATUSES = ['SUBMITTED', 'CONFIRMED', 'NOT_SELECTED']
export const EXTRACTION_STATUSES = ['NONE', 'NEEDS_REVIEW', 'VERIFIED']

const dealFileSchema = new mongoose.Schema(
  {
    gridFsId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
      min: 1,
    },
    sha256: {
      type: String,
      required: true,
    },
  },
  { _id: false },
)

const dealExtractionSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: EXTRACTION_STATUSES,
      default: 'NONE',
    },
    data: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    flags: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    demoMode: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false },
)

const dealSchema = new mongoose.Schema(
  {
    listingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Listing',
      required: true,
      index: true,
    },
    dealerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: DEAL_STATUSES,
      default: 'SUBMITTED',
    },
    file: {
      type: dealFileSchema,
      required: true,
    },
    extraction: {
      type: dealExtractionSchema,
      default: () => ({ status: 'NONE', data: null, flags: [] }),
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

dealSchema.index({ listingId: 1, dealerId: 1 }, { unique: true })

export const Deal = mongoose.models.Deal ?? mongoose.model('Deal', dealSchema)
