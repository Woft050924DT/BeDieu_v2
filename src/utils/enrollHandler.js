import { ZodError } from 'zod'
import { isProd } from '../config/env.js'
import { AppError } from './appError.js'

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

  if (err instanceof AppError) {
    return res.status(err.status).json({
      message: err.message,
      ...(err.code ? { code: err.code } : {}),
    })
  }

  if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
    return res.status(401).json({ message: 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ' })
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Mã định danh không hợp lệ' })
  }

  if (err.code === 11000) {
    return res.status(409).json({ message: 'Dữ liệu đã tồn tại trong hệ thống' })
  }

  if (
    err.code === 112 ||
    err.hasErrorLabel?.('TransientTransactionError') ||
    err.errorLabels?.includes('TransientTransactionError')
  ) {
    return res.status(409).json({
      message: 'Sản phẩm đang có nhiều người đặt cùng lúc, vui lòng thử lại sau giây lát',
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
