export class AppError extends Error {
  constructor(status, message, code = null) {
    super(message)
    this.status = status
    if (code) this.code = code
  }
}
