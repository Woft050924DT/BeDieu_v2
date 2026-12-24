import express from 'express'
import cookieParser from 'cookie-parser'
import { connectDB, disconnectDB } from './config/db.js'
import { env } from './config/env.js'
import apiRoutes from './routes/index.js'
import { errorHandler, notFound } from './utils/enrollHandler.js'

const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 1)

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', env.FRONTEND_ORIGIN)
  res.setHeader('Access-Control-Allow-Credentials', 'true')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, Idempotency-Key',
  )

  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})

app.use(express.json({ limit: '5mb' }))
app.use(cookieParser())
app.use('/api', apiRoutes)

app.use(notFound)
app.use(errorHandler)

const server = app.listen(env.PORT, async () => {
  try {
    await connectDB()
    console.log(`BeDieu đang chạy tại http://localhost:${env.PORT}`)
  } catch (error) {
    console.error('Không thể khởi động BeDieu:', error.message)
    process.exitCode = 1
    server.close()
  }
})

async function shutdown() {
  server.close(async () => {
    await disconnectDB()
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
