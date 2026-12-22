// Mongoose model representing a generated comparison of deals.
import mongoose from 'mongoose'

const comparisonSchema = new mongoose.Schema({})

export const Comparison = mongoose.models.Comparison ?? mongoose.model('Comparison', comparisonSchema)
