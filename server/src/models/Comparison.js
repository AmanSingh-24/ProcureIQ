// Mongoose model representing a saved quote comparison and explanation.
import mongoose from 'mongoose'

const perDealExplanationSchema = new mongoose.Schema(
  {
    dealId: {
      type: String,
      required: true,
    },
    strengths: {
      type: [String],
      default: [],
    },
    risks: {
      type: [String],
      default: [],
    },
  },
  { _id: false },
)

const comparisonSchema = new mongoose.Schema(
  {
    listingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Listing',
      required: true,
      index: true,
    },
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    dealIds: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'Deal',
      required: true,
    },
    lowestAdjustedTotal: {
      type: Number,
      required: true,
    },
    results: {
      type: [mongoose.Schema.Types.Mixed],
      required: true,
    },
    recommendedDealId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Deal',
      required: true,
    },
    explanation: {
      summary: {
        type: String,
        required: true,
      },
      perDeal: {
        type: [perDealExplanationSchema],
        required: true,
      },
    },
    explanationSource: {
      type: String,
      enum: ['AI', 'TEMPLATE'],
      required: true,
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

export const Comparison =
  mongoose.models.Comparison ?? mongoose.model('Comparison', comparisonSchema)
