// Express middleware that authenticates requests via Bearer JWT.
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { ApiError } from '../utils/ApiError.js'

export function auth(req, _res, next) {
  const header = req.headers.authorization || ''
  if (!header.startsWith('Bearer ')) {
    return next(new ApiError(401, 'Authentication required'))
  }

  const token = header.slice('Bearer '.length).trim()
  if (!token) {
    return next(new ApiError(401, 'Authentication required'))
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET)
    if (!payload?.sub || !payload?.role) {
      return next(new ApiError(401, 'Invalid or expired token'))
    }
    req.user = { id: payload.sub, role: payload.role }
    return next()
  } catch (err) {
    return next(err)
  }
}
