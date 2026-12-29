import mongoose from 'mongoose';
import { CART_TTL_SECONDS } from '@/lib/constants';

const TempCartItemSchema = new mongoose.Schema(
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
    size: {
      type: String,
      default: 'Standard',
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    imageUrl: {
      type: String,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      max: 99,
    },
  },
  { _id: false }
);

const TempCartSchema = new mongoose.Schema({
  slug: {
    type: String,
    required: true,
    unique: true,
    index: true,
    trim: true,
    lowercase: true,
  },
  items: {
    type: [TempCartItemSchema],
    required: true,
    validate: {
      validator: (arr) => Array.isArray(arr) && arr.length > 0,
      message: 'Cart must contain at least one item',
    },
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
    default: 30,
  },
  packagingCharge: {
    type: Number,
    required: true,
    min: 0,
    default: 15,
  },
  grandTotal: {
    type: Number,
    required: true,
    min: 0,
    default: 0,
  },
  // Kept for backward compatibility with older cart snapshots
  totalAmount: {
    type: Number,
    required: true,
    min: 0,
  },
  locationUrl: {
    type: String,
    default: null,
    trim: true,
  },
  isSent: {
    type: Boolean,
    default: false,
  },
  sentAt: {
    type: Date,
    default: null,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Auto-delete temporary cart snapshots after 10 hours (36,000 seconds)
TempCartSchema.index({ createdAt: 1 }, { expireAfterSeconds: CART_TTL_SECONDS });

export default mongoose.models.TempCart || mongoose.model('TempCart', TempCartSchema);
