// Mongoose model representing a dealer quote deal submission.
import mongoose from 'mongoose'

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
      enum: ['SUBMITTED', 'CONFIRMED', 'NOT_SELECTED'],
      default: 'SUBMITTED',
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
