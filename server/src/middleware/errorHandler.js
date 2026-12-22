// Centralized Express error-handling and 404 middleware.
import { ApiError } from '../utils/ApiError.js'

export function notFoundHandler(_req, _res, next) {
  next(new ApiError(404, 'Route not found'))
}

export function errorHandler(err, _req, res, _next) {
  let statusCode = 500
  let message = 'Internal server error'
  let fields

  if (err instanceof ApiError) {
    statusCode = err.statusCode
    message = err.message
    fields = err.fields
  } else if (err?.code === 11000) {
    statusCode = 409
    const duplicateKey = Object.keys(err.keyPattern || err.keyValue || {})[0]
    message = duplicateKey
      ? `A record with this ${duplicateKey} already exists`
      : 'Duplicate record'
    if (duplicateKey) {
      fields = { [duplicateKey]: message }
    }
  } else if (err?.name === 'ValidationError' && err.errors) {
    statusCode = 400
    message = 'Validation failed'
    fields = {}
    for (const [key, value] of Object.entries(err.errors)) {
      fields[key] = value.message
    }
  } else if (err?.name === 'CastError') {
    statusCode = 400
    message = 'Invalid ID format'
  } else if (err?.name === 'JsonWebTokenError' || err?.name === 'TokenExpiredError') {
    statusCode = 401
    message = 'Invalid or expired token'
  } else if (err?.type === 'entity.parse.failed') {
    statusCode = 400
    message = 'Invalid JSON payload'
  } else {
    console.error('Unhandled server error:', err?.message || err)
  }

  const errorPayload = fields ? { message, fields } : { message }
  res.status(statusCode).json({ error: errorPayload })
}
