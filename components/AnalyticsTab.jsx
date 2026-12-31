'use client';

import { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import {
  IndianRupee,
  ShoppingBag,
  Package,
  TrendingUp,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Trash2,
  BarChart3,
  Layers,
  Clock,
  Loader2,
} from 'lucide-react';
import { formatINR } from '@/lib/constants';

const RANGE_OPTIONS = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
  { id: 'all', label: 'All Time' },
];

export default function AnalyticsTab({ onNotify }) {
  const [range, setRange] = useState('30d');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expandedOrderId, setExpandedOrderId] = useState('');
  const [deletingId, setDeletingId] = useState('');

  const fetchAnalytics = useCallback(
    async (selectedRange = range) => {
      setLoading(true);
      try {
        const res = await fetch(`/api/analytics?range=${selectedRange}`, {
          cache: 'no-store',
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || 'Could not load analytics.');
        }
        setData(json);
      } catch (err) {
        onNotify?.(err.message || 'Failed to load Hisaab analytics.', 'error');
      } finally {
        setLoading(false);
      }
    },
    [range, onNotify]
  );

  useEffect(() => {
    fetchAnalytics(range);
  }, [range, fetchAnalytics]);

  async function handleDeleteOrder(orderId) {
    if (deletingId) return;
    const confirmed = window.confirm(
      'Remove this order from Hisaab analytics? (Product stock will not be changed.)'
    );
    if (!confirmed) return;

    setDeletingId(orderId);
    try {
      const res = await fetch(`/api/analytics?id=${encodeURIComponent(orderId)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Could not delete order record.');
      }
      onNotify?.('Order removed from Hisaab.', 'success');
      fetchAnalytics(range);
    } catch (err) {
      onNotify?.(err.message || 'Failed to delete order.', 'error');
    } finally {
      setDeletingId('');
    }
  }

  const summary = data?.summary || {
    totalRevenue: 0,
    totalSubtotal: 0,
    totalDelivery: 0,
    totalPackaging: 0,
    totalOrders: 0,
    totalUnits: 0,
    avgOrderValue: 0,
  };
  const dailyTrend = data?.dailyTrend || [];
  const categoryBreakdown = data?.categoryBreakdown || [];
  const productBreakdown = data?.productBreakdown || [];
  const recentOrders = data?.recentOrders || [];

  const maxDailyRev = Math.max(1, ...dailyTrend.map((d) => d.revenue || 0));

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header & Range Switcher */}
      <div className="bg-white border border-[#E0E0E0] rounded-lg p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3
              className="w-5 h-5"
              style={{ color: 'var(--brand-primary, #880E4F)' }}
            />
            <div>
              <h2 className="text-sm font-bold text-[#212121]">
                Sales Hisaab &amp; Analytics
              </h2>
              <p className="text-[11px] text-gray-500">
                Auto-recorded when delivery is ticked done on order links
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => fetchAnalytics(range)}
            disabled={loading}
            aria-label="Refresh analytics"
            className="w-9 h-9 rounded-md border border-[#E0E0E0] bg-[#FAFAFA] hover:bg-gray-100 flex items-center justify-center text-gray-700 shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {RANGE_OPTIONS.map((opt) => {
            const active = range === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                style={
                  active
                    ? {
                        background:
                          'var(--brand-bg, var(--brand-primary, #880E4F))',
                      }
                    : undefined
                }
                className={`min-h-[36px] rounded text-xs font-bold transition-colors ${
                  active
                    ? 'text-white shadow-sm'
                    : 'bg-[#F1F3F6] text-gray-700 hover:bg-gray-200'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading && !data ? (
        <div className="bg-white border border-[#E0E0E0] rounded-lg p-8 flex flex-col items-center justify-center gap-2 text-gray-500">
          <Loader2 className="w-6 h-6 animate-spin" />
          <p className="text-xs font-medium">Loading Hisaab...</p>
        </div>
      ) : (
        <>
          {/* KPI Summary Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <div
              className="rounded-lg p-3.5 text-white shadow-sm"
              style={{
                background: 'var(--brand-bg, var(--brand-primary, #880E4F))',
              }}
            >
              <div className="flex items-center justify-between text-white/80 text-[11px] font-semibold">
                <span>Total Revenue</span>
                <IndianRupee className="w-3.5 h-3.5" />
              </div>
              <p className="text-xl font-extrabold mt-1">
                {formatINR(summary.totalRevenue)}
              </p>
              <p className="text-[10px] text-white/80 mt-0.5">
                Products: {formatINR(summary.totalSubtotal)}
              </p>
            </div>

            <div className="bg-white border border-[#E0E0E0] rounded-lg p-3.5">
              <div className="flex items-center justify-between text-gray-500 text-[11px] font-semibold">
                <span>Orders Delivered</span>
                <ShoppingBag className="w-3.5 h-3.5 text-[#388E3C]" />
              </div>
              <p className="text-xl font-extrabold text-[#212121] mt-1">
                {summary.totalOrders}
              </p>
              <p className="text-[10px] text-gray-500 mt-0.5">
                Avg Order: {formatINR(summary.avgOrderValue)}
              </p>
            </div>

            <div className="bg-white border border-[#E0E0E0] rounded-lg p-3.5">
              <div className="flex items-center justify-between text-gray-500 text-[11px] font-semibold">
                <span>Products Sold</span>
                <Package className="w-3.5 h-3.5 text-[#2874F0]" />
              </div>
              <p className="text-xl font-extrabold text-[#212121] mt-1">
                {summary.totalUnits}
              </p>
              <p className="text-[10px] text-gray-500 mt-0.5">
                {productBreakdown.length} unique products
              </p>
            </div>

            <div className="bg-white border border-[#E0E0E0] rounded-lg p-3.5">
              <div className="flex items-center justify-between text-gray-500 text-[11px] font-semibold">
                <span>Delivery + Pack</span>
                <TrendingUp className="w-3.5 h-3.5 text-[#FB641B]" />
              </div>
              <p className="text-xl font-extrabold text-[#212121] mt-1">
                {formatINR(summary.totalDelivery + summary.totalPackaging)}
              </p>
              <p className="text-[10px] text-gray-500 mt-0.5">
                Del: {formatINR(summary.totalDelivery)} · Pack:{' '}
                {formatINR(summary.totalPackaging)}
              </p>
            </div>
          </div>

          {/* Empty State */}
          {summary.totalOrders === 0 ? (
            <div className="bg-white border border-[#E0E0E0] rounded-lg p-6 text-center space-y-1.5">
              <p className="text-sm font-bold text-[#212121]">
                No delivered orders in this period yet
              </p>
              <p className="text-xs text-gray-500 leading-relaxed">
                Whenever you open a WhatsApp order link (<code>/c/...</code>) and
                tick <strong>Delivery Done</strong>, the full product &amp;
                revenue Hisaab will automatically appear here.
              </p>
            </div>
          ) : (
            <>
              {/* Daily Revenue Trend Bar Chart (Pure CSS, Zero Lag) */}
              {dailyTrend.length > 0 && (
                <section className="bg-white border border-[#E0E0E0] rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-gray-600">
                      Daily Revenue Trend
                    </h3>
                    <span className="text-[11px] text-gray-500">
                      Last {dailyTrend.length} active{' '}
                      {dailyTrend.length === 1 ? 'day' : 'days'}
                    </span>
                  </div>

                  <div className="flex items-end gap-1.5 h-32 pt-4 overflow-x-auto no-scrollbar">
                    {dailyTrend.map((day) => {
                      const heightPct = Math.max(
                        10,
                        Math.round((day.revenue / maxDailyRev) * 100)
                      );
                      return (
                        <div
                          key={day.date}
                          className="flex-1 min-w-[36px] flex flex-col items-center gap-1 h-full justify-end"
                        >
                          <span className="text-[9px] font-bold text-gray-700 leading-none">
                            ₹{day.revenue}
                          </span>
                          <div
                            className="w-full max-w-[28px] rounded-t transition-all duration-300"
                            style={{
                              height: `${heightPct}%`,
                              background:
                                'var(--brand-bg, var(--brand-primary, #880E4F))',
                            }}
                            title={`${day.label}: ${formatINR(day.revenue)} (${day.orders} orders)`}
                          />
                          <span className="text-[9px] text-gray-500 whitespace-nowrap">
                            {day.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Category-Wise Breakdown */}
              {categoryBreakdown.length > 0 && (
                <section className="bg-white border border-[#E0E0E0] rounded-lg p-4 space-y-3">
                  <div className="flex items-center gap-1.5">
                    <Layers
                      className="w-4 h-4"
                      style={{ color: 'var(--brand-primary, #880E4F)' }}
                    />
                    <h3 className="text-xs font-bold uppercase tracking-wide text-gray-700">
                      Category-Wise Sales
                    </h3>
                  </div>

                  <div className="space-y-2.5">
                    {categoryBreakdown.map((cat) => (
                      <div key={cat.category} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#212121]">
                            {cat.category}{' '}
                            <span className="text-gray-500 font-normal">
                              ({cat.units} sold)
                            </span>
                          </span>
                          <span className="font-bold text-[#212121]">
                            {formatINR(cat.revenue)}{' '}
                            <span className="text-[11px] font-semibold text-[#388E3C]">
                              {cat.sharePercent}%
                            </span>
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-[#F1F3F6] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.max(4, cat.sharePercent)}%`,
                              background:
                                'var(--brand-bg, var(--brand-primary, #880E4F))',
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Product-Wise Breakdown ("What prod, how much") */}
              {productBreakdown.length > 0 && (
                <section className="bg-white border border-[#E0E0E0] rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-gray-700">
                      Product-Wise Hisaab ({productBreakdown.length})
                    </h3>
                    <span className="text-[11px] text-gray-500">
                      Sorted by revenue
                    </span>
                  </div>

                  <div className="divide-y divide-[#F1F3F6]">
                    {productBreakdown.map((prod, idx) => (
                      <div
                        key={`${prod.productId}-${idx}`}
                        className="py-2.5 flex items-start gap-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="relative w-11 h-11 rounded border border-[#E0E0E0] bg-[#FAFAFA] overflow-hidden shrink-0">
                          {prod.imageUrl ? (
                            <Image
                              src={prod.imageUrl}
                              alt={prod.title}
                              fill
                              sizes="44px"
                              className="object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-gray-400">
                              <Package className="w-4 h-4" />
                            </div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-[#212121] line-clamp-1">
                            {prod.title}
                          </p>
                          <p className="text-[11px] text-gray-500">
                            {prod.category} · {prod.orderCount}{' '}
                            {prod.orderCount === 1 ? 'order' : 'orders'}
                          </p>
                          {prod.sizes.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {prod.sizes.map((s) => (
                                <span
                                  key={s.size}
                                  className="px-1.5 py-0.5 rounded bg-[#F1F3F6] text-[10px] font-semibold text-gray-700"
                                >
                                  {s.size}: {s.qty}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-sm font-extrabold text-[#212121]">
                            {formatINR(prod.revenue)}
                          </p>
                          <p className="text-[11px] font-bold text-[#388E3C]">
                            {prod.units} pcs
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Recent Delivered Orders Log */}
              {recentOrders.length > 0 && (
                <section className="bg-white border border-[#E0E0E0] rounded-lg p-4 space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-gray-600" />
                    <h3 className="text-xs font-bold uppercase tracking-wide text-gray-700">
                      Delivered Orders Log ({recentOrders.length})
                    </h3>
                  </div>

                  <div className="space-y-2">
                    {recentOrders.map((order) => {
                      const isExpanded = expandedOrderId === order._id;
                      const formattedTime = order.completedAt
                        ? new Date(order.completedAt).toLocaleString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: 'numeric',
                            minute: '2-digit',
                          })
                        : '';

                      return (
                        <div
                          key={order._id}
                          className="border border-[#E0E0E0] rounded-md overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedOrderId(isExpanded ? '' : order._id)
                            }
                            className="w-full p-2.5 bg-[#FAFAFA] hover:bg-gray-100 flex items-center justify-between gap-2 text-left"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#212121]">
                                #{order.cartSlug}{' '}
                                <span className="font-normal text-gray-500">
                                  · {order.totalUnits}{' '}
                                  {order.totalUnits === 1 ? 'item' : 'items'}
                                </span>
                              </p>
                              <p className="text-[11px] text-gray-500">
                                {formattedTime}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-sm font-extrabold text-[#388E3C]">
                                {formatINR(order.grandTotal)}
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4 text-gray-500" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-gray-500" />
                              )}
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="p-3 bg-white border-t border-[#E0E0E0] space-y-2 animate-fade-in">
                              <div className="space-y-1.5">
                                {order.items.map((it, i) => (
                                  <div
                                    key={`${it.title}-${i}`}
                                    className="flex items-center justify-between text-xs gap-2"
                                  >
                                    <span className="text-gray-700 truncate">
                                      {it.title}{' '}
                                      <span className="text-gray-500">
                                        ({it.size}) × {it.quantity}
                                      </span>
                                    </span>
                                    <span className="font-semibold text-[#212121] shrink-0">
                                      {formatINR(it.lineTotal)}
                                    </span>
                                  </div>
                                ))}
                              </div>

                              <div className="pt-2 border-t border-[#F1F3F6] flex items-center justify-between text-[11px] text-gray-500">
                                <span>
                                  Del: {formatINR(order.deliveryCharge)} · Pack:{' '}
                                  {formatINR(order.packagingCharge)}
                                </span>
                                <button
                                  type="button"
                                  disabled={deletingId === order._id}
                                  onClick={() => handleDeleteOrder(order._id)}
                                  className="text-red-600 hover:underline inline-flex items-center gap-1 font-semibold"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  Remove
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
