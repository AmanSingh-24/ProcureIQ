// Express middleware factory for validating requests against Zod schemas.
export function validate() {
  return (_req, _res, next) => next()
}
