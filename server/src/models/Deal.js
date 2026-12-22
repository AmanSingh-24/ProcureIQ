// Mongoose model representing a dealer quote deal submission.
import mongoose from 'mongoose'

const dealSchema = new mongoose.Schema({})

export const Deal = mongoose.models.Deal ?? mongoose.model('Deal', dealSchema)
