// Configured Axios HTTP client with JWT attachment and 401 handling.
import axios from 'axios'

export const TOKEN_KEY = 'procureiq_token'

let unauthorizedHandler = null

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler
}

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
})

http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

http.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const url = error?.config?.url || ''
    const isLoginRequest = url.includes('/auth/login')

    if (status === 401 && !isLoginRequest && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler()
    }

    return Promise.reject(error)
  },
)

export function extractApiError(error, fallback = 'Something went wrong. Please try again.') {
  const payload = error?.response?.data?.error
  if (payload?.message) {
    return {
      message: payload.message,
      fields: payload.fields || {},
    }
  }
  return {
    message: error?.message === 'Network Error'
      ? 'Cannot reach the server. Please make sure the backend is running.'
      : fallback,
    fields: {},
  }
}
