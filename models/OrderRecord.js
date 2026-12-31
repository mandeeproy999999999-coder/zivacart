import mongoose from 'mongoose';

const OrderRecordItemSchema = new mongoose.Schema(
  {
    productId: {
      type: String,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      default: 'Uncategorized',
      trim: true,
    },
    size: {
      type: String,
      default: 'Standard',
      trim: true,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    lineTotal: {
      type: Number,
      required: true,
      min: 0,
    },
    imageUrl: {
      type: String,
      default: '',
    },
  },
  { _id: false }
);

/**
 * Permanent record of delivered / completed orders for Admin Analytics ("Hisaab").
 * Unlike TempCart (which auto-expires in 10 hours), OrderRecord persists permanently.
 */
const OrderRecordSchema = new mongoose.Schema(
  {
    cartSlug: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
      lowercase: true,
    },
    items: {
      type: [OrderRecordItemSchema],
      required: true,
    },
    totalUnits: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    deliveryCharge: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    packagingCharge: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    grandTotal: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    locationUrl: {
      type: String,
      default: null,
      trim: true,
    },
    completedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

OrderRecordSchema.index({ completedAt: -1 });

export default mongoose.models.OrderRecord ||
  mongoose.model('OrderRecord', OrderRecordSchema);
