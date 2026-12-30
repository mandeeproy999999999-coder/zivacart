import mongoose from 'mongoose';

export const DEFAULT_CATEGORIES = [
  'Lipsticks',
  'Skincare',
  'Face Makeup',
  'Eye Makeup',
  'Haircare',
  'Nails',
  'Fragrances',
  'Combos',
];

const CategorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Category name is required'],
    unique: true,
    trim: true,
    maxlength: [50, 'Category name cannot exceed 50 characters'],
  },
  discountPercent: {
    type: Number,
    default: 0,
    min: 0,
    max: 90,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Category =
  mongoose.models.Category || mongoose.model('Category', CategorySchema);

/**
 * Ensures the 8 default categories exist when the collection is empty,
 * then returns all categories sorted cleanly by creation order.
 */
export async function getOrSeedCategories() {
  const count = await Category.countDocuments();
  if (count === 0) {
    const baseTime = Date.now();
    const seedDocs = DEFAULT_CATEGORIES.map((name, index) => ({
      name,
      discountPercent: 0,
      createdAt: new Date(baseTime + index),
    }));
    try {
      await Category.insertMany(seedDocs, { ordered: false });
    } catch (err) {
      if (err?.code !== 11000 && !err?.writeErrors) {
        throw err;
      }
    }
  }

  const docs = await Category.find({}).sort({ createdAt: 1, name: 1 }).lean();
  return docs.map((doc) => ({
    _id: doc._id.toString(),
    name: doc.name,
    discountPercent: Math.max(
      0,
      Math.min(90, Math.round(Number(doc.discountPercent) || 0))
    ),
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
  }));
}

export default Category;
