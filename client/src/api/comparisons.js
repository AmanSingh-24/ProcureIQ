// API client methods for quote extraction endpoints (comparison scoring in Phase 6).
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
}
