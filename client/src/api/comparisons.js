// API client methods for quote extraction, comparison scoring, and retrieval.
import { http } from './http.js'

export const comparisonsApi = {
  async extract(listingId, dealIds, force = false) {
    const res = await http.post('/comparisons/extract', {
      listingId,
      dealIds,
      force,
    })
    return res.data.data
  },

  async create(listingId, dealIds) {
    const res = await http.post('/comparisons', {
      listingId,
      dealIds,
    })
    return res.data.data
  },

  async getLatest(listingId) {
    const res = await http.get(`/comparisons/listing/${listingId}`)
    return res.data.data
  },
}
