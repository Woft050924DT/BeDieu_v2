import mongoose from 'mongoose'
import { STOCK_MOVEMENT_REF_TYPES, STOCK_MOVEMENT_TYPES } from '../constants/inventory.js'

const stockMovementSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: String, required: true, trim: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, default: null },
    variantName: { type: String, default: '', trim: true },
    type: { type: String, enum: STOCK_MOVEMENT_TYPES, required: true },
    delta: { type: Number, required: true },
    beforeStock: { type: Number, required: true, min: 0 },
    afterStock: { type: Number, required: true, min: 0 },
    unitCost: { type: Number, default: 0, min: 0 },
    refType: { type: String, enum: STOCK_MOVEMENT_REF_TYPES, default: 'manual' },
    refId: { type: mongoose.Schema.Types.ObjectId, default: null },
    refCode: { type: String, default: '', trim: true, maxlength: 60 },
    reason: { type: String, default: '', trim: true, maxlength: 500 },
    actorName: { type: String, default: 'Hệ thống', trim: true, maxlength: 120 },
  },
  { timestamps: true },
)

stockMovementSchema.index({ productId: 1, createdAt: -1 })
stockMovementSchema.index({ type: 1, createdAt: -1 })
stockMovementSchema.index({ createdAt: -1 })
stockMovementSchema.index({ refCode: 1 })

export const StockMovement = mongoose.model('StockMovement', stockMovementSchema)
