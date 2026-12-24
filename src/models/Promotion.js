import mongoose from 'mongoose'
import { PROMOTION_TYPES } from '../constants/promotion.js'

const promotionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 500 },
    type: { type: String, enum: PROMOTION_TYPES, required: true },
    value: { type: Number, required: true, min: 1 },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    isActive: { type: Boolean, default: true },
    productIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true }],
  },
  { timestamps: true },
)

promotionSchema.index({ isActive: 1, startAt: 1, endAt: 1 })
promotionSchema.index({ productIds: 1, isActive: 1, startAt: 1, endAt: 1 })
promotionSchema.index({ createdAt: -1 })

export const Promotion = mongoose.model('Promotion', promotionSchema)
