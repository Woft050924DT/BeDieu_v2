import mongoose from 'mongoose'
import {
  DEFAULT_PRODUCER_NAME,
  PRODUCER_TYPES,
  PRODUCTION_BATCH_STATUSES,
} from '../constants/inventory.js'

const productionBatchItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: String, required: true, trim: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, default: null },
    variantName: { type: String, default: '', trim: true },
    image: { type: String, default: '', trim: true },
    quantity: { type: Number, required: true, min: 1 },
    materialCost: { type: Number, default: 0, min: 0 },
    laborCost: { type: Number, default: 0, min: 0 },
    otherCost: { type: Number, default: 0, min: 0 },
    lineTotalCost: { type: Number, default: 0, min: 0 },
    unitCost: { type: Number, default: 0, min: 0 },
    prevStock: { type: Number, default: 0, min: 0 },
    prevAvgCost: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
)

const productionBatchSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    producedAt: { type: Date, required: true },
    producerType: { type: String, enum: PRODUCER_TYPES, default: 'in_house' },
    producerName: { type: String, default: DEFAULT_PRODUCER_NAME, trim: true, maxlength: 120 },
    note: { type: String, default: '', trim: true, maxlength: 500 },
    items: { type: [productionBatchItemSchema], required: true },
    totalQuantity: { type: Number, required: true, min: 1 },
    totalMaterialCost: { type: Number, default: 0, min: 0 },
    totalLaborCost: { type: Number, default: 0, min: 0 },
    totalOtherCost: { type: Number, default: 0, min: 0 },
    totalCost: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: PRODUCTION_BATCH_STATUSES, default: 'completed' },
    cancelReason: { type: String, default: '', trim: true, maxlength: 500 },
    createdBy: { type: String, default: 'Admin', trim: true, maxlength: 120 },
    cancelledBy: { type: String, default: '', trim: true, maxlength: 120 },
    cancelledAt: { type: Date, default: null },
  },
  { timestamps: true },
)

productionBatchSchema.index({ producedAt: -1, createdAt: -1 })
productionBatchSchema.index({ status: 1, producedAt: -1 })
productionBatchSchema.index({ 'items.productId': 1 })

export const ProductionBatch = mongoose.model('ProductionBatch', productionBatchSchema)
