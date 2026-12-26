import mongoose from 'mongoose'
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from '../constants/order.js'

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: String, required: true, trim: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, default: null },
    variantName: { type: String, default: '', trim: true },
    image: { type: String, default: '', trim: true },
    originalPrice: { type: Number, min: 0 },
    price: { type: Number, required: true, min: 0 },
    unitCost: { type: Number, default: 0, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    promotionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Promotion', default: null },
    promotionName: { type: String, default: '', trim: true },
  },
  { _id: false },
)

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    note: { type: String, default: '', trim: true },
    changedBy: { type: String, default: 'Hệ thống', trim: true },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false },
)

const orderSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    customerName: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    note: { type: String, default: '', trim: true, maxlength: 500 },
    items: { type: [orderItemSchema], required: true },
    itemSummary: { type: String, default: '', trim: true },
    subtotal: { type: Number, required: true, min: 0 },
    discountTotal: { type: Number, default: 0, min: 0 },
    shippingFee: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
    costTotal: { type: Number, default: 0, min: 0 },
    grossProfit: { type: Number, default: 0 },
    hasMissingCost: { type: Boolean, default: false },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'cod' },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'unpaid' },
    status: { type: String, enum: ORDER_STATUSES, default: 'pending' },
    cancelReason: { type: String, default: '', trim: true, maxlength: 500 },
    stockRestored: { type: Boolean, default: false },
    statusHistory: { type: [statusHistorySchema], default: [] },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    idempotencyKey: { type: String, trim: true, default: undefined },
    payloadHash: { type: String, trim: true, default: undefined },
  },
  { timestamps: true },
)

orderSchema.index({ status: 1, createdAt: -1 })
orderSchema.index({ phone: 1, createdAt: -1 })
orderSchema.index({ createdAt: -1 })
orderSchema.index({ userId: 1, createdAt: -1 })
orderSchema.index({ 'items.promotionId': 1, status: 1 })
orderSchema.index(
  { idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  },
)

export const Order = mongoose.model('Order', orderSchema)
