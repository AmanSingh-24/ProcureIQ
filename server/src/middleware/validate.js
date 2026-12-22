// Express middleware factory for validating requests against Zod schemas.
import { ApiError } from '../utils/ApiError.js'

export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source])
    if (!result.success) {
      const fields = {}
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || source
        if (!fields[key]) {
          fields[key] = issue.message
        }
      }
      return next(new ApiError(400, 'Validation failed', fields))
    }

    if (source === 'body') {
      req.body = result.data
    } else {
      req.validated = { ...(req.validated || {}), [source]: result.data }
    }
    return next()
  }
}
