import mongoose from 'mongoose'

const refreshTokenSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    revoked: { type: Boolean, default: false, index: true },
    userAgent: { type: String, maxlength: 300 },
    ip: { type: String },
  },
  { timestamps: true },
)

export const RefreshToken = mongoose.model('RefreshToken', refreshTokenSchema)
