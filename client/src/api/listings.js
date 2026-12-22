// API client methods for renovation listing endpoints.
import { http } from './http.js'

export const listingsApi = {
  async create(payload) {
    const res = await http.post('/listings', payload)
    return res.data.data
  },

  async mine() {
    const res = await http.get('/listings/mine')
    return res.data.data
  },

  async open() {
    const res = await http.get('/listings/open')
    return res.data.data
  },

  async getById(id) {
    const res = await http.get(`/listings/${id}`)
    return res.data.data
  },

  async confirm(listingId, dealId) {
    const res = await http.post(`/listings/${listingId}/confirm`, { dealId })
    return res.data.data
  },
}
