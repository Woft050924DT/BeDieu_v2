import { verifyAccess, verifyAccessOptional } from '../utils/token.js'

export function requireAuth(req, res, next) {
  const authorization = req.get('authorization') || ''
  if (!authorization.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Vui lòng đăng nhập để tiếp tục' })
  }

  const token = authorization.slice(7).trim()
  if (!token) {
    return res.status(401).json({ message: 'Vui lòng đăng nhập để tiếp tục' })
  }

  const payload = verifyAccess(token)
  req.user = { id: String(payload.sub), role: payload.role }
  return next()
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Bạn không có quyền thực hiện thao tác này' })
  }
  return next()
}

export function requireStaffOrAdmin(req, res, next) {
  if (!req.user || !['admin', 'staff'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Bạn không có quyền thực hiện thao tác này' })
  }
  return next()
}

export function optionalAuth(req, res, next) {
  const authorization = req.get('authorization') || ''
  if (!authorization.startsWith('Bearer ')) return next()

  const token = authorization.slice(7).trim()
  if (!token) return next()

  return verifyAccessOptional(token, (err, payload) => {
    if (!err && payload) {
      req.user = { id: String(payload.sub), role: payload.role }
    }
    next()
  })
}
