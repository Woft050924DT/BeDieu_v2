import 'dotenv/config'

const jwtSecret = process.env.JWT_ACCESS_SECRET

if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error('JWT_ACCESS_SECRET phải được đặt và dài ít nhất 32 ký tự')
}

if (!process.env.MONGODB_URI) {
  throw new Error('Thiếu biến môi trường MONGODB_URI')
}

export const env = {
  PORT: Number(process.env.PORT) || 3000,
  MONGODB_URI: process.env.MONGODB_URI,
  JWT_ACCESS_SECRET: jwtSecret,
  FRONTEND_ORIGIN: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  TRUST_PROXY: process.env.TRUST_PROXY === 'true' || process.env.TRUST_PROXY === '1',
}

export const isProd = process.env.NODE_ENV === 'production'
