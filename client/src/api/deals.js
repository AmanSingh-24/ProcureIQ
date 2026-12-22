// API client methods for dealer quote deal uploads, lists, and file downloads.
import { http } from './http.js'

export const dealsApi = {
  async upload(listingId, file) {
    const formData = new FormData()
    formData.append('listingId', listingId)
    formData.append('file', file)
    const res = await http.post('/deals', formData)
    return res.data.data
  },

  async replaceFile(dealId, file) {
    const formData = new FormData()
    formData.append('file', file)
    const res = await http.put(`/deals/${dealId}/file`, formData)
    return res.data.data
  },

  async mine() {
    const res = await http.get('/deals/mine')
    return res.data.data
  },

  async byListing(listingId) {
    const res = await http.get(`/deals/listing/${listingId}`)
    return res.data.data
  },

  async updateExtraction(dealId, { data, acceptWarnings = false }) {
    const res = await http.put(`/deals/${dealId}/extraction`, {
      data,
      acceptWarnings,
    })
    return res.data.data
  },

  async downloadFile(dealId, filename = 'quotation') {
    try {
      const res = await http.get(`/deals/${dealId}/file`, {
        responseType: 'blob',
      })
      const url = window.URL.createObjectURL(res.data)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      if (err?.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text()
          err.response.data = JSON.parse(text)
        } catch {
          // Leave original blob error if response is not JSON
        }
      }
      throw err
    }
  },
}
