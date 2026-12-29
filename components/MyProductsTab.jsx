'use client';

import { useState, useMemo, useRef } from 'react';
import Image from 'next/image';
import imageCompression from 'browser-image-compression';
import {
  Search,
  Pencil,
  Trash2,
  X,
  Plus,
  Loader2,
  PackageOpen,
  AlertTriangle,
  Star,
} from 'lucide-react';
import {
  formatINR,
  SIZE_UNITS,
  MAX_PRODUCT_IMAGES,
  formatSizeWithUnit,
  parseSizeAndUnit,
} from '@/lib/constants';

export default function MyProductsTab({
  products,
  categories = [],
  loading,
  onCategoryAdded,
  onProductUpdated,
  onProductDeleted,
  onNotify,
}) {
  const editFileInputRef = useRef(null);

  const [search, setSearch] = useState('');
  const [togglingId, setTogglingId] = useState('');
  const [editingProduct, setEditingProduct] = useState(null);
  const [editForm, setEditForm] = useState({
    title: '',
    category: '',
    price: '',
    mrp: '',
    description: '',
    images: [],
    variants: [{ sizeValue: 'Standard', unit: '', customUnit: '', stock: '10' }],
  });
  const [uploadingEditImages, setUploadingEditImages] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);

  const [deletingProduct, setDeletingProduct] = useState(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.title?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q) ||
        p.variants?.some((v) => v.size?.toLowerCase().includes(q))
    );
  }, [products, search]);

  const editCategoryOptions = useMemo(() => {
    const names = categories.map((c) => c.name);
    if (editForm.category && !names.includes(editForm.category)) {
      return [editForm.category, ...names];
    }
    return names;
  }, [categories, editForm.category]);

  async function handleToggleStock(product) {
    if (togglingId) return;
    const nextInStock = !product.inStock;
    setTogglingId(product._id);

    try {
      const res = await fetch(`/api/products/${product._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inStock: nextInStock }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update stock.');

      onProductUpdated?.(data.product);
      onNotify?.(
        nextInStock ? 'Marked as In Stock' : 'Marked as Out of Stock',
        'success'
      );
    } catch (err) {
      onNotify?.(err.message || 'Stock update failed.', 'error');
    } finally {
      setTogglingId('');
    }
  }

  function openEditModal(product) {
    const existingVariants =
      Array.isArray(product.variants) && product.variants.length > 0
        ? product.variants.map((v) => {
            const parsed = parseSizeAndUnit(v.size);
            return {
              ...parsed,
              stock: String(v.stock ?? 0),
            };
          })
        : [
            {
              sizeValue: 'Standard',
              unit: '',
              customUnit: '',
              stock: product.inStock === false ? '0' : '10',
            },
          ];

    const existingImages =
      Array.isArray(product.images) && product.images.length > 0
        ? product.images.map((img) => ({
            url: img.url,
            publicId: img.publicId || '',
          }))
        : product.imageUrl
          ? [{ url: product.imageUrl, publicId: product.imagePublicId || '' }]
          : [];

    setEditingProduct(product);
    setShowAddCategory(false);
    setNewCategoryName('');
    setEditForm({
      title: product.title || '',
      category: product.category || categories[0]?.name || '',
      price: String(product.price ?? ''),
      mrp: product.mrp ? String(product.mrp) : '',
      description: product.description || '',
      images: existingImages,
      variants: existingVariants,
    });
  }

  function addEditVariantRow() {
    setEditForm((f) => ({
      ...f,
      variants: [
        ...f.variants,
        { sizeValue: '', unit: 'ml', customUnit: '', stock: '10' },
      ],
    }));
  }

  function updateEditVariant(index, field, value) {
    setEditForm((f) => ({
      ...f,
      variants: f.variants.map((row, idx) =>
        idx === index ? { ...row, [field]: value } : row
      ),
    }));
  }

  function removeEditVariantRow(index) {
    setEditForm((f) => ({
      ...f,
      variants:
        f.variants.length > 1
          ? f.variants.filter((_, idx) => idx !== index)
          : f.variants,
    }));
  }

  function removeEditImage(index) {
    setEditForm((f) => {
      if (f.images.length <= 1) {
        onNotify?.('Product must have at least 1 photo.', 'error');
        return f;
      }
      return {
        ...f,
        images: f.images.filter((_, idx) => idx !== index),
      };
    });
  }

  function makeEditImageCover(index) {
    if (index === 0) return;
    setEditForm((f) => {
      const next = [...f.images];
      const [chosen] = next.splice(index, 1);
      return { ...f, images: [chosen, ...next] };
    });
  }

  async function handleEditImageUpload(e) {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) return;

    const remaining = MAX_PRODUCT_IMAGES - editForm.images.length;
    if (remaining <= 0) {
      onNotify?.(`Maximum ${MAX_PRODUCT_IMAGES} photos allowed.`, 'error');
      if (editFileInputRef.current) editFileInputRef.current.value = '';
      return;
    }

    const toUpload = selectedFiles.slice(0, remaining);
    setUploadingEditImages(true);
    const uploaded = [];

    try {
      for (let i = 0; i < toUpload.length; i += 1) {
        const compressed = await imageCompression(toUpload[i], {
          maxWidthOrHeight: 800,
          maxSizeMB: 0.08,
          fileType: 'image/webp',
          useWebWorker: true,
        });

        const formData = new FormData();
        formData.append(
          'file',
          new File([compressed], `product-edit-${Date.now()}-${i}.webp`, {
            type: 'image/webp',
          })
        );
        formData.append('type', 'product');

        const res = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });
        const data = await res.json();
        if (!res.ok || !data.imageUrl) {
          throw new Error(data.error || 'Upload failed.');
        }

        uploaded.push({
          url: data.imageUrl,
          publicId: data.imagePublicId || '',
        });
      }

      setEditForm((f) => ({
        ...f,
        images: [...f.images, ...uploaded],
      }));
      onNotify?.(
        `Added ${uploaded.length} photo${uploaded.length > 1 ? 's' : ''}. Tap Save Changes to apply.`,
        'success'
      );
    } catch (err) {
      if (uploaded.length > 0) {
        setEditForm((f) => ({ ...f, images: [...f.images, ...uploaded] }));
      }
      onNotify?.(err.message || 'Could not upload photo.', 'error');
    } finally {
      setUploadingEditImages(false);
      if (editFileInputRef.current) editFileInputRef.current.value = '';
    }
  }

  async function handleQuickAddCategory() {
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
      setEditForm((f) => ({ ...f, category: data.category.name }));
      setNewCategoryName('');
      setShowAddCategory(false);
      onNotify?.(`Category "${data.category.name}" added!`, 'success');
    } catch (err) {
      onNotify?.(err.message || 'Failed to add category.', 'error');
    } finally {
      setAddingCategory(false);
    }
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editingProduct || savingEdit || uploadingEditImages) return;

    if (editForm.images.length === 0) {
      onNotify?.('Product must have at least 1 photo.', 'error');
      return;
    }

    const seen = new Set();
    const cleanedVariants = [];
    for (const row of editForm.variants) {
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
        onNotify?.('Every size row needs a size value.', 'error');
        return;
      }
      const key = sizeName.toLowerCase();
      if (seen.has(key)) {
        onNotify?.(`Duplicate size "${sizeName}" is not allowed.`, 'error');
        return;
      }
      seen.add(key);
      if (!Number.isFinite(stockNum) || stockNum < 0) {
        onNotify?.(`Enter a valid stock quantity for "${sizeName}".`, 'error');
        return;
      }
      cleanedVariants.push({ size: sizeName, stock: stockNum });
    }

    setSavingEdit(true);
    try {
      const res = await fetch(`/api/products/${editingProduct._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editForm.title.trim(),
          category: editForm.category,
          price: Number(editForm.price),
          mrp: editForm.mrp.trim() ? Number(editForm.mrp) : null,
          description: editForm.description.trim(),
          images: editForm.images,
          variants: cleanedVariants,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update product.');

      onProductUpdated?.(data.product);
      setEditingProduct(null);
      onNotify?.('Product & stock updated!', 'success');
    } catch (err) {
      onNotify?.(err.message || 'Update failed.', 'error');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingProduct || confirmingDelete) return;
    setConfirmingDelete(true);

    try {
      const res = await fetch(`/api/products/${deletingProduct._id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed.');

      onProductDeleted?.(deletingProduct._id);
      setDeletingProduct(null);
      onNotify?.('Product & photos deleted.', 'success');
    } catch (err) {
      onNotify?.(err.message || 'Could not delete product.', 'error');
    } finally {
      setConfirmingDelete(false);
    }
  }

  return (
    <div className="space-y-3">
      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, category, or size..."
          className="w-full min-h-[46px] pl-10 pr-9 rounded-lg bg-white border border-[#E0E0E0] text-sm text-[#212121] focus:outline-none focus:border-[#880E4F]"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-gray-500"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Count Indicator */}
      <p className="text-xs text-gray-600 px-1 font-medium">
        Showing {filtered.length} of {products.length} products
      </p>

      {/* Product List */}
      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="bg-white border border-[#E0E0E0] rounded-lg p-3 flex gap-3 animate-pulse"
            >
              <div className="w-16 h-16 rounded bg-gray-200 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-3/4 bg-gray-200 rounded" />
                <div className="h-4 w-1/3 bg-gray-200 rounded" />
                <div className="h-8 w-full bg-gray-200 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#E0E0E0] rounded-lg p-8 text-center">
          <PackageOpen className="w-10 h-10 text-gray-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-[#212121]">
            {products.length === 0
              ? 'No products uploaded yet'
              : 'No products match your search'}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            {products.length === 0
              ? 'Switch to "Add Product" to upload your first item.'
              : 'Try searching by another name, size, or category.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((product) => {
            const isToggling = togglingId === product._id;
            const inStock = product.inStock !== false;
            const variants =
              Array.isArray(product.variants) && product.variants.length > 0
                ? product.variants
                : [{ size: 'Standard', stock: inStock ? 10 : 0 }];
            const photoCount =
              Array.isArray(product.images) && product.images.length > 0
                ? product.images.length
                : 1;

            return (
              <div
                key={product._id}
                className="bg-white border border-[#E0E0E0] rounded-lg p-3 space-y-2.5"
              >
                <div className="flex gap-3">
                  <div className="relative w-16 h-16 rounded border border-[#E0E0E0] bg-[#FAFAFA] overflow-hidden shrink-0">
                    <Image
                      src={product.imageUrl}
                      alt={product.title}
                      fill
                      sizes="64px"
                      className={`object-cover ${!inStock ? 'opacity-50' : ''}`}
                    />
                    {photoCount > 1 && (
                      <span className="absolute bottom-0.5 right-0.5 bg-black/70 text-white text-[9px] font-bold px-1 rounded">
                        {photoCount}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-medium text-gray-500">
                      {product.category}
                    </p>
                    <h3 className="text-sm font-semibold text-[#212121] line-clamp-2 leading-snug">
                      {product.title}
                    </h3>
                    <div className="flex items-baseline gap-1.5 mt-1">
                      <span className="text-sm font-bold text-[#212121]">
                        {formatINR(product.price)}
                      </span>
                      {product.mrp && product.mrp > product.price && (
                        <span className="text-xs text-gray-500 line-through">
                          {formatINR(product.mrp)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Per-Size Stock Readout */}
                <div className="flex flex-wrap gap-1.5 bg-[#F1F3F6] px-2.5 py-1.5 rounded text-[11px]">
                  {variants.map((v, idx) => (
                    <span
                      key={`${v.size}-${idx}`}
                      className={`font-semibold ${
                        v.stock <= 0
                          ? 'text-red-600'
                          : v.stock <= 5
                            ? 'text-amber-700'
                            : 'text-gray-700'
                      }`}
                    >
                      {v.size}: {v.stock}
                      {v.stock <= 0 ? ' (Out)' : ''}
                      {idx < variants.length - 1 ? '  |' : ''}
                    </span>
                  ))}
                </div>

                {/* Controls Row: Stock Switch + Edit + Delete */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F1F3F6]">
                  <button
                    type="button"
                    disabled={isToggling}
                    onClick={() => handleToggleStock(product)}
                    aria-pressed={inStock}
                    className="flex items-center gap-2 min-h-[40px] pr-2 focus:outline-none"
                  >
                    <span
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                        inStock ? 'bg-[#388E3C]' : 'bg-gray-300'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                          inStock ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        inStock ? 'text-[#388E3C]' : 'text-gray-500'
                      }`}
                    >
                      {isToggling
                        ? 'Saving...'
                        : inStock
                          ? 'In Stock'
                          : 'Out of Stock'}
                    </span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(product)}
                      className="min-h-[40px] px-3 rounded border border-[#E0E0E0] bg-[#F1F3F6] hover:bg-gray-200 text-[#212121] text-xs font-semibold flex items-center gap-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingProduct(product)}
                      className="min-h-[40px] px-3 rounded border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Edit Modal (with Photos + Size/Unit & Remaining Stock) */}
      {editingProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit product"
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditingProduct(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-lg max-h-[90vh] flex flex-col overflow-hidden shadow-xl"
          >
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#E0E0E0]">
              <h2 className="text-base font-bold text-[#212121]">
                Edit Product &amp; Stock
              </h2>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveEdit}
              className="p-4 space-y-3.5 overflow-y-auto pb-safe"
            >
              {/* Multi-Image Manager */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-[#212121]">
                    Product Photos ({editForm.images.length}/{MAX_PRODUCT_IMAGES}
                    )
                  </label>
                  {uploadingEditImages && (
                    <span className="text-[11px] font-semibold text-[#880E4F] flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Uploading...
                    </span>
                  )}
                </div>

                <input
                  ref={editFileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleEditImageUpload}
                  className="hidden"
                />

                <div className="grid grid-cols-4 gap-2">
                  {editForm.images.map((img, idx) => (
                    <div
                      key={`${img.url}-${idx}`}
                      className={`relative aspect-square rounded overflow-hidden border bg-[#FAFAFA] ${
                        idx === 0
                          ? 'border-2 border-[#880E4F]'
                          : 'border-[#E0E0E0]'
                      }`}
                    >
                      <Image
                        src={img.url}
                        alt={`Photo ${idx + 1}`}
                        fill
                        sizes="96px"
                        className="object-cover"
                      />
                      {idx === 0 ? (
                        <span
                          className="absolute bottom-0.5 left-0.5 text-[9px] font-bold text-white px-1 rounded"
                          style={{
                            backgroundColor: 'var(--brand-primary, #880E4F)',
                          }}
                        >
                          Cover
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => makeEditImageCover(idx)}
                          className="absolute bottom-0.5 left-0.5 bg-black/70 text-white text-[9px] font-semibold px-1 rounded flex items-center gap-0.5"
                        >
                          <Star className="w-2 h-2" />
                          Cover
                        </button>
                      )}
                      {editForm.images.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeEditImage(idx)}
                          aria-label={`Remove photo ${idx + 1}`}
                          className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 hover:bg-red-600 text-white flex items-center justify-center"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}

                  {editForm.images.length < MAX_PRODUCT_IMAGES && (
                    <button
                      type="button"
                      disabled={uploadingEditImages}
                      onClick={() => editFileInputRef.current?.click()}
                      className="aspect-square rounded border-2 border-dashed border-gray-300 bg-[#F1F3F6] hover:bg-gray-100 disabled:opacity-50 flex flex-col items-center justify-center gap-0.5 text-gray-600"
                    >
                      <Plus className="w-4 h-4" />
                      <span className="text-[10px] font-semibold">Add</span>
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#212121] mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  required
                  value={editForm.title}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, title: e.target.value }))
                  }
                  className="w-full min-h-[44px] px-3 rounded border border-[#E0E0E0] text-sm focus:outline-none focus:border-[#880E4F]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-[#212121]">
                    Category
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowAddCategory((prev) => !prev)}
                    style={{ color: 'var(--brand-primary, #880E4F)' }}
                    className="text-xs font-semibold hover:underline flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" />
                    Add New
                  </button>
                </div>

                <select
                  value={editForm.category}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, category: e.target.value }))
                  }
                  className="w-full min-h-[44px] px-3 rounded border border-[#E0E0E0] text-sm bg-white focus:outline-none focus:border-[#880E4F]"
                >
                  {editCategoryOptions.map((catName) => (
                    <option key={catName} value={catName}>
                      {catName}
                    </option>
                  ))}
                </select>

                {showAddCategory && (
                  <div className="mt-2 flex items-center gap-2 p-2 rounded bg-[#F1F3F6] border border-[#E0E0E0]">
                    <input
                      type="text"
                      maxLength={50}
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleQuickAddCategory();
                        }
                      }}
                      placeholder="New category name"
                      className="flex-1 min-h-[38px] px-2.5 rounded border border-[#E0E0E0] bg-white text-xs text-[#212121] focus:outline-none focus:border-[#880E4F]"
                    />
                    <button
                      type="button"
                      disabled={addingCategory || !newCategoryName.trim()}
                      onClick={handleQuickAddCategory}
                      style={{
                        backgroundColor: 'var(--brand-primary, #880E4F)',
                      }}
                      className="min-h-[38px] px-3 rounded disabled:opacity-50 text-white text-xs font-bold shrink-0"
                    >
                      {addingCategory ? '...' : 'Add'}
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#212121] mb-1">
                    Selling Price (₹)
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    required
                    value={editForm.price}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, price: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 rounded border border-[#E0E0E0] text-sm font-semibold focus:outline-none focus:border-[#880E4F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#212121] mb-1">
                    MRP (₹)
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={editForm.mrp}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, mrp: e.target.value }))
                    }
                    placeholder="Optional"
                    className="w-full min-h-[44px] px-3 rounded border border-[#E0E0E0] text-sm focus:outline-none focus:border-[#880E4F]"
                  />
                </div>
              </div>

              {/* Size, Unit & Remaining Quantity Editor */}
              <div className="pt-2 border-t border-[#F1F3F6]">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-[#212121]">
                    Size, Unit &amp; Remaining Quantity
                  </label>
                  <button
                    type="button"
                    onClick={addEditVariantRow}
                    style={{ color: 'var(--brand-primary, #880E4F)' }}
                    className="text-xs font-bold hover:underline flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" />
                    Add Size
                  </button>
                </div>

                <div className="space-y-2">
                  {editForm.variants.map((row, idx) => (
                    <div
                      key={idx}
                      className="p-2 rounded bg-[#F1F3F6]/70 border border-[#E0E0E0] space-y-1.5"
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          required
                          maxLength={30}
                          value={row.sizeValue}
                          onChange={(e) =>
                            updateEditVariant(idx, 'sizeValue', e.target.value)
                          }
                          placeholder="Size (500)"
                          className="flex-1 min-w-0 min-h-[40px] px-2.5 rounded border border-[#E0E0E0] bg-white text-sm focus:outline-none focus:border-[#880E4F]"
                        />
                        <select
                          value={row.unit}
                          onChange={(e) =>
                            updateEditVariant(idx, 'unit', e.target.value)
                          }
                          aria-label="Size unit"
                          className="w-20 min-h-[40px] px-1.5 rounded border border-[#E0E0E0] bg-white text-xs font-semibold focus:outline-none focus:border-[#880E4F]"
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
                            updateEditVariant(idx, 'stock', e.target.value)
                          }
                          placeholder="Qty"
                          className="w-16 min-h-[40px] px-2 rounded border border-[#E0E0E0] bg-white text-sm font-semibold focus:outline-none focus:border-[#880E4F]"
                        />
                        {editForm.variants.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeEditVariantRow(idx)}
                            aria-label="Remove size"
                            className="w-8 h-10 rounded border border-[#E0E0E0] bg-white text-gray-500 hover:text-red-600 flex items-center justify-center shrink-0"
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
                            updateEditVariant(idx, 'customUnit', e.target.value)
                          }
                          placeholder="Custom unit (e.g., oz, pack)"
                          className="w-full min-h-[36px] px-2.5 rounded border border-[#E0E0E0] bg-white text-xs focus:outline-none focus:border-[#880E4F]"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#212121] mb-1">
                  Short Description
                </label>
                <textarea
                  rows={2}
                  value={editForm.description}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, description: e.target.value }))
                  }
                  className="w-full p-2.5 rounded border border-[#E0E0E0] text-sm focus:outline-none focus:border-[#880E4F]"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="flex-1 min-h-[46px] rounded border border-[#E0E0E0] bg-white text-sm font-semibold text-[#212121]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit || uploadingEditImages}
                  style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
                  className="flex-1 min-h-[46px] rounded hover:opacity-95 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-1.5"
                >
                  {savingEdit ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    'Save Changes'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Popup */}
      {deletingProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete product"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setDeletingProduct(null)}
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
                  Delete this product?
                </h2>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                  &quot;{deletingProduct.title}&quot; and all its photos will be
                  permanently removed from your store.
                </p>
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={confirmingDelete}
                onClick={() => setDeletingProduct(null)}
                className="flex-1 min-h-[44px] rounded border border-[#E0E0E0] bg-white text-sm font-semibold text-[#212121]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmingDelete}
                onClick={handleConfirmDelete}
                className="flex-1 min-h-[44px] rounded bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-1.5"
              >
                {confirmingDelete ? (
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
    </div>
  );
}
