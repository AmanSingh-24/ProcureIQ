// Mongoose model representing a buyer renovation listing.
import mongoose from 'mongoose'

const listingSchema = new mongoose.Schema({})

export const Listing = mongoose.models.Listing ?? mongoose.model('Listing', listingSchema)
