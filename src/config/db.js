import mongoose from 'mongoose'
import { env, isProd } from './env.js'

mongoose.set('sanitizeFilter', true)
mongoose.set('strictQuery', true)

export async function connectDB() {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 })

  const info = await mongoose.connection.db.admin().command({ hello: 1 })
  const supportsTransactions = Boolean(info.setName || info.msg === 'isdbgrid')

  if (!supportsTransactions) {
    const msg =
      'MongoDB hiện chưa bật Replica Set nên không hỗ trợ transaction (tạo/hủy/hoàn kho đơn hàng sẽ lỗi). Hãy dùng MongoDB Atlas hoặc khởi động mongod với --replSet rs0.'
    if (isProd) {
      throw new Error(msg)
    }
    console.warn(`[CẢNH BÁO] ${msg}`)
  }

  console.log('MongoDB đã kết nối')
}

export async function disconnectDB() {
  await mongoose.disconnect()
}
