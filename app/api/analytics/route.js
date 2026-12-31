import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import OrderRecord from '@/models/OrderRecord';
import { getAdminSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

function getStartDateForRange(range) {
  const now = new Date();
  if (range === 'today') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return start;
  }
  if (range === '7d') {
    return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  }
  if (range === '30d') {
    return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }
  return null;
}

export async function GET(request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized. Admin login required.' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const range = ['today', '7d', '30d', 'all'].includes(searchParams.get('range'))
      ? searchParams.get('range')
      : '30d';

    await connectDB();

    const query = {};
    const startDate = getStartDateForRange(range);
    if (startDate) {
      query.completedAt = { $gte: startDate };
    }

    const orders = await OrderRecord.find(query)
      .sort({ completedAt: -1 })
      .lean();

    let totalRevenue = 0;
    let totalSubtotal = 0;
    let totalDelivery = 0;
    let totalPackaging = 0;
    let totalUnits = 0;

    const productMap = new Map();
    const categoryMap = new Map();
    const dailyMap = new Map();

    for (const order of orders) {
      const grand = Number(order.grandTotal) || 0;
      const sub = Number(order.subtotal) || 0;
      const del = Number(order.deliveryCharge) || 0;
      const pkg = Number(order.packagingCharge) || 0;

      totalRevenue += grand;
      totalSubtotal += sub;
      totalDelivery += del;
      totalPackaging += pkg;

      const dateObj = new Date(order.completedAt || order.createdAt || Date.now());
      const dayKey = dateObj.toISOString().slice(0, 10); // YYYY-MM-DD
      if (!dailyMap.has(dayKey)) {
        dailyMap.set(dayKey, {
          date: dayKey,
          label: dateObj.toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
          }),
          revenue: 0,
          orders: 0,
          units: 0,
        });
      }
      const dayBucket = dailyMap.get(dayKey);
      dayBucket.revenue += grand;
      dayBucket.orders += 1;

      for (const item of order.items || []) {
        const qty = Math.max(1, Number(item.quantity) || 1);
        const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
        const lineTotal =
          item.lineTotal !== undefined ? Number(item.lineTotal) : unitPrice * qty;
        const cat = String(item.category || 'Uncategorized').trim() || 'Uncategorized';
        const size = String(item.size || 'Standard').trim() || 'Standard';
        const prodKey = String(item.productId || item.title);

        totalUnits += qty;
        dayBucket.units += qty;

        // Category breakdown
        if (!categoryMap.has(cat)) {
          categoryMap.set(cat, {
            category: cat,
            units: 0,
            revenue: 0,
            orders: new Set(),
          });
        }
        const catEntry = categoryMap.get(cat);
        catEntry.units += qty;
        catEntry.revenue += lineTotal;
        catEntry.orders.add(order.cartSlug);

        // Product breakdown (with per-size details)
        if (!productMap.has(prodKey)) {
          productMap.set(prodKey, {
            productId: String(item.productId || ''),
            title: String(item.title || 'Product'),
            category: cat,
            imageUrl: item.imageUrl || '',
            units: 0,
            revenue: 0,
            orderCount: 0,
            _orderSlugs: new Set(),
            sizes: {},
          });
        }
        const prodEntry = productMap.get(prodKey);
        prodEntry.units += qty;
        prodEntry.revenue += lineTotal;
        prodEntry._orderSlugs.add(order.cartSlug);
        prodEntry.sizes[size] = (prodEntry.sizes[size] || 0) + qty;
      }
    }

    const totalOrders = orders.length;
    const avgOrderValue =
      totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

    const productBreakdown = Array.from(productMap.values())
      .map((p) => ({
        productId: p.productId,
        title: p.title,
        category: p.category,
        imageUrl: p.imageUrl,
        units: p.units,
        revenue: Math.round(p.revenue),
        orderCount: p._orderSlugs.size,
        sizes: Object.entries(p.sizes)
          .map(([size, qty]) => ({ size, qty }))
          .sort((a, b) => b.qty - a.qty),
      }))
      .sort((a, b) => b.revenue - a.revenue || b.units - a.units);

    const categoryBreakdown = Array.from(categoryMap.values())
      .map((c) => ({
        category: c.category,
        units: c.units,
        revenue: Math.round(c.revenue),
        orderCount: c.orders.size,
        sharePercent:
          totalSubtotal > 0
            ? Math.round((c.revenue / totalSubtotal) * 100)
            : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    const dailyTrend = Array.from(dailyMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14);

    const recentOrders = orders.slice(0, 50).map((o) => ({
      _id: o._id.toString(),
      cartSlug: o.cartSlug,
      totalUnits: o.totalUnits,
      subtotal: o.subtotal,
      deliveryCharge: o.deliveryCharge,
      packagingCharge: o.packagingCharge,
      grandTotal: o.grandTotal,
      locationUrl: o.locationUrl || null,
      completedAt: (o.completedAt || o.createdAt)
        ? new Date(o.completedAt || o.createdAt).toISOString()
        : null,
      items: (o.items || []).map((it) => ({
        title: it.title,
        category: it.category,
        size: it.size,
        unitPrice: it.unitPrice,
        quantity: it.quantity,
        lineTotal: it.lineTotal,
        imageUrl: it.imageUrl,
      })),
    }));

    return NextResponse.json(
      {
        range,
        summary: {
          totalRevenue: Math.round(totalRevenue),
          totalSubtotal: Math.round(totalSubtotal),
          totalDelivery: Math.round(totalDelivery),
          totalPackaging: Math.round(totalPackaging),
          totalOrders,
          totalUnits,
          avgOrderValue,
        },
        dailyTrend,
        categoryBreakdown,
        productBreakdown,
        recentOrders,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/analytics error:', error);
    return NextResponse.json(
      { error: 'Failed to load analytics data.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized. Admin login required.' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = String(searchParams.get('id') || '').trim();
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid order record ID.' }, { status: 400 });
    }

    await connectDB();
    const deleted = await OrderRecord.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Order record not found.' }, { status: 404 });
    }

    return NextResponse.json({ deletedId: id }, { status: 200 });
  } catch (error) {
    console.error('DELETE /api/analytics error:', error);
    return NextResponse.json(
      { error: 'Failed to delete order record.' },
      { status: 500 }
    );
  }
}
