import { ZodError } from 'zod'
import { isProd } from '../config/env.js'

export function notFound(req, res) {
  res.status(404).json({ message: 'Không tìm thấy API' })
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err)

  if (err instanceof ZodError) {
    const errors = {}
    for (const issue of err.issues) {
      const key = issue.path.join('.') || '_'
      ;(errors[key] ||= []).push(issue.message)
    }
    return res.status(400).json({
      message: err.issues[0]?.message || 'Dữ liệu không hợp lệ',
      errors,
    })
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'JSON không hợp lệ' })
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Dữ liệu quá lớn' })
  }

  console.error(err)
  return res.status(500).json({
    message: 'Lỗi máy chủ',
    ...(isProd ? {} : { detail: String(err.message) }),
  })
}
