import { createHash, randomBytes } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { env, isProd } from '../config/env.js'
import { RefreshToken } from '../models/RefreshToken.js'

export const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000

const jwtOptions = {
  algorithm: 'HS256',
  issuer: 'shop-auth',
  audience: 'shop-web',
}

export const sha256 = (value) => createHash('sha256').update(value).digest('hex')

export function signAccess(user) {
  return jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, {
    ...jwtOptions,
    subject: String(user.id),
    expiresIn: '15m',
  })
}

export function verifyAccess(token) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: [jwtOptions.algorithm],
    issuer: jwtOptions.issuer,
    audience: jwtOptions.audience,
  })
}

export const cookieOpts = {
  httpOnly: true,
  secure: isProd,
  sameSite: 'strict',
  path: '/api/auth',
  maxAge: REFRESH_TTL_MS,
}

export const clearCookieOpts = {
  httpOnly: true,
  secure: isProd,
  sameSite: 'strict',
  path: '/api/auth',
}

export async function issueRefreshToken(userId, req) {
  const rawToken = randomBytes(48).toString('hex')
  await RefreshToken.create({
    userId,
    tokenHash: sha256(rawToken),
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    userAgent: (req.get('user-agent') || '').slice(0, 300),
    ip: req.ip,
  })
  return rawToken
}

export const revokeAllTokens = (userId) =>
  RefreshToken.updateMany({ userId, revoked: false }, { $set: { revoked: true } })


export function verifyAccessOptional(token, callback) {
  return jwt.verify(
    token,
    env.JWT_ACCESS_SECRET,
    {
      algorithms: [jwtOptions.algorithm],
      issuer: jwtOptions.issuer,
      audience: jwtOptions.audience,
    },
    callback,
  )
}