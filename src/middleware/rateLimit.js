import { rateLimit } from 'express-rate-limit'

function createLimiter({ windowMs, limit, message }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message },
  })
}

export const loginLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: 'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau 15 phút.',
})

export const registerLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: 'Bạn đã đăng ký quá nhiều lần. Vui lòng thử lại sau 1 giờ.',
})

export const createOrderLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: 'Bạn đã gửi quá nhiều đơn hàng trong thời gian ngắn. Vui lòng thử lại sau ít phút.',
})

export const orderLookupLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: 'Bạn đã tra cứu đơn hàng quá nhiều lần. Vui lòng thử lại sau 15 phút.',
})

export const refreshLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: 'Bạn đã làm mới phiên quá nhiều lần. Vui lòng thử lại sau ít phút.',
})

export const quoteLimiter = createLimiter({
  windowMs: 5 * 60 * 1000,
  limit: 60,
  message: 'Bạn đã kiểm tra giá quá nhanh. Vui lòng thử lại sau giây lát.',
})
