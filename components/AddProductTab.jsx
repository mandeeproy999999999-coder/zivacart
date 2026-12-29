'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import imageCompression from 'browser-image-compression';
import {
  Camera,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Plus,
  X,
  AlertTriangle,
} from 'lucide-react';

export default function AddProductTab({
  categories = [],
  loadingCategories = false,
  onCategoryAdded,
  onCategoryDeleted,
  onProductCreated,
  onNotify,
}) {
  const fileInputRef = useRef(null);
  const newCatInputRef = useRef(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [price, setPrice] = useState('');
  const [mrp, setMrp] = useState('');
  const [description, setDescription] = useState('');
  const [variants, setVariants] = useState([{ size: 'Standard', stock: '10' }]);
  const [imageUrl, setImageUrl] = useState('');
  const [imagePublicId, setImagePublicId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [uploadInfo, setUploadInfo] = useState('');

  // Dynamic category add & manage states
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [manageCategories, setManageCategories] = useState(false);
  const [categoryToDelete, setCategoryToDelete] = useState(null);
  const [deletingCategory, setDeletingCategory] = useState(false);

  useEffect(() => {
    if (categories.length === 0) return;
    const stillExists = categories.some((c) => c.name === category);
    if (!category || !stillExists) {
      setCategory(categories[0].name);
    }
  }, [categories, category]);

  useEffect(() => {
    if (showAddCategory) {
      newCatInputRef.current?.focus();
    }
  }, [showAddCategory]);

  function handleAddVariantRow() {
    setVariants((prev) => [...prev, { size: '', stock: '10' }]);
  }

  function handleUpdateVariant(index, field, value) {
    setVariants((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  }

  function handleRemoveVariantRow(index) {
    setVariants((prev) =>
      prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev
    );
  }

  async function handleAddCategory() {
    const trimmed = newCategoryName.trim();
    if (!trimmed || addingCategory) return;

    setAddingCategory(true);
    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not add category.');
      }

      onCategoryAdded?.(data.category);
      setCategory(data.category.name);
      setNewCategoryName('');
      setShowAddCategory(false);
      onNotify?.(`Category "${data.category.name}" added!`, 'success');
    } catch (err) {
      onNotify?.(err.message || 'Failed to add category.', 'error');
    } finally {
      setAddingCategory(false);
    }
  }

  async function handleConfirmDeleteCategory() {
    if (!categoryToDelete || deletingCategory) return;
    if (categories.length <= 1) {
      onNotify?.('At least one category must remain.', 'error');
      setCategoryToDelete(null);
      return;
    }

    setDeletingCategory(true);
    try {
      const res = await fetch(`/api/categories/${categoryToDelete._id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not delete category.');
      }

      onCategoryDeleted?.(categoryToDelete._id);
      if (categories.length - 1 <= 1) {
        setManageCategories(false);
      }
      onNotify?.(`Category "${categoryToDelete.name}" deleted.`, 'success');
      setCategoryToDelete(null);
    } catch (err) {
      onNotify?.(err.message || 'Failed to delete category.', 'error');
    } finally {
      setDeletingCategory(false);
    }
  }

  async function handleFileChange(e) {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    setUploading(true);
    setUploadInfo('Compressing & Uploading...');

    try {
      const compressedFile = await imageCompression(rawFile, {
        maxWidthOrHeight: 800,
        maxSizeMB: 0.08,
        fileType: 'image/webp',
        useWebWorker: true,
      });

      const formData = new FormData();
      const uploadFile = new File(
        [compressedFile],
        `product-${Date.now()}.webp`,
        { type: 'image/webp' }
      );
      formData.append('file', uploadFile);
      formData.append('type', 'product');

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.imageUrl) {
        throw new Error(data.error || 'Upload failed.');
      }

      setImageUrl(data.imageUrl);
      setImagePublicId(data.imagePublicId || '');
      const kb = Math.max(1, Math.round(compressedFile.size / 1024));
      setUploadInfo(`Photo ready (${kb} KB WebP)`);
    } catch (err) {
      setUploadInfo('');
      onNotify?.(
        err.message || 'Could not upload photo. Please try again.',
        'error'
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  async function handlePublish(e) {
    e.preventDefault();
    if (publishing || uploading) return;

    if (!imageUrl) {
      onNotify?.('Please tap the box above to upload a product photo.', 'error');
      return;
    }

    if (!title.trim()) {
      onNotify?.('Please enter the product name.', 'error');
      return;
    }

    if (!category) {
      onNotify?.('Please select a category.', 'error');
      return;
    }

    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      onNotify?.('Please enter a valid selling price.', 'error');
      return;
    }

    // Validate size rows and block case-insensitive duplicate size names
    const seenSizes = new Set();
    const cleanedVariants = [];
    for (const row of variants) {
      const sizeName = String(row.size || '').trim();
      const stockNum = Math.floor(Number(row.stock));
      if (!sizeName) {
        onNotify?.('Please fill in every size name (or remove empty rows).', 'error');
        return;
      }
      const key = sizeName.toLowerCase();
      if (seenSizes.has(key)) {
        onNotify?.(`Duplicate size "${sizeName}" is not allowed.`, 'error');
        return;
      }
      seenSizes.add(key);
      if (!Number.isFinite(stockNum) || stockNum < 0) {
        onNotify?.(`Enter a valid quantity (0 or more) for "${sizeName}".`, 'error');
        return;
      }
      cleanedVariants.push({ size: sizeName, stock: stockNum });
    }

    setPublishing(true);
    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          category,
          price: numericPrice,
          mrp: mrp.trim() ? Number(mrp) : null,
          description: description.trim(),
          variants: cleanedVariants,
          imageUrl,
          imagePublicId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not publish product.');
      }

      setTitle('');
      setPrice('');
      setMrp('');
      setDescription('');
      setVariants([{ size: 'Standard', stock: '10' }]);
      setImageUrl('');
      setImagePublicId('');
      setUploadInfo('');

      onProductCreated?.(data.product);
      onNotify?.('Product published to store!', 'success');
    } catch (err) {
      onNotify?.(err.message || 'Failed to publish product.', 'error');
    } finally {
      setPublishing(false);
    }
  }

  const canDeleteCategory = categories.length > 1;

  return (
    <>
      <form onSubmit={handlePublish} className="space-y-4">
        {/* Big Tap-to-Upload Photo Box */}
        <div className="bg-white border border-[#E0E0E0] rounded-lg p-4">
          <label className="block text-sm font-bold text-[#212121] mb-2">
            Product Photo *
          </label>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
            id="product-photo-input"
          />

          {uploading ? (
            <div
              className="w-full h-48 rounded-lg border-2 border-dashed bg-gray-50 flex flex-col items-center justify-center gap-2"
              style={{
                borderColor: 'var(--brand-primary, #880E4F)',
                color: 'var(--brand-primary, #880E4F)',
              }}
            >
              <Loader2 className="w-8 h-8 animate-spin" />
              <p className="text-sm font-bold">Compressing &amp; Uploading...</p>
              <p className="text-xs text-gray-600">
                Optimizing photo automatically for fast loading
              </p>
            </div>
          ) : imageUrl ? (
            <div className="space-y-2.5">
              <div className="relative w-full aspect-square max-h-60 mx-auto rounded-lg overflow-hidden border border-[#E0E0E0] bg-[#FAFAFA]">
                <Image
                  src={imageUrl}
                  alt="Uploaded product preview"
                  fill
                  sizes="320px"
                  className="object-contain"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#388E3C] flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  {uploadInfo || 'Photo uploaded'}
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[40px] px-3 rounded border border-[#E0E0E0] bg-[#F1F3F6] text-xs font-semibold text-[#212121] flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Change Photo
                </button>
              </div>
            </div>
          ) : (
            <label
              htmlFor="product-photo-input"
              className="w-full h-48 rounded-lg border-2 border-dashed border-gray-300 bg-[#F1F3F6] hover:bg-gray-100 cursor-pointer flex flex-col items-center justify-center gap-2 text-center px-4 transition-colors"
            >
              <div
                className="w-12 h-12 rounded-full text-white flex items-center justify-center"
                style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
              >
                <Camera className="w-6 h-6" />
              </div>
              <span className="text-sm font-bold text-[#212121]">
                Tap to Upload Photo
              </span>
              <span className="text-xs text-gray-500">
                Pick from gallery or take a photo with camera
              </span>
            </label>
          )}
        </div>

        {/* Product Form Fields */}
        <div className="bg-white border border-[#E0E0E0] rounded-lg p-4 space-y-4">
          {/* Product Name */}
          <div>
            <label
              htmlFor="product-title"
              className="block text-sm font-bold text-[#212121] mb-1.5"
            >
              Product Name *
            </label>
            <input
              id="product-title"
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Lakme 9to5 Matte Lipstick - Red Coat"
              className="w-full min-h-[46px] px-3.5 rounded border border-[#E0E0E0] text-sm text-[#212121] focus:outline-none focus:border-[#880E4F] focus:ring-1 focus:ring-[#880E4F]"
            />
          </div>

          {/* Dynamic Category Tappable Chips + Inline Add & Manage */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-bold text-[#212121]">
                Category *
              </label>
              {canDeleteCategory && (
                <button
                  type="button"
                  onClick={() => setManageCategories((prev) => !prev)}
                  style={
                    manageCategories
                      ? { color: 'var(--brand-primary, #880E4F)' }
                      : undefined
                  }
                  className={`text-xs font-semibold px-2 py-1 rounded transition-colors ${
                    manageCategories
                      ? 'bg-gray-100'
                      : 'text-gray-500 hover:text-[#212121]'
                  }`}
                >
                  {manageCategories ? 'Done' : 'Manage'}
                </button>
              )}
            </div>

            {loadingCategories && categories.length === 0 ? (
              <div className="flex flex-wrap gap-2 animate-pulse">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div key={n} className="h-9 w-20 rounded-full bg-gray-200" />
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const selected = category === cat.name;
                  return (
                    <div
                      key={cat._id}
                      style={
                        selected
                          ? {
                              backgroundColor: 'var(--brand-primary, #880E4F)',
                              borderColor: 'var(--brand-primary, #880E4F)',
                            }
                          : undefined
                      }
                      className={`inline-flex items-center rounded-full border transition-colors min-h-[38px] overflow-hidden ${
                        selected
                          ? 'text-white'
                          : 'bg-[#F1F3F6] text-[#212121] border-[#E0E0E0] hover:bg-gray-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setCategory(cat.name)}
                        className={`px-3 py-1.5 text-xs font-semibold min-h-[36px] ${
                          manageCategories && canDeleteCategory ? 'pr-1.5' : ''
                        }`}
                      >
                        {cat.name}
                      </button>
                      {manageCategories && canDeleteCategory && (
                        <button
                          type="button"
                          onClick={() => setCategoryToDelete(cat)}
                          aria-label={`Delete category ${cat.name}`}
                          className={`pr-2 pl-1 py-1.5 min-h-[36px] flex items-center justify-center ${
                            selected
                              ? 'text-white/80 hover:text-white'
                              : 'text-gray-500 hover:text-red-600'
                          }`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setShowAddCategory((prev) => !prev)}
                  style={{
                    borderColor: 'var(--brand-primary, #880E4F)',
                    color: 'var(--brand-primary, #880E4F)',
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border border-dashed bg-white hover:bg-gray-50 transition-colors min-h-[38px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            )}

            {showAddCategory && (
              <div className="mt-2.5 flex items-center gap-2 p-2 rounded-lg bg-[#F1F3F6] border border-[#E0E0E0]">
                <input
                  ref={newCatInputRef}
                  type="text"
                  maxLength={50}
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCategory();
                    }
                  }}
                  placeholder="New category name (e.g., Brushes)"
                  className="flex-1 min-h-[40px] px-3 rounded border border-[#E0E0E0] bg-white text-sm text-[#212121] focus:outline-none focus:border-[#880E4F]"
                />
                <button
                  type="button"
                  disabled={addingCategory || !newCategoryName.trim()}
                  onClick={handleAddCategory}
                  style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
                  className="min-h-[40px] px-3.5 rounded disabled:opacity-50 text-white text-xs font-bold shrink-0 flex items-center gap-1"
                >
                  {addingCategory ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    'Add'
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddCategory(false);
                    setNewCategoryName('');
                  }}
                  aria-label="Cancel adding category"
                  className="w-9 h-9 rounded flex items-center justify-center text-gray-500 hover:bg-gray-200 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Price & Optional MRP Row */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="product-price"
                className="block text-sm font-bold text-[#212121] mb-1.5"
              >
                Selling Price (₹) *
              </label>
              <input
                id="product-price"
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="299"
                className="w-full min-h-[46px] px-3.5 rounded border border-[#E0E0E0] text-base font-semibold text-[#212121] focus:outline-none focus:border-[#880E4F] focus:ring-1 focus:ring-[#880E4F]"
              />
            </div>

            <div>
              <label
                htmlFor="product-mrp"
                className="block text-sm font-bold text-[#212121] mb-1.5"
              >
                MRP (₹){' '}
                <span className="font-normal text-gray-500 text-xs">
                  (Optional)
                </span>
              </label>
              <input
                id="product-mrp"
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={mrp}
                onChange={(e) => setMrp(e.target.value)}
                placeholder="399"
                className="w-full min-h-[46px] px-3.5 rounded border border-[#E0E0E0] text-base text-[#212121] focus:outline-none focus:border-[#880E4F] focus:ring-1 focus:ring-[#880E4F]"
              />
            </div>
          </div>

          {/* Sizes & Remaining Quantity Section */}
          <div className="pt-2 border-t border-[#F1F3F6]">
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-bold text-[#212121]">
                Sizes &amp; Remaining Quantity *
              </label>
              <button
                type="button"
                onClick={handleAddVariantRow}
                style={{ color: 'var(--brand-primary, #880E4F)' }}
                className="inline-flex items-center gap-1 text-xs font-bold hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Size
              </button>
            </div>

            <div className="space-y-2">
              {variants.map((row, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={row.size}
                    onChange={(e) =>
                      handleUpdateVariant(idx, 'size', e.target.value)
                    }
                    placeholder="Size (e.g., 50ml, Shade 01)"
                    className="flex-1 min-h-[44px] px-3 rounded border border-[#E0E0E0] text-sm text-[#212121] focus:outline-none focus:border-[#880E4F]"
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    required
                    value={row.stock}
                    onChange={(e) =>
                      handleUpdateVariant(idx, 'stock', e.target.value)
                    }
                    placeholder="Qty"
                    aria-label="Remaining quantity"
                    className="w-24 min-h-[44px] px-3 rounded border border-[#E0E0E0] text-sm font-semibold text-[#212121] focus:outline-none focus:border-[#880E4F]"
                  />
                  {variants.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveVariantRow(idx)}
                      aria-label="Remove size row"
                      className="w-10 h-11 rounded border border-[#E0E0E0] bg-[#F1F3F6] hover:bg-red-50 hover:text-red-600 text-gray-500 flex items-center justify-center shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <p className="text-[11px] text-gray-500 mt-1.5">
              Keep &quot;Standard&quot; for single-size items, or add multiple sizes
              like 50ml, 100ml, or shade names.
            </p>
          </div>

          {/* Short Description */}
          <div>
            <label
              htmlFor="product-desc"
              className="block text-sm font-bold text-[#212121] mb-1.5"
            >
              Short Description{' '}
              <span className="font-normal text-gray-500 text-xs">
                (Optional)
              </span>
            </label>
            <textarea
              id="product-desc"
              rows={3}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Shade, weight (ml/g), skin type, or combo details..."
              className="w-full p-3 rounded border border-[#E0E0E0] text-sm text-[#212121] focus:outline-none focus:border-[#880E4F] focus:ring-1 focus:ring-[#880E4F]"
            />
          </div>
        </div>

        {/* Big Clear Publish Button */}
        <button
          type="submit"
          disabled={publishing || uploading}
          className="w-full min-h-[52px] rounded-lg bg-[#FB641B] hover:bg-[#E55A14] active:bg-[#D14F0F] disabled:opacity-60 text-white text-base font-bold tracking-wide shadow-sm flex items-center justify-center gap-2 transition-colors"
        >
          {publishing ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Publishing Product...
            </>
          ) : (
            'Publish Product'
          )}
        </button>
      </form>

      {/* Delete Category Confirmation Popup */}
      {categoryToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete category"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => !deletingCategory && setCategoryToDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-lg p-5 shadow-xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#212121]">
                  Delete &quot;{categoryToDelete.name}&quot;?
                </h2>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                  This removes the category from filters and forms. Existing
                  products in this category will still remain visible under
                  &quot;All&quot; on the store.
                </p>
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={deletingCategory}
                onClick={() => setCategoryToDelete(null)}
                className="flex-1 min-h-[44px] rounded border border-[#E0E0E0] bg-white text-sm font-semibold text-[#212121]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingCategory}
                onClick={handleConfirmDeleteCategory}
                className="flex-1 min-h-[44px] rounded bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-1.5"
              >
                {deletingCategory ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  'Yes, Delete'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
