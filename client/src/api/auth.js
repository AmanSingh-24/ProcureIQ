// API client methods for authentication endpoints.
import { http } from './http.js'

export const authApi = {
  async signup(payload) {
    const res = await http.post('/auth/signup', payload)
    return res.data.data
  },

  async login(payload) {
    const res = await http.post('/auth/login', payload)
    return res.data.data
  },

  async me() {
    const res = await http.get('/auth/me')
    return res.data.data
  },
}
