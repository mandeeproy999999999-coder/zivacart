'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import imageCompression from 'browser-image-compression';
import {
  Camera,
  CheckCircle2,
  Loader2,
  Plus,
  X,
  AlertTriangle,
  Star,
} from 'lucide-react';
import {
  SIZE_UNITS,
  MAX_PRODUCT_IMAGES,
  formatSizeWithUnit,
} from '@/lib/constants';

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
  const [variants, setVariants] = useState([
    { sizeValue: 'Standard', unit: '', customUnit: '', stock: '10' },
  ]);
  const [images, setImages] = useState([]); // [{ url, publicId }]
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
    setVariants((prev) => [
      ...prev,
      { sizeValue: '', unit: 'ml', customUnit: '', stock: '10' },
    ]);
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

  function handleRemoveImage(index) {
    setImages((prev) => prev.filter((_, idx) => idx !== index));
  }

  function handleMakeCover(index) {
    if (index === 0) return;
    setImages((prev) => {
      const next = [...prev];
      const [chosen] = next.splice(index, 1);
      return [chosen, ...next];
    });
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
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) return;

    const remainingSlots = MAX_PRODUCT_IMAGES - images.length;
    if (remainingSlots <= 0) {
      onNotify?.(
        `Maximum ${MAX_PRODUCT_IMAGES} photos allowed per product.`,
        'error'
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const filesToUpload = selectedFiles.slice(0, remainingSlots);
    if (selectedFiles.length > remainingSlots) {
      onNotify?.(
        `Only ${remainingSlots} more photo(s) can be added (max ${MAX_PRODUCT_IMAGES}).`,
        'error'
      );
    }

    setUploading(true);
    const uploadedBatch = [];

    try {
      for (let i = 0; i < filesToUpload.length; i += 1) {
        const rawFile = filesToUpload[i];
        setUploadInfo(
          filesToUpload.length > 1
            ? `Compressing & uploading ${i + 1} of ${filesToUpload.length}...`
            : 'Compressing & Uploading...'
        );

        const compressedFile = await imageCompression(rawFile, {
          maxWidthOrHeight: 800,
          maxSizeMB: 0.08,
          fileType: 'image/webp',
          useWebWorker: true,
        });

        const formData = new FormData();
        const uploadFile = new File(
          [compressedFile],
          `product-${Date.now()}-${i}.webp`,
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

        uploadedBatch.push({
          url: data.imageUrl,
          publicId: data.imagePublicId || '',
        });
      }

      setImages((prev) => [...prev, ...uploadedBatch]);
      setUploadInfo(
        `${uploadedBatch.length} photo${uploadedBatch.length > 1 ? 's' : ''} added (WebP)`
      );
    } catch (err) {
      if (uploadedBatch.length > 0) {
        setImages((prev) => [...prev, ...uploadedBatch]);
      }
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

    if (images.length === 0) {
      onNotify?.('Please upload at least one product photo.', 'error');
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

    const seenSizes = new Set();
    const cleanedVariants = [];
    for (const row of variants) {
      if (row.unit === 'custom' && !String(row.customUnit || '').trim()) {
        onNotify?.('Please enter your custom unit (or select a unit).', 'error');
        return;
      }
      const sizeName = formatSizeWithUnit(
        row.sizeValue,
        row.unit,
        row.customUnit
      );
      const stockNum = Math.floor(Number(row.stock));
      if (!sizeName) {
        onNotify?.('Please fill in every size (or remove empty rows).', 'error');
        return;
      }
      const key = sizeName.toLowerCase();
      if (seenSizes.has(key)) {
        onNotify?.(`Duplicate size "${sizeName}" is not allowed.`, 'error');
        return;
      }
      seenSizes.add(key);
      if (!Number.isFinite(stockNum) || stockNum < 0) {
        onNotify?.(
          `Enter a valid quantity (0 or more) for "${sizeName}".`,
          'error'
        );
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
          images,
          imageUrl: images[0].url,
          imagePublicId: images[0].publicId,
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
      setVariants([
        { sizeValue: 'Standard', unit: '', customUnit: '', stock: '10' },
      ]);
      setImages([]);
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
        {/* Multi-Image Tap-to-Upload Photo Box */}
        <div className="bg-white border border-[#E0E0E0] rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-bold text-[#212121]">
              Product Photos *{' '}
              <span className="font-normal text-xs text-gray-500">
                ({images.length}/{MAX_PRODUCT_IMAGES})
              </span>
            </label>
            {uploadInfo && !uploading && images.length > 0 && (
              <span className="text-[11px] font-semibold text-[#388E3C] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {uploadInfo}
              </span>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFileChange}
            className="hidden"
            id="product-photo-input"
          />

          {uploading ? (
            <div
              className="w-full h-44 rounded-lg border-2 border-dashed bg-gray-50 flex flex-col items-center justify-center gap-2"
              style={{
                borderColor: 'var(--brand-primary, #880E4F)',
                color: 'var(--brand-primary, #880E4F)',
              }}
            >
              <Loader2 className="w-8 h-8 animate-spin" />
              <p className="text-sm font-bold">
                {uploadInfo || 'Compressing & Uploading...'}
              </p>
              <p className="text-xs text-gray-600">
                Optimizing photos automatically for fast loading
              </p>
            </div>
          ) : images.length > 0 ? (
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-2">
                {images.map((img, idx) => (
                  <div
                    key={`${img.url}-${idx}`}
                    className={`relative aspect-square rounded-lg overflow-hidden border bg-[#FAFAFA] ${
                      idx === 0
                        ? 'border-2 border-[#880E4F]'
                        : 'border-[#E0E0E0]'
                    }`}
                  >
                    <Image
                      src={img.url}
                      alt={`Product photo ${idx + 1}`}
                      fill
                      sizes="140px"
                      className="object-cover"
                    />
                    {idx === 0 ? (
                      <span
                        className="absolute bottom-1 left-1 text-[10px] font-bold text-white px-1.5 py-0.5 rounded"
                        style={{
                          backgroundColor: 'var(--brand-primary, #880E4F)',
                        }}
                      >
                        Cover
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleMakeCover(idx)}
                        title="Set as Cover photo"
                        className="absolute bottom-1 left-1 bg-black/65 hover:bg-black/80 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded flex items-center gap-0.5"
                      >
                        <Star className="w-2.5 h-2.5" />
                        Cover
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(idx)}
                      aria-label={`Remove photo ${idx + 1}`}
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 hover:bg-red-600 text-white flex items-center justify-center"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {images.length < MAX_PRODUCT_IMAGES && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="aspect-square rounded-lg border-2 border-dashed border-gray-300 bg-[#F1F3F6] hover:bg-gray-100 flex flex-col items-center justify-center gap-1 text-gray-600"
                  >
                    <Plus className="w-5 h-5" />
                    <span className="text-[11px] font-semibold">Add Photo</span>
                  </button>
                )}
              </div>
              <p className="text-[11px] text-gray-500">
                Customers can swipe through all photos. Tap &quot;Cover&quot; on
                any photo to make it the main image.
              </p>
            </div>
          ) : (
            <label
              htmlFor="product-photo-input"
              className="w-full h-44 rounded-lg border-2 border-dashed border-gray-300 bg-[#F1F3F6] hover:bg-gray-100 cursor-pointer flex flex-col items-center justify-center gap-2 text-center px-4 transition-colors"
            >
              <div
                className="w-12 h-12 rounded-full text-white flex items-center justify-center"
                style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
              >
                <Camera className="w-6 h-6" />
              </div>
              <span className="text-sm font-bold text-[#212121]">
                Tap to Upload Photos
              </span>
              <span className="text-xs text-gray-500">
                Select 1 to {MAX_PRODUCT_IMAGES} photos from gallery or camera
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

          {/* Size, Unit & Remaining Quantity Section */}
          <div className="pt-2 border-t border-[#F1F3F6]">
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-bold text-[#212121]">
                Size, Unit &amp; Quantity *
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

            <div className="space-y-2.5">
              {variants.map((row, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-lg bg-[#F1F3F6]/70 border border-[#E0E0E0] space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      required
                      maxLength={30}
                      value={row.sizeValue}
                      onChange={(e) =>
                        handleUpdateVariant(idx, 'sizeValue', e.target.value)
                      }
                      placeholder="Size (e.g., 500)"
                      aria-label="Size value"
                      className="flex-1 min-w-0 min-h-[42px] px-3 rounded border border-[#E0E0E0] bg-white text-sm text-[#212121] focus:outline-none focus:border-[#880E4F]"
                    />
                    <select
                      value={row.unit}
                      onChange={(e) =>
                        handleUpdateVariant(idx, 'unit', e.target.value)
                      }
                      aria-label="Size unit"
                      className="w-24 min-h-[42px] px-2 rounded border border-[#E0E0E0] bg-white text-sm font-semibold text-[#212121] focus:outline-none focus:border-[#880E4F]"
                    >
                      {SIZE_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                      <option value="custom">Custom</option>
                      <option value="">None</option>
                    </select>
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
                      className="w-20 min-h-[42px] px-2.5 rounded border border-[#E0E0E0] bg-white text-sm font-semibold text-[#212121] focus:outline-none focus:border-[#880E4F]"
                    />
                    {variants.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveVariantRow(idx)}
                        aria-label="Remove size row"
                        className="w-9 h-10 rounded border border-[#E0E0E0] bg-white hover:bg-red-50 hover:text-red-600 text-gray-500 flex items-center justify-center shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {row.unit === 'custom' && (
                    <input
                      type="text"
                      maxLength={15}
                      value={row.customUnit}
                      onChange={(e) =>
                        handleUpdateVariant(idx, 'customUnit', e.target.value)
                      }
                      placeholder="Enter custom unit (e.g., oz, pack, pair)"
                      className="w-full min-h-[38px] px-3 rounded border border-[#E0E0E0] bg-white text-xs text-[#212121] focus:outline-none focus:border-[#880E4F]"
                    />
                  )}
                </div>
              ))}
            </div>
            <p className="text-[11px] text-gray-500 mt-1.5">
              Example: Size <strong>500</strong> + Unit <strong>ml</strong>{' '}
              saves as <strong>500 ml</strong> (also appears in storefront size
              filter). Choose &quot;None&quot; for text sizes like Standard or
              Shade 01.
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
              placeholder="Shade, skin type, ingredients, or combo details..."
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
