// Custom HTTP error class carrying status code, message, and optional field errors.
export class ApiError extends Error {
  constructor(statusCode, message, fields) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
    if (fields && Object.keys(fields).length > 0) {
      this.fields = fields
    }
  }
}
