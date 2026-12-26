import { ZodError } from 'zod'
import { isProd } from '../config/env.js'
import { AppError } from './appError.js'

const FIELD_LABELS = {
  username: 'Tên đăng nhập',
  password: 'Mật khẩu',
  name: 'Tên',
  customerName: 'Họ và tên',
  phone: 'Số điện thoại',
  address: 'Địa chỉ',
  note: 'Ghi chú',
  code: 'Mã',
  description: 'Mô tả',
  price: 'Giá bán',
  stock: 'Tồn kho',
  quantity: 'Số lượng',
  items: 'Danh sách sản phẩm',
  productIds: 'Danh sách sản phẩm',
  images: 'Hình ảnh',
  variants: 'Phân loại',
  value: 'Mức giảm',
  startAt: 'Thời gian bắt đầu',
  endAt: 'Thời gian kết thúc',
  categoryId: 'Danh mục',
  paymentMethod: 'Phương thức thanh toán',
}

// Dịch các thông báo mặc định tiếng Anh của Zod v4 sang tiếng Việt, giữ nguyên thông báo tiếng Việt đã tùy chỉnh
export function formatZodIssueMessage(issue) {
  const msg = String(issue?.message || '')
  const looksDefaultEnglish =
    /^(Invalid|Too small|Too big|Expected|Unrecognized|Required)/i.test(msg)
  if (msg && !looksDefaultEnglish) return msg

  const lastKey = [...(issue?.path || [])].reverse().find((seg) => typeof seg === 'string')
  const label = FIELD_LABELS[lastKey] || 'Dữ liệu'

  if (issue.code === 'too_small') {
    if (issue.origin === 'string') {
      return issue.minimum <= 1
        ? `Vui lòng nhập ${label.toLowerCase()}`
        : `${label} phải có ít nhất ${issue.minimum} ký tự`
    }
    if (issue.origin === 'array') {
      return `${label} phải có ít nhất ${issue.minimum} mục`
    }
    return `${label} phải lớn hơn hoặc bằng ${issue.minimum}`
  }

  if (issue.code === 'too_big') {
    if (issue.origin === 'string') {
      return `${label} không được vượt quá ${issue.maximum} ký tự`
    }
    if (issue.origin === 'array') {
      return `${label} không được vượt quá ${issue.maximum} mục`
    }
    return `${label} không được lớn hơn ${issue.maximum}`
  }

  if (issue.code === 'invalid_type') {
    if (issue.expected === 'int') return `${label} phải là số nguyên hợp lệ`
    if (issue.expected === 'number') return `${label} phải là số hợp lệ`
    return `${label} không đúng định dạng`
  }

  return `${label} không hợp lệ`
}

export function notFound(req, res) {
  res.status(404).json({ message: 'Không tìm thấy API' })
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err)

  if (err instanceof ZodError) {
    const errors = {}
    let firstMessage = 'Dữ liệu không hợp lệ'
    for (const issue of err.issues) {
      const key = issue.path.join('.') || '_'
      const localized = formatZodIssueMessage(issue)
      if (firstMessage === 'Dữ liệu không hợp lệ') firstMessage = localized
      ;(errors[key] ||= []).push(localized)
    }
    return res.status(400).json({
      message: firstMessage,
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
    return res.status(400).json({
      message:
        err.kind === 'ObjectId'
          ? 'Mã định danh không hợp lệ'
          : 'Dữ liệu truy vấn không đúng định dạng',
    })
  }

  if (err.name === 'ValidationError') {
    const firstErr = Object.values(err.errors || {})[0]
    return res.status(400).json({
      message: firstErr?.message ? 'Dữ liệu vượt quá giới hạn hoặc không hợp lệ' : 'Dữ liệu không hợp lệ',
    })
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
