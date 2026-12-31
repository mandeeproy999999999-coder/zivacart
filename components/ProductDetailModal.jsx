'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import Image from 'next/image';
import {
  Minus,
  Plus,
  ArrowLeft,
  X,
  ShoppingBag,
  ChevronLeft,
  ChevronRight,
  Heart,
  Share2,
  Tag,
  Star,
  Send,
  Loader2,
  MessageSquare,
} from 'lucide-react';
import { useCart, makeCartKey } from '@/context/CartContext';
import { formatINR, getEffectiveProductPricing } from '@/lib/constants';

export default function ProductDetailModal({
  product,
  allProducts = [],
  categoryDiscountMap = {},
  settings,
  onSelectProduct,
  onProductRatingUpdated,
  onNotify,
  onClose,
}) {
  const {
    getItemQuantity,
    addItem,
    incrementItem,
    decrementItem,
    setIsCartOpen,
    isWishlisted,
    toggleWishlist,
  } = useCart();

  const sliderRef = useRef(null);
  const scrollContainerRef = useRef(null);

  const productImages = useMemo(() => {
    if (!product) return [];
    if (Array.isArray(product.images) && product.images.length > 0) {
      return product.images.map((img) => img.url).filter(Boolean);
    }
    return product.imageUrl ? [product.imageUrl] : [];
  }, [product]);

  const [activeSlide, setActiveSlide] = useState(0);

  // Reviews & Ratings state
  const [reviews, setReviews] = useState([]);
  const [ratingSummary, setRatingSummary] = useState({
    avgRating: 0,
    reviewCount: 0,
    breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  });
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewName, setReviewName] = useState('');
  const [reviewStars, setReviewStars] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const variants = useMemo(() => {
    if (!product) return [];
    if (Array.isArray(product.variants) && product.variants.length > 0) {
      return product.variants;
    }
    return [{ size: 'Standard', stock: product.inStock === false ? 0 : 10 }];
  }, [product]);

  const defaultSize = useMemo(() => {
    if (variants.length === 0) return 'Standard';
    const firstAvailable = variants.find((v) => v.stock > 0);
    return (firstAvailable || variants[0]).size;
  }, [variants]);

  const [selectedSize, setSelectedSize] = useState(defaultSize);

  const pricing = useMemo(
    () =>
      product
        ? getEffectiveProductPricing(product, categoryDiscountMap)
        : null,
    [product, categoryDiscountMap]
  );

  // Related products in the same category ("You May Also Like")
  const relatedProducts = useMemo(() => {
    if (!product || !Array.isArray(allProducts)) return [];
    return allProducts
      .filter(
        (p) =>
          p._id !== product._id &&
          p.category === product.category &&
          p.inStock !== false
      )
      .slice(0, 6);
  }, [product, allProducts]);

  useEffect(() => {
    setSelectedSize(defaultSize);
    setActiveSlide(0);
    setShowReviewForm(false);
    if (sliderRef.current) {
      sliderRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [defaultSize, product?._id]);

  // Fetch reviews whenever a product opens
  useEffect(() => {
    if (!product?._id) return;
    let active = true;
    setLoadingReviews(true);
    setRatingSummary({
      avgRating: Number(product.avgRating) || 0,
      reviewCount: Number(product.reviewCount) || 0,
      breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    });

    fetch(`/api/products/${product._id}/reviews`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setReviews(Array.isArray(data.reviews) ? data.reviews : []);
        setRatingSummary({
          avgRating: Number(data.avgRating) || 0,
          reviewCount: Number(data.reviewCount) || 0,
          breakdown: data.breakdown || { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
        });
      })
      .catch(() => {
        // Keep silent fallback
      })
      .finally(() => {
        if (active) setLoadingReviews(false);
      });

    return () => {
      active = false;
    };
  }, [product?._id, product?.avgRating, product?.reviewCount]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKey);
    };
  }, [product, onClose]);

  if (!product || !pricing) return null;

  function scrollToSlide(index) {
    const clamped = Math.max(0, Math.min(productImages.length - 1, index));
    setActiveSlide(clamped);
    if (sliderRef.current) {
      sliderRef.current.scrollTo({
        left: clamped * sliderRef.current.clientWidth,
        behavior: 'smooth',
      });
    }
  }

  function handleSliderScroll() {
    if (!sliderRef.current) return;
    const width = sliderRef.current.clientWidth;
    if (width <= 0) return;
    const nextIdx = Math.round(sliderRef.current.scrollLeft / width);
    if (nextIdx !== activeSlide) {
      setActiveSlide(nextIdx);
    }
  }

  async function handleShareProduct() {
    const shareUrl = window.location.origin;
    const text = `Check out ${product.title} at ${formatINR(pricing.finalPrice)} on ${settings?.storeName || 'ZIVACART'}! ${shareUrl}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: product.title,
          text,
          url: shareUrl,
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        onNotify?.('Product link copied to clipboard!', 'success');
      }
    } catch {
      // User dismissed share sheet
    }
  }

  async function handleSubmitReview(e) {
    e.preventDefault();
    if (submittingReview) return;
    const cleanName = reviewName.trim();
    if (cleanName.length < 2) {
      onNotify?.('Please enter your name (at least 2 letters).', 'error');
      return;
    }

    setSubmittingReview(true);
    try {
      const res = await fetch(`/api/products/${product._id}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: cleanName,
          rating: reviewStars,
          comment: reviewComment.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit review.');
      }

      const nextReviews = [data.review, ...reviews];
      setReviews(nextReviews);
      setRatingSummary((prev) => {
        const nextBreak = { ...prev.breakdown };
        nextBreak[reviewStars] = (nextBreak[reviewStars] || 0) + 1;
        return {
          avgRating: data.avgRating,
          reviewCount: data.reviewCount,
          breakdown: nextBreak,
        };
      });
      onProductRatingUpdated?.(product._id, data.avgRating, data.reviewCount);
      setReviewName('');
      setReviewComment('');
      setReviewStars(5);
      setShowReviewForm(false);
      onNotify?.('Thanks for your review!', 'success');
    } catch (err) {
      onNotify?.(err.message || 'Failed to submit review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  }

  const activeVariant =
    variants.find((v) => v.size === selectedSize) ||
    variants[0] || { size: 'Standard', stock: 0 };
  const activeStock = Math.max(0, Number(activeVariant.stock) || 0);
  const totalStock = variants.reduce((s, v) => s + (Number(v.stock) || 0), 0);
  const isProductOut = product.inStock === false || totalStock <= 0;
  const isSelectedSizeOut = isProductOut || activeStock <= 0;

  const showSizePills =
    variants.length > 1 ||
    (variants.length === 1 && variants[0].size.toLowerCase() !== 'standard');

  const cartKey = makeCartKey(product._id, activeVariant.size);
  const quantity = getItemQuantity(product._id, activeVariant.size);
  const atStockLimit = quantity >= activeStock;
  const storeName = settings?.storeName || 'ZIVACART';
  const saved = isWishlisted(product._id);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={product.title}
      className="fixed inset-0 z-[100] bg-white md:bg-black/55 flex md:items-center md:justify-center animate-fade-in"
      onClick={onClose}
    >
      {/* Full-Screen on Mobile (0 gap at top — homescreen completely covered), Centered Modal on Desktop */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full h-[100dvh] md:h-auto md:max-h-[92vh] md:max-w-lg bg-white md:rounded-xl flex flex-col overflow-hidden md:shadow-2xl animate-slide-up"
      >
        {/* Top Full-Screen Sticky Header */}
        <div className="flex items-center justify-between px-3 sm:px-4 h-14 border-b border-[#E0E0E0] bg-white shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Go back"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#212121] hover:bg-gray-100 shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <span
                className="block text-[11px] font-bold uppercase tracking-wider truncate"
                style={{ color: 'var(--brand-primary, #880E4F)' }}
              >
                {product.category}
              </span>
              <p className="text-xs font-semibold text-[#212121] truncate">
                {product.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => toggleWishlist(product._id)}
              aria-label={saved ? 'Remove from saved' : 'Save product'}
              className="w-9 h-9 rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-100"
            >
              <Heart
                className={`w-4 h-4 ${
                  saved ? 'fill-[#E91E63] text-[#E91E63]' : 'text-gray-600'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={handleShareProduct}
              aria-label="Share product"
              className="w-9 h-9 rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-100"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product details"
              className="hidden md:flex w-9 h-9 rounded-full items-center justify-center text-gray-600 hover:bg-gray-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div ref={scrollContainerRef} className="overflow-y-auto flex-1">
          {/* Swipeable Multi-Image Gallery */}
          <div className="relative bg-[#FAFAFA] border-b border-[#F1F3F6]">
            <div
              ref={sliderRef}
              onScroll={handleSliderScroll}
              className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth"
            >
              {productImages.map((imgUrl, idx) => (
                <div
                  key={`${imgUrl}-${idx}`}
                  className="relative w-full shrink-0 snap-center aspect-square max-h-[380px]"
                >
                  <Image
                    src={imgUrl}
                    alt={`${product.title} - photo ${idx + 1}`}
                    fill
                    sizes="(max-width: 768px) 100vw, 512px"
                    className={`object-contain p-2 ${isProductOut ? 'opacity-60' : ''}`}
                  />
                </div>
              ))}
            </div>

            {isProductOut && (
              <span className="absolute top-3 left-3 bg-gray-800 text-white text-xs font-semibold px-2.5 py-1 rounded">
                Out of Stock
              </span>
            )}

            {productImages.length > 1 && (
              <>
                <span className="absolute top-3 right-3 bg-black/65 text-white text-[11px] font-semibold px-2 py-0.5 rounded-full">
                  {activeSlide + 1} / {productImages.length}
                </span>

                {activeSlide > 0 && (
                  <button
                    type="button"
                    onClick={() => scrollToSlide(activeSlide - 1)}
                    aria-label="Previous photo"
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-[#E0E0E0] shadow flex items-center justify-center text-[#212121]"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                )}

                {activeSlide < productImages.length - 1 && (
                  <button
                    type="button"
                    onClick={() => scrollToSlide(activeSlide + 1)}
                    aria-label="Next photo"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-[#E0E0E0] shadow flex items-center justify-center text-[#212121]"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                )}

                <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-black/40 px-2 py-1 rounded-full">
                  {productImages.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => scrollToSlide(idx)}
                      aria-label={`View photo ${idx + 1}`}
                      className={`h-2 rounded-full transition-all ${
                        idx === activeSlide
                          ? 'w-4 bg-white'
                          : 'w-2 bg-white/60 hover:bg-white/85'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Clickable Thumbnail Strip */}
          {productImages.length > 1 && (
            <div className="flex items-center gap-2 px-4 py-2 bg-white border-b border-[#F1F3F6] overflow-x-auto no-scrollbar">
              {productImages.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-thumb-${idx}`}
                  type="button"
                  onClick={() => scrollToSlide(idx)}
                  style={
                    idx === activeSlide
                      ? { borderColor: 'var(--brand-primary, #880E4F)' }
                      : undefined
                  }
                  className={`relative w-12 h-12 rounded overflow-hidden shrink-0 border-2 bg-[#FAFAFA] ${
                    idx === activeSlide
                      ? ''
                      : 'border-[#E0E0E0] opacity-75 hover:opacity-100'
                  }`}
                >
                  <Image
                    src={imgUrl}
                    alt={`Thumbnail ${idx + 1}`}
                    fill
                    sizes="48px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          <div className="p-4 space-y-4">
            {/* Title & Rating Pill */}
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#212121] leading-snug">
                {product.title}
              </h2>
              {ratingSummary.reviewCount > 0 && (
                <div className="flex items-center gap-2 mt-1.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#388E3C] text-white text-xs font-bold">
                    {ratingSummary.avgRating.toFixed(1)}
                    <Star className="w-3 h-3 fill-white text-white" />
                  </span>
                  <span className="text-xs text-gray-500 font-medium">
                    {ratingSummary.reviewCount}{' '}
                    {ratingSummary.reviewCount === 1 ? 'review' : 'reviews'}
                  </span>
                </div>
              )}
            </div>

            {/* Price Block */}
            <div className="space-y-1">
              <div className="flex items-baseline flex-wrap gap-2">
                <span className="text-2xl font-extrabold text-[#212121]">
                  {formatINR(pricing.finalPrice)}
                </span>
                {pricing.strikePrice &&
                  pricing.strikePrice > pricing.finalPrice && (
                    <>
                      <span className="text-sm text-gray-500 line-through">
                        {formatINR(pricing.strikePrice)}
                      </span>
                      {pricing.displayDiscountPercent > 0 && (
                        <span className="text-sm font-bold text-[#388E3C]">
                          {pricing.displayDiscountPercent}% off
                        </span>
                      )}
                    </>
                  )}
              </div>

              {pricing.hasCategoryDiscount && (
                <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#388E3C] bg-green-50 border border-green-200 px-2 py-0.5 rounded">
                  <Tag className="w-3 h-3" />
                  Special {pricing.categoryDiscountPercent}% {product.category}{' '}
                  discount applied
                </p>
              )}
            </div>

            {/* Size Variant Selector (shown inside product only) */}
            {showSizePills && (
              <div className="pt-3 border-t border-[#E0E0E0]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-gray-600">
                    Select Size / Variant
                  </span>
                  {!isSelectedSizeOut && activeStock <= 5 && (
                    <span className="text-xs font-semibold text-amber-700">
                      Only {activeStock} left
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {variants.map((v) => {
                    const isSelected = v.size === activeVariant.size;
                    const vOut = v.stock <= 0;
                    return (
                      <button
                        key={v.size}
                        type="button"
                        disabled={vOut}
                        onClick={() => setSelectedSize(v.size)}
                        style={
                          isSelected && !vOut
                            ? {
                                background:
                                  'var(--brand-bg, var(--brand-primary, #880E4F))',
                                borderColor: 'var(--brand-primary, #880E4F)',
                              }
                            : undefined
                        }
                        className={`min-h-[38px] px-3.5 py-1.5 rounded text-xs font-semibold border transition-colors ${
                          vOut
                            ? 'bg-gray-100 text-gray-400 border-gray-200 line-through cursor-not-allowed'
                            : isSelected
                              ? 'text-white'
                              : 'bg-[#F1F3F6] text-[#212121] border-[#E0E0E0] hover:bg-gray-200'
                        }`}
                      >
                        {v.size}
                        {vOut ? ' (Out)' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {!showSizePills && !isSelectedSizeOut && activeStock <= 5 && (
              <p className="text-xs font-semibold text-amber-700">
                Hurry — only {activeStock} left in stock
              </p>
            )}

            {/* Product Description */}
            {product.description ? (
              <div className="pt-3 border-t border-[#E0E0E0]">
                <h3 className="text-xs font-bold uppercase tracking-wide text-gray-600 mb-1">
                  Product Details
                </h3>
                <p className="text-sm text-gray-700 whitespace-pre-line leading-relaxed">
                  {product.description}
                </p>
              </div>
            ) : (
              <p className="text-xs text-gray-500 pt-1">
                100% genuine cosmetic product from {storeName}.
              </p>
            )}

            {/* Ratings & Reviews Section */}
            <div className="pt-4 border-t border-[#E0E0E0] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <MessageSquare
                    className="w-4 h-4"
                    style={{ color: 'var(--brand-primary, #880E4F)' }}
                  />
                  <h3 className="text-xs font-bold uppercase tracking-wide text-gray-700">
                    Ratings &amp; Reviews ({ratingSummary.reviewCount})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowReviewForm((v) => !v)}
                  style={{ color: 'var(--brand-primary, #880E4F)' }}
                  className="text-xs font-bold hover:underline"
                >
                  {showReviewForm ? 'Cancel' : '+ Write a Review'}
                </button>
              </div>

              {/* Rating Distribution Summary */}
              {ratingSummary.reviewCount > 0 && (
                <div className="bg-[#FAFAFA] border border-[#E0E0E0] rounded-lg p-3 flex items-center gap-4">
                  <div className="text-center pr-3 border-r border-[#E0E0E0] shrink-0">
                    <p className="text-2xl font-extrabold text-[#212121] leading-none">
                      {ratingSummary.avgRating.toFixed(1)}
                    </p>
                    <div className="flex items-center justify-center gap-0.5 mt-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3 h-3 ${
                            s <= Math.round(ratingSummary.avgRating)
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-gray-300'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-[10px] text-gray-500 mt-0.5">
                      {ratingSummary.reviewCount}{' '}
                      {ratingSummary.reviewCount === 1 ? 'rating' : 'ratings'}
                    </p>
                  </div>

                  <div className="flex-1 space-y-1">
                    {[5, 4, 3, 2, 1].map((star) => {
                      const count = ratingSummary.breakdown?.[star] || 0;
                      const pct =
                        ratingSummary.reviewCount > 0
                          ? Math.round((count / ratingSummary.reviewCount) * 100)
                          : 0;
                      return (
                        <div
                          key={star}
                          className="flex items-center gap-2 text-[11px]"
                        >
                          <span className="w-6 font-semibold text-gray-700 shrink-0">
                            {star}★
                          </span>
                          <div className="flex-1 h-1.5 rounded-full bg-gray-200 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#388E3C]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-5 text-right text-gray-500 shrink-0">
                            {count}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Write a Review Form */}
              {showReviewForm && (
                <form
                  onSubmit={handleSubmitReview}
                  className="bg-[#FAFAFA] border border-[#E0E0E0] rounded-lg p-3 space-y-2.5 animate-fade-in"
                >
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 mb-1">
                      Tap to Rate
                    </label>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setReviewStars(s)}
                          aria-label={`Rate ${s} stars`}
                          className="p-1 transition-transform active:scale-90"
                        >
                          <Star
                            className={`w-6 h-6 ${
                              s <= reviewStars
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-gray-300'
                            }`}
                          />
                        </button>
                      ))}
                      <span className="text-xs font-bold text-gray-700 ml-1">
                        {reviewStars}/5
                      </span>
                    </div>
                  </div>

                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={reviewName}
                    onChange={(e) => setReviewName(e.target.value)}
                    placeholder="Your name"
                    className="w-full min-h-[40px] px-3 rounded border border-[#E0E0E0] bg-white text-sm focus:outline-none focus:border-[#880E4F]"
                  />

                  <textarea
                    rows={2}
                    maxLength={500}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share your experience with this product (optional)"
                    className="w-full p-2.5 rounded border border-[#E0E0E0] bg-white text-sm focus:outline-none focus:border-[#880E4F]"
                  />

                  <button
                    type="submit"
                    disabled={submittingReview}
                    style={{
                      background:
                        'var(--brand-bg, var(--brand-primary, #880E4F))',
                    }}
                    className="w-full min-h-[42px] rounded text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    {submittingReview ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Posting...
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        Submit Review
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* Reviews List */}
              {loadingReviews ? (
                <p className="text-xs text-gray-500 py-2">Loading reviews...</p>
              ) : reviews.length === 0 ? (
                <p className="text-xs text-gray-500">
                  No reviews yet — be the first to rate this product!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {reviews.slice(0, 10).map((rev) => (
                    <div
                      key={rev._id}
                      className="border border-[#F1F3F6] bg-[#FAFAFA] rounded-md p-2.5 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#388E3C] text-white text-[10px] font-bold shrink-0">
                            {rev.rating}★
                          </span>
                          <span className="text-xs font-bold text-[#212121] truncate">
                            {rev.customerName}
                          </span>
                        </div>
                        {rev.createdAt && (
                          <span className="text-[10px] text-gray-400 shrink-0">
                            {new Date(rev.createdAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </span>
                        )}
                      </div>
                      {rev.comment && (
                        <p className="text-xs text-gray-700 leading-relaxed">
                          {rev.comment}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Related Products Strip ("You May Also Like") */}
            {relatedProducts.length > 0 && (
              <div className="pt-4 border-t border-[#E0E0E0]">
                <h3 className="text-xs font-bold uppercase tracking-wide text-gray-600 mb-2">
                  You May Also Like
                </h3>
                <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {relatedProducts.map((rel) => {
                    const relPricing = getEffectiveProductPricing(
                      rel,
                      categoryDiscountMap
                    );
                    return (
                      <button
                        key={rel._id}
                        type="button"
                        onClick={() => onSelectProduct?.(rel)}
                        className="w-28 shrink-0 text-left bg-[#FAFAFA] border border-[#E0E0E0] rounded overflow-hidden hover:border-gray-400 transition-colors"
                      >
                        <div className="relative w-full aspect-square bg-white">
                          <Image
                            src={rel.imageUrl}
                            alt={rel.title}
                            fill
                            sizes="112px"
                            className="object-cover"
                          />
                        </div>
                        <div className="p-1.5">
                          <p className="text-[11px] font-medium text-[#212121] line-clamp-1">
                            {rel.title}
                          </p>
                          <p className="text-xs font-bold text-[#212121] mt-0.5">
                            {formatINR(relPricing.finalPrice)}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Sticky Action Footer */}
        <div className="p-3 sm:p-4 border-t border-[#E0E0E0] bg-white pb-safe shrink-0">
          {isSelectedSizeOut ? (
            <button
              type="button"
              disabled
              className="w-full min-h-[48px] rounded bg-gray-200 text-gray-500 text-sm font-semibold cursor-not-allowed"
            >
              Out of Stock
            </button>
          ) : quantity === 0 ? (
            <button
              type="button"
              onClick={() =>
                addItem(
                  product,
                  activeVariant.size,
                  activeStock,
                  pricing.finalPrice,
                  pricing.strikePrice
                )
              }
              className="w-full min-h-[48px] rounded bg-[#FB641B] hover:bg-[#E55A14] text-white text-sm font-bold tracking-wide transition-colors"
            >
              + ADD TO CART · {formatINR(pricing.finalPrice)}
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              <div
                className="flex items-center justify-between border-2 rounded min-h-[48px] w-36 overflow-hidden shrink-0"
                style={{ borderColor: 'var(--brand-primary, #880E4F)' }}
              >
                <button
                  type="button"
                  onClick={() => decrementItem(cartKey)}
                  aria-label="Decrease quantity"
                  style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
                  className="w-11 min-h-[46px] flex items-center justify-center text-white hover:opacity-90"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span
                  className="text-sm font-bold"
                  style={{ color: 'var(--brand-primary, #880E4F)' }}
                >
                  {quantity}
                </span>
                <button
                  type="button"
                  disabled={atStockLimit}
                  onClick={() => incrementItem(cartKey, activeStock)}
                  aria-label="Increase quantity"
                  style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
                  className="w-11 min-h-[46px] flex items-center justify-center text-white hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  setIsCartOpen(true);
                }}
                style={{
                  background: 'var(--brand-bg, var(--brand-primary, #880E4F))',
                }}
                className="flex-1 min-h-[48px] rounded hover:opacity-95 text-white text-sm font-bold flex items-center justify-center gap-2"
              >
                <ShoppingBag className="w-4 h-4" />
                View Cart
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
