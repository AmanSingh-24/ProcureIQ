// Mongoose model representing buyer and dealer user accounts.
import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['BUYER', 'DEALER'],
      required: true,
      immutable: true,
    },
    businessName: {
      type: String,
      trim: true,
      required() {
        return this.role === 'DEALER'
      },
    },
    lastSeenListingsAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash
        delete ret.__v
        return ret
      },
    },
    toObject: {
      transform(_doc, ret) {
        delete ret.passwordHash
        delete ret.__v
        return ret
      },
    },
  },
)

export const User = mongoose.models.User ?? mongoose.model('User', userSchema)
