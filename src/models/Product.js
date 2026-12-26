import mongoose from 'mongoose'

const productImageSchema = new mongoose.Schema(
  {
    src: { type: String, required: true, trim: true },
    alt: { type: String, default: '', trim: true },
  },
  { _id: false },
)

const productVariantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    imageIndex: { type: Number, default: 0, min: 0 },
    price: { type: Number, required: true, min: 0 },
    stock: { type: Number, required: true, min: 0 },
    avgCost: {type: Number, default:0,min:0}
  },
  { _id: true },
)

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    price: { type: Number, default: 0, min: 0 },
    minPrice: { type: Number, default: 0, min: 0 },
    stock: { type: Number, default: 0, min: 0 },
    avgCost:{type: Number, default:0, min: 0},
    variants: { type: [productVariantSchema], default: [] },
    images: { type: [productImageSchema], default: [] },
    badge: { type: String, default: '', trim: true, maxlength: 30 },
    status: { type: String, enum: ['active', 'hidden'], default: 'active' },
    description: { type: String, default: '', trim: true },
    material: { type: String, default: '', trim: true, maxlength: 120 },
    origin: {
      type: String,
      default: 'Điếu Cày Trung Vân',
      trim: true,
      maxlength: 120,
    },
    hasOrders: { type: Boolean, default: false },
  },
  { timestamps: true },
)

productSchema.index({ categoryId: 1, status: 1, updatedAt: -1 })
productSchema.index({ status: 1, minPrice: 1, updatedAt: -1 })
productSchema.index({ updatedAt: -1 })

export const Product = mongoose.model('Product', productSchema)
