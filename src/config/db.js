import mongoose from 'mongoose'
import { env } from './env.js'

mongoose.set('sanitizeFilter', true)
mongoose.set('strictQuery', true)

export async function connectDB() {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 })
  console.log('MongoDB đã kết nối')
}

export async function disconnectDB() {
  await mongoose.disconnect()
}
