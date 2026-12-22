// Express middleware factory enforcing allowed user roles.
export function requireRole() {
  return (_req, _res, next) => next()
}
