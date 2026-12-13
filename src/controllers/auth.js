import argon2 from 'argon2'
import { z } from 'zod'
import { RefreshToken } from '../models/RefreshToken.js'
import { User } from '../models/Users.js'
import {
  clearCookieOpts,
  cookieOpts,
  issueRefreshToken,
  revokeAllTokens,
  sha256,
  signAccess,
  verifyAccess,
} from '../utils/token.js'

const loginSchema = z.object({
  username: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(128),
})

const registerSchema = z.object({
  username: z.string().trim().min(3).max(254),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(1).max(100),
})

function publicUser(user) {
  return { id: String(user.id), username: user.username, name: user.name, role: user.role }
}

export async function login(req, res) {
  const { username, password } = loginSchema.parse(req.body)
  const user = await User.findOne({ username: username.toLowerCase() }).select('+passwordHash')

  // Trả cùng một thông báo cho email không tồn tại và mật khẩu sai.
  if (!user || !(await argon2.verify(user.passwordHash, password))) {
    return res.status(401).json({ message: 'Email hoặc mật khẩu không chính xác' })
  }

  const accessToken = signAccess(user)
  const refreshToken = await issueRefreshToken(user.id, req)

  return res.cookie('refreshToken', refreshToken, cookieOpts).status(200).json({
    message: 'Đăng nhập thành công',
    accessToken,
    user: publicUser(user),
  })
}

export async function refresh(req, res) {
  const rawToken = req.cookies?.refreshToken
  if (!rawToken) return res.status(401).json({ message: 'Phiên đăng nhập đã hết hạn' })

  const storedToken = await RefreshToken.findOne({ tokenHash: sha256(rawToken), revoked: false })
  if (!storedToken || storedToken.expiresAt <= new Date()) {
    res.clearCookie('refreshToken', clearCookieOpts)
    return res.status(401).json({ message: 'Phiên đăng nhập đã hết hạn' })
  }

  const user = await User.findById(storedToken.userId)
  if (!user) {
    storedToken.revoked = true
    await storedToken.save()
    res.clearCookie('refreshToken', clearCookieOpts)
    return res.status(401).json({ message: 'Phiên đăng nhập không hợp lệ' })
  }

  // Xoay refresh token để token cũ không thể được dùng lại.
  storedToken.revoked = true
  await storedToken.save()
  const nextRefreshToken = await issueRefreshToken(user.id, req)

  return res.cookie('refreshToken', nextRefreshToken, cookieOpts).json({
    accessToken: signAccess(user),
    user: publicUser(user),
  })
}

export async function logout(req, res) {
  const rawToken = req.cookies?.refreshToken
  if (rawToken) {
    await RefreshToken.updateOne(
      { tokenHash: sha256(rawToken), revoked: false },
      { $set: { revoked: true } },
    )
  }

  // Nếu có access token hợp lệ, thu hồi các refresh token của tài khoản.
  const authorization = req.get('authorization') || ''
  const accessToken = authorization.startsWith('Bearer ') ? authorization.slice(7) : null
  if (accessToken) {
    try {
      const payload = verifyAccess(accessToken)
      await revokeAllTokens(payload.sub)
    } catch {
      // Đăng xuất vẫn thành công khi access token đã hết hạn.
    }
  }

  return res.clearCookie('refreshToken', clearCookieOpts).json({ message: 'Đã đăng xuất' })
}

export async function register(req, res) {
  const data = registerSchema.parse(req.body)
  const passwordHash = await argon2.hash(data.password, { type: argon2.argon2id })

  try {
    const user = await User.create({
      username: data.username.toLowerCase(),
      passwordHash,
      name: data.name,
    })
    return res.status(201).json({ message: 'Tạo tài khoản thành công', user: publicUser(user) })
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'Email hoặc tên đăng nhập đã tồn tại' })
    throw error
  }
}
