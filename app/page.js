import { connectDB } from '@/lib/mongodb';
import Product, { normalizeProduct } from '@/models/Product';
import { getOrSeedCategories, DEFAULT_CATEGORIES } from '@/models/Category';
import { getStoreSettings } from '@/lib/getStoreSettings';
import StorefrontClient from '@/components/StorefrontClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let initialProducts = [];
  let initialCategories = DEFAULT_CATEGORIES.map((name) => ({
    name,
    discountPercent: 0,
  }));
  let initialError = '';
  const initialSettings = await getStoreSettings();

  try {
    await connectDB();
    const [docs, categories] = await Promise.all([
      Product.find({}).sort({ inStock: -1, createdAt: -1 }).lean(),
      getOrSeedCategories(),
    ]);

    initialProducts = docs.map((doc) => normalizeProduct(doc));
    initialCategories = categories;
  } catch (error) {
    console.error('HomePage load error:', error);
    initialError =
      'Unable to load products right now. Please tap Retry in a moment.';
  }

  return (
    <StorefrontClient
      initialProducts={initialProducts}
      initialCategories={initialCategories}
      initialSettings={initialSettings}
      initialError={initialError}
    />
  );
}
