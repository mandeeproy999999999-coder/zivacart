import mongoose from 'mongoose';

const VariantSchema = new mongoose.Schema(
  {
    size: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    stock: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
  },
  { _id: false }
);

const ProductImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },
    publicId: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { _id: false }
);

const ProductSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [140, 'Product name cannot exceed 140 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      maxlength: [50, 'Category cannot exceed 50 characters'],
      index: true,
    },
    price: {
      type: Number,
      required: [true, 'Selling price is required'],
      min: [1, 'Price must be at least ₹1'],
    },
    mrp: {
      type: Number,
      default: null,
      validate: {
        validator: function (val) {
          if (val === null || val === undefined || val === '') return true;
          return Number(val) >= 0;
        },
        message: 'MRP must be a positive number',
      },
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    imageUrl: {
      type: String,
      required: [true, 'Product image URL is required'],
      trim: true,
    },
    imagePublicId: {
      type: String,
      default: '',
      trim: true,
    },
    images: {
      type: [ProductImageSchema],
      default: [],
    },
    variants: {
      type: [VariantSchema],
      default: () => [{ size: 'Standard', stock: 10 }],
    },
    inStock: {
      type: Boolean,
      default: true,
      index: true,
    },
    avgRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviewCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

ProductSchema.index({ title: 'text', category: 'text', description: 'text' });
ProductSchema.index({ createdAt: -1 });

/**
 * Backward-compatible helper: guarantees every product has a clean images array,
 * primary imageUrl, clean variants array, rating summary, and accurate inStock flag.
 */
export function normalizeProduct(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const rawVariants = Array.isArray(plain.variants) ? plain.variants : [];

  const variants =
    rawVariants.length > 0
      ? rawVariants
          .map((v) => ({
            size: String(v.size || 'Standard').trim() || 'Standard',
            stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
          }))
      : [
          {
            size: 'Standard',
            stock: plain.inStock === false ? 0 : 10,
          },
        ];

  const rawImages = Array.isArray(plain.images) ? plain.images : [];
  let images = rawImages
    .filter((img) => img && typeof img.url === 'string' && img.url.trim())
    .map((img) => ({
      url: img.url.trim(),
      publicId: String(img.publicId || '').trim(),
    }));

  if (images.length === 0 && plain.imageUrl) {
    images = [
      {
        url: String(plain.imageUrl).trim(),
        publicId: String(plain.imagePublicId || '').trim(),
      },
    ];
  }

  const primaryImage = images[0] || {
    url: String(plain.imageUrl || '').trim(),
    publicId: String(plain.imagePublicId || '').trim(),
  };

  const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);
  const inStock = plain.inStock !== false && totalStock > 0;

  return {
    _id: plain._id ? plain._id.toString() : '',
    title: plain.title || '',
    category: plain.category || '',
    price: Number(plain.price) || 0,
    mrp: plain.mrp ? Number(plain.mrp) : null,
    description: plain.description || '',
    imageUrl: primaryImage.url,
    imagePublicId: primaryImage.publicId,
    images,
    variants,
    inStock,
    avgRating: Number(plain.avgRating) || 0,
    reviewCount: Math.max(0, Math.floor(Number(plain.reviewCount) || 0)),
    createdAt: plain.createdAt ? new Date(plain.createdAt).toISOString() : null,
    updatedAt: plain.updatedAt ? new Date(plain.updatedAt).toISOString() : null,
  };
}

export default mongoose.models.Product || mongoose.model('Product', ProductSchema);
