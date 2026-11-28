import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { and, asc, count, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  auditLogs,
  categories,
  contactSubmissions,
  coupons,
  inventoryTransactions,
  notifications,
  orderItems,
  orders,
  payments,
  productImages,
  products,
  productVariants,
  roles,
  users,
  websiteSettings,
} from '../db/schema.ts';
import { recordAuditLog } from '../db/users.ts';
import { requireAdmin, requireAuth, type AuthRequest } from '../middleware/auth.ts';

const router = Router();

router.use(requireAuth, requireAdmin);

const ALLOWED_ORDER_STATUSES = [
  'Order Received',
  'Payment Confirmed',
  'Processing',
  'Dispatched',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
] as const;

const UPLOAD_ROOT = path.resolve(process.cwd(), 'public', 'uploads');

function getClientIp(req: AuthRequest): string {
  return (
    (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() ||
    req.socket.remoteAddress ||
    ''
  );
}

// GET /api/admin/analytics
router.get('/analytics', async (req, res) => {
  try {
    const { from, to } = req.query as { from?: string; to?: string };
    const orderFilters = [];
    if (from) {
      const fromDate = new Date(from);
      if (!Number.isNaN(fromDate.getTime())) orderFilters.push(gte(orders.createdAt, fromDate));
    }
    if (to) {
      const toDate = new Date(to);
      if (!Number.isNaN(toDate.getTime())) orderFilters.push(lte(orders.createdAt, toDate));
    }

    const [
      allOrders,
      customerCountRow,
      productCountRow,
      lowStockRows,
      bestSellingRows,
      unreadNotifs,
    ] = await Promise.all([
      orderFilters.length > 0
        ? db.select().from(orders).where(and(...orderFilters)).orderBy(desc(orders.createdAt))
        : db.select().from(orders).orderBy(desc(orders.createdAt)),
      db.select({ value: count() }).from(users),
      db.select({ value: count() }).from(products).where(eq(products.isActive, true)),
      db
        .select({
          variantId: productVariants.id,
          sku: productVariants.sku,
          size: productVariants.size,
          color: productVariants.color,
          stockQuantity: productVariants.stockQuantity,
          lowStockThreshold: productVariants.lowStockThreshold,
          productId: products.id,
          productName: products.name,
        })
        .from(productVariants)
        .innerJoin(products, eq(productVariants.productId, products.id))
        .where(
          and(
            eq(products.isActive, true),
            sql`${productVariants.stockQuantity} <= ${productVariants.lowStockThreshold}`
          )
        )
        .orderBy(asc(productVariants.stockQuantity))
        .limit(12),
      db
        .select({
          id: products.id,
          name: products.name,
          sku: products.sku,
          priceKobo: products.priceKobo,
          salesCount: products.salesCount,
          isDemo: products.isDemo,
        })
        .from(products)
        .where(eq(products.isActive, true))
        .orderBy(desc(products.salesCount))
        .limit(6),
      db
        .select()
        .from(notifications)
        .where(eq(notifications.targetRole, 'admin'))
        .orderBy(desc(notifications.createdAt))
        .limit(10),
    ]);

    const paidOrders = allOrders.filter((o) => o.paymentStatus === 'paid');
    const totalRevenueKobo = paidOrders.reduce((sum, o) => sum + o.totalKobo, 0);
    const pendingOrders = allOrders.filter(
      (o) => !['Delivered', 'Cancelled'].includes(o.status)
    ).length;
    const completedOrders = allOrders.filter((o) => o.status === 'Delivered').length;

    // Group monthly sales trends
    const monthlyMap = new Map<string, { month: string; revenueKobo: number; orders: number }>();
    for (const o of paidOrders) {
      const dt = new Date(o.createdAt);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const existing = monthlyMap.get(key) || { month: key, revenueKobo: 0, orders: 0 };
      existing.revenueKobo += o.totalKobo;
      existing.orders += 1;
      monthlyMap.set(key, existing);
    }

    const monthlyTrends = Array.from(monthlyMap.values()).sort((a, b) =>
      a.month.localeCompare(b.month)
    );

    res.json({
      totalRevenueKobo,
      totalOrders: allOrders.length,
      paidOrdersCount: paidOrders.length,
      totalCustomers: customerCountRow[0]?.value ?? 0,
      totalProducts: productCountRow[0]?.value ?? 0,
      pendingOrders,
      completedOrders,
      lowStockProducts: lowStockRows,
      bestSellingProducts: bestSellingRows,
      monthlyTrends,
      notifications: unreadNotifs,
    });
  } catch (error) {
    console.error('Admin analytics error:', error);
    res.status(500).json({ error: 'Unable to load dashboard analytics.' });
  }
});

// POST /api/admin/upload (Safe image upload with path confinement & magic byte validation)
const uploadSchema = z.object({
  filename: z.string().min(1).max(120),
  dataUrl: z.string().min(20).max(6_000_000),
});

router.post('/upload', async (req: AuthRequest, res) => {
  try {
    const parsed = uploadSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid image payload.' });
    }

    const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
      parsed.data.dataUrl
    );
    if (!match) {
      return res.status(400).json({ error: 'Only PNG, JPG, and WebP images are permitted.' });
    }

    const mime = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 4 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image size must not exceed 4MB.' });
    }

    // Validate image magic bytes
    const isPng = buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    const isJpg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isWebp =
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP';

    if (!isPng && !isJpg && !isWebp) {
      return res.status(400).json({ error: 'Uploaded file signature does not match a valid image.' });
    }

    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    const safeName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;

    fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
    const resolvedTarget = path.resolve(UPLOAD_ROOT, safeName);
    if (!resolvedTarget.startsWith(UPLOAD_ROOT + path.sep)) {
      return res.status(400).json({ error: 'Invalid upload destination path.' });
    }

    fs.writeFileSync(resolvedTarget, buffer);

    await recordAuditLog({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'UPLOAD_IMAGE',
      entityType: 'media',
      entityId: safeName,
      ipAddress: getClientIp(req),
    });

    res.status(201).json({ url: `/uploads/${safeName}` });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Unable to save uploaded image.' });
  }
});

// Product Management
router.get('/products', async (_req, res) => {
  try {
    const prods = await db
      .select({
        product: products,
        categoryName: categories.name,
      })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .orderBy(desc(products.createdAt));

    const prodIds = prods.map((p) => p.product.id);
    const [imgs, vars] =
      prodIds.length > 0
        ? await Promise.all([
            db
              .select()
              .from(productImages)
              .where(inArray(productImages.productId, prodIds))
              .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder)),
            db
              .select()
              .from(productVariants)
              .where(inArray(productVariants.productId, prodIds))
              .orderBy(asc(productVariants.id)),
          ])
        : [[], []];

    res.json(
      prods.map((p) => ({
        ...p.product,
        categoryName: p.categoryName,
        images: imgs.filter((i) => i.productId === p.product.id),
        variants: vars.filter((v) => v.productId === p.product.id),
      }))
    );
  } catch (error) {
    console.error('Admin products error:', error);
    res.status(500).json({ error: 'Unable to load products.' });
  }
});

const productPayloadSchema = z.object({
  name: z.string().trim().min(2).max(160),
  sku: z.string().trim().min(2).max(60),
  brand: z.string().trim().min(1).max(80).default('Mimlaposh Collection'),
  shortDescription: z.string().trim().max(300).default(''),
  description: z.string().trim().max(5000).default(''),
  categoryId: z.number().int().positive(),
  priceNgn: z.number().positive(),
  compareAtPriceNgn: z.number().positive().nullable().optional(),
  isFeatured: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
  isNewArrival: z.boolean().default(true),
  isActive: z.boolean().default(true),
  isDemo: z.boolean().default(false),
  specifications: z.record(z.string(), z.string()).optional().default({}),
  images: z
    .array(
      z.object({
        url: z
          .string()
          .trim()
          .min(1)
          .refine(
            (u) =>
              u.startsWith('/uploads/') ||
              u.startsWith('/src/assets/') ||
              u.startsWith('atelier://') ||
              /^https?:\/\//i.test(u),
            'Invalid image URL scheme'
          ),
        altText: z.string().trim().max(160).optional().default(''),
      })
    )
    .min(1),
  variants: z
    .array(
      z.object({
        id: z.number().int().positive().optional(),
        sku: z.string().trim().min(2).max(60),
        size: z.string().trim().min(1).max(40),
        color: z.string().trim().min(1).max(40),
        colorHex: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).default('#111111'),
        stockQuantity: z.number().int().min(0),
        lowStockThreshold: z.number().int().min(0).default(5),
      })
    )
    .min(1),
});

function toSlug(name: string): string {
  return `${name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')}-${crypto.randomBytes(2).toString('hex')}`;
}

router.post('/products', async (req: AuthRequest, res) => {
  try {
    const parsed = productPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid product details provided.' });
    }
    const data = parsed.data;

    const created = await db.transaction(async (tx) => {
      const [prod] = await tx
        .insert(products)
        .values({
          name: data.name,
          slug: toSlug(data.name),
          sku: data.sku.toUpperCase(),
          brand: data.brand,
          shortDescription: data.shortDescription,
          description: data.description,
          categoryId: data.categoryId,
          priceKobo: Math.round(data.priceNgn * 100),
          compareAtPriceKobo: data.compareAtPriceNgn
            ? Math.round(data.compareAtPriceNgn * 100)
            : null,
          isFeatured: data.isFeatured,
          isBestSeller: data.isBestSeller,
          isNewArrival: data.isNewArrival,
          isActive: data.isActive,
          isDemo: data.isDemo,
          specifications: data.specifications,
          metaTitle: `${data.name} | Mimlaposh Collection`,
          metaDescription: data.shortDescription,
        })
        .returning();

      await tx.insert(productImages).values(
        data.images.map((img, idx) => ({
          productId: prod.id,
          url: img.url,
          altText: img.altText || data.name,
          sortOrder: idx,
          isPrimary: idx === 0,
        }))
      );

      for (const v of data.variants) {
        const [variant] = await tx
          .insert(productVariants)
          .values({
            productId: prod.id,
            sku: v.sku.toUpperCase(),
            size: v.size,
            color: v.color,
            colorHex: v.colorHex,
            stockQuantity: v.stockQuantity,
            lowStockThreshold: v.lowStockThreshold,
          })
          .returning();

        await tx.insert(inventoryTransactions).values({
          productId: prod.id,
          variantId: variant.id,
          delta: v.stockQuantity,
          previousStock: 0,
          newStock: v.stockQuantity,
          reason: 'initial_stock',
          referenceType: 'admin',
          referenceId: String(prod.id),
          performedByUserId: req.dbUser!.id,
        });
      }

      return prod;
    });

    await recordAuditLog({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'CREATE_PRODUCT',
      entityType: 'product',
      entityId: created.id,
      details: { name: created.name, sku: created.sku },
      ipAddress: getClientIp(req),
    });

    res.status(201).json(created);
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ error: 'Unable to create product. Ensure SKUs are unique.' });
  }
});

router.patch('/products/:id', async (req: AuthRequest, res) => {
  try {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    const parsed = productPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid product update payload.' });
    }
    const data = parsed.data;

    const updated = await db.transaction(async (tx) => {
      const [prod] = await tx
        .update(products)
        .set({
          name: data.name,
          sku: data.sku.toUpperCase(),
          brand: data.brand,
          shortDescription: data.shortDescription,
          description: data.description,
          categoryId: data.categoryId,
          priceKobo: Math.round(data.priceNgn * 100),
          compareAtPriceKobo: data.compareAtPriceNgn
            ? Math.round(data.compareAtPriceNgn * 100)
            : null,
          isFeatured: data.isFeatured,
          isBestSeller: data.isBestSeller,
          isNewArrival: data.isNewArrival,
          isActive: data.isActive,
          isDemo: data.isDemo,
          specifications: data.specifications,
          updatedAt: new Date(),
        })
        .where(eq(products.id, productId))
        .returning();

      if (!prod) return null;

      await tx.delete(productImages).where(eq(productImages.productId, productId));
      await tx.insert(productImages).values(
        data.images.map((img, idx) => ({
          productId,
          url: img.url,
          altText: img.altText || data.name,
          sortOrder: idx,
          isPrimary: idx === 0,
        }))
      );

      for (const v of data.variants) {
        if (v.id) {
          const existingRows = await tx
            .select()
            .from(productVariants)
            .where(
              and(
                eq(productVariants.id, v.id),
                eq(productVariants.productId, productId)
              )
            )
            .limit(1);
          const prev = existingRows[0]?.stockQuantity ?? 0;
          await tx
            .update(productVariants)
            .set({
              sku: v.sku.toUpperCase(),
              size: v.size,
              color: v.color,
              colorHex: v.colorHex,
              stockQuantity: v.stockQuantity,
              lowStockThreshold: v.lowStockThreshold,
              updatedAt: new Date(),
            })
            .where(eq(productVariants.id, v.id));

          if (prev !== v.stockQuantity) {
            await tx.insert(inventoryTransactions).values({
              productId,
              variantId: v.id,
              delta: v.stockQuantity - prev,
              previousStock: prev,
              newStock: v.stockQuantity,
              reason: 'manual_adjustment',
              referenceType: 'admin',
              referenceId: String(productId),
              performedByUserId: req.dbUser!.id,
            });
          }
        } else {
          const [createdVar] = await tx
            .insert(productVariants)
            .values({
              productId,
              sku: v.sku.toUpperCase(),
              size: v.size,
              color: v.color,
              colorHex: v.colorHex,
              stockQuantity: v.stockQuantity,
              lowStockThreshold: v.lowStockThreshold,
            })
            .returning();

          await tx.insert(inventoryTransactions).values({
            productId,
            variantId: createdVar.id,
            delta: v.stockQuantity,
            previousStock: 0,
            newStock: v.stockQuantity,
            reason: 'initial_stock',
            referenceType: 'admin',
            referenceId: String(productId),
            performedByUserId: req.dbUser!.id,
          });
        }
      }

      return prod;
    });

    if (!updated) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    await recordAuditLog({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'UPDATE_PRODUCT',
      entityType: 'product',
      entityId: productId,
      details: { name: updated.name },
      ipAddress: getClientIp(req),
    });

    res.json(updated);
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ error: 'Unable to update product.' });
  }
});

router.delete('/products/:id', async (req: AuthRequest, res) => {
  try {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId)) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    const mode = req.query.mode === 'hard' ? 'hard' : 'archive';

    if (mode === 'hard') {
      await db.delete(products).where(eq(products.id, productId));
    } else {
      await db
        .update(products)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(products.id, productId));
    }

    await recordAuditLog({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: mode === 'hard' ? 'DELETE_PRODUCT' : 'ARCHIVE_PRODUCT',
      entityType: 'product',
      entityId: productId,
      ipAddress: getClientIp(req),
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ error: 'Unable to delete or archive product.' });
  }
});

// Category Management
const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional().default(''),
  displayOrder: z.number().int().default(0),
});

router.post('/categories', async (req: AuthRequest, res) => {
  try {
    const parsed = categorySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid category payload.' });
    }
    const slug = parsed.data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const [created] = await db
      .insert(categories)
      .values({
        name: parsed.data.name,
        slug,
        description: parsed.data.description,
        displayOrder: parsed.data.displayOrder,
      })
      .returning();

    await recordAuditLog({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'CREATE_CATEGORY',
      entityType: 'category',
      entityId: created.id,
      details: { name: created.name },
      ipAddress: getClientIp(req),
    });

    res.status(201).json(created);
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({ error: 'Unable to create category.' });
  }
});

// Inventory Management
router.get('/inventory', async (_req, res) => {
  try {
    const [variants, ledger] = await Promise.all([
      db
        .select({
          variant: productVariants,
          productName: products.name,
          productSku: products.sku,
          isActiveProduct: products.isActive,
        })
        .from(productVariants)
        .innerJoin(products, eq(productVariants.productId, products.id))
        .orderBy(asc(productVariants.stockQuantity)),
      db
        .select({
          tx: inventoryTransactions,
          productName: products.name,
          variantSku: productVariants.sku,
        })
        .from(inventoryTransactions)
        .innerJoin(products, eq(inventoryTransactions.productId, products.id))
        .innerJoin(
          productVariants,
          eq(inventoryTransactions.variantId, productVariants.id)
        )
        .orderBy(desc(inventoryTransactions.createdAt))
        .limit(40),
    ]);

    res.json({
      variants: variants.map((v) => ({
        ...v.variant,
        productName: v.productName,
        productSku: v.productSku,
        isActiveProduct: v.isActiveProduct,
      })),
      transactions: ledger.map((l) => ({
        ...l.tx,
        productName: l.productName,
        variantSku: l.variantSku,
      })),
    });
  } catch (error) {
    console.error('Inventory error:', error);
    res.status(500).json({ error: 'Unable to load inventory data.' });
  }
});

router.patch('/variants/:id/stock', async (req: AuthRequest, res) => {
  try {
    const variantId = Number(req.params.id);
    const stockQuantity = Number(req.body?.stockQuantity);
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'manual_adjustment';

    if (!Number.isInteger(variantId) || !Number.isInteger(stockQuantity) || stockQuantity < 0) {
      return res.status(400).json({ error: 'Invalid stock quantity.' });
    }

    const updated = await db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(productVariants)
        .where(eq(productVariants.id, variantId))
        .limit(1);
      if (!existing[0]) return null;

      const prev = existing[0].stockQuantity;
      const [row] = await tx
        .update(productVariants)
        .set({ stockQuantity, updatedAt: new Date() })
        .where(eq(productVariants.id, variantId))
        .returning();

      await tx.insert(inventoryTransactions).values({
        productId: row.productId,
        variantId: row.id,
        delta: stockQuantity - prev,
        previousStock: prev,
        newStock: stockQuantity,
        reason,
        referenceType: 'admin',
        referenceId: String(row.id),
        performedByUserId: req.dbUser!.id,
      });

      return row;
    });

    if (!updated) return res.status(404).json({ error: 'Variant not found.' });

    await recordAuditLog({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'ADJUST_STOCK',
      entityType: 'product_variant',
      entityId: variantId,
      details: { stockQuantity, reason },
      ipAddress: getClientIp(req),
    });

    res.json(updated);
  } catch (error) {
    console.error('Stock adjust error:', error);
    res.status(500).json({ error: 'Unable to adjust stock.' });
  }
});

// Order Management
router.get('/orders', async (req, res) => {
  try {
    const { status, q, from, to } = req.query as Record<string, string | undefined>;
    const filters = [];

    if (status && status !== 'all') {
      filters.push(eq(orders.status, status));
    }
    if (q && q.trim()) {
      const pattern = `%${q.trim()}%`;
      const cond = or(
        ilike(orders.orderReference, pattern),
        ilike(orders.customerName, pattern),
        ilike(orders.guestEmail, pattern)
      );
      if (cond) filters.push(cond);
    }
    if (from) {
      const dt = new Date(from);
      if (!Number.isNaN(dt.getTime())) filters.push(gte(orders.createdAt, dt));
    }
    if (to) {
      const dt = new Date(to);
      if (!Number.isNaN(dt.getTime())) filters.push(lte(orders.createdAt, dt));
    }

    const rows =
      filters.length > 0
        ? await db.select().from(orders).where(and(...filters)).orderBy(desc(orders.createdAt))
        : await db.select().from(orders).orderBy(desc(orders.createdAt));

    if (rows.length === 0) return res.json([]);

    const ids = rows.map((o) => o.id);
    const [items, payRows] = await Promise.all([
      db.select().from(orderItems).where(inArray(orderItems.orderId, ids)),
      db.select().from(payments).where(inArray(payments.orderId, ids)),
    ]);

    res.json(
      rows.map((o) => ({
        ...o,
        items: items.filter((i) => i.orderId === o.id),
        payments: payRows.filter((p) => p.orderId === o.id),
      }))
    );
  } catch (error) {
    console.error('Admin orders error:', error);
    res.status(500).json({ error: 'Unable to load orders.' });
  }
});

router.get('/orders/export', async (_req, res) => {
  try {
    const rows = await db.select().from(orders).orderBy(desc(orders.createdAt));
    const header = [
      'OrderReference',
      'CustomerName',
      'Email',
      'Phone',
      'City',
      'State',
      'Country',
      'Status',
      'PaymentStatus',
      'Gateway',
      'SubtotalNGN',
      'DiscountNGN',
      'ShippingNGN',
      'TotalNGN',
      'CreatedAt',
    ].join(',');

    const escapeCsv = (val: unknown) =>
      `"${String(val ?? '').replace(/"/g, '""')}"`;

    const lines = rows.map((o) =>
      [
        escapeCsv(o.orderReference),
        escapeCsv(o.customerName),
        escapeCsv(o.guestEmail),
        escapeCsv(o.customerPhone),
        escapeCsv(o.shippingCity),
        escapeCsv(o.shippingState),
        escapeCsv(o.shippingCountry),
        escapeCsv(o.status),
        escapeCsv(o.paymentStatus),
        escapeCsv(o.paymentGateway),
        (o.subtotalKobo / 100).toFixed(2),
        (o.discountKobo / 100).toFixed(2),
        (o.shippingFeeKobo / 100).toFixed(2),
        (o.totalKobo / 100).toFixed(2),
        escapeCsv(o.createdAt.toISOString()),
      ].join(',')
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="mimlaposh-orders-report.csv"');
    res.send([header, ...lines].join('\n'));
  } catch (error) {
    console.error('Export orders error:', error);
    res.status(500).json({ error: 'Unable to export orders CSV.' });
  }
});

const statusUpdateSchema = z.object({
  status: z.enum(ALLOWED_ORDER_STATUSES),
  paymentStatus: z.enum(['pending', 'paid', 'failed', 'abandoned', 'refunded']).optional(),
});

router.patch('/orders/:id/status', async (req: AuthRequest, res) => {
  try {
    const orderId = Number(req.params.id);
    const parsed = statusUpdateSchema.safeParse(req.body);
    if (!Number.isInteger(orderId) || !parsed.success) {
      return res.status(400).json({ error: 'Invalid order status payload.' });
    }

    const updated = await db.transaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, orderId))
        .limit(1);
      const existing = existingRows[0];
      if (!existing) return null;

      // If cancelling an order that was already paid/stock-deducted, restore inventory safely
      if (
        parsed.data.status === 'Cancelled' &&
        existing.status !== 'Cancelled' &&
        existing.paymentStatus === 'paid'
      ) {
        const items = await tx
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, existing.id));

        for (const item of items) {
          if (!item.variantId || !item.productId) continue;
          const varRows = await tx
            .select()
            .from(productVariants)
            .where(eq(productVariants.id, item.variantId))
            .limit(1);
          if (!varRows[0]) continue;
          const prev = varRows[0].stockQuantity;
          const next = prev + item.quantity;
          await tx
            .update(productVariants)
            .set({ stockQuantity: next, updatedAt: new Date() })
            .where(eq(productVariants.id, item.variantId));

          await tx.insert(inventoryTransactions).values({
            productId: item.productId,
            variantId: item.variantId,
            delta: item.quantity,
            previousStock: prev,
            newStock: next,
            reason: 'order_restock',
            referenceType: 'order',
            referenceId: existing.orderReference,
            performedByUserId: req.dbUser!.id,
          });
        }
      }

      const [row] = await tx
        .update(orders)
        .set({
          status: parsed.data.status,
          paymentStatus: parsed.data.paymentStatus ?? existing.paymentStatus,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, orderId))
        .returning();

      return row;
    });

    if (!updated) return res.status(404).json({ error: 'Order not found.' });

    await recordAuditLog({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'UPDATE_ORDER_STATUS',
      entityType: 'order',
      entityId: updated.orderReference,
      details: { status: updated.status, paymentStatus: updated.paymentStatus },
      ipAddress: getClientIp(req),
    });

    res.json(updated);
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ error: 'Unable to update order status.' });
  }
});

// Customers
router.get('/customers', async (_req, res) => {
  try {
    const [allUsers, allOrders] = await Promise.all([
      db
        .select({
          id: users.id,
          email: users.email,
          fullName: users.fullName,
          phone: users.phone,
          isActive: users.isActive,
          roleName: roles.name,
          createdAt: users.createdAt,
        })
        .from(users)
        .innerJoin(roles, eq(users.roleId, roles.id))
        .orderBy(desc(users.createdAt)),
      db.select().from(orders).orderBy(desc(orders.createdAt)),
    ]);

    const enriched = allUsers.map((u) => {
      const custOrders = allOrders.filter(
        (o) => o.userId === u.id || o.guestEmail.toLowerCase() === u.email.toLowerCase()
      );
      const totalSpentKobo = custOrders
        .filter((o) => o.paymentStatus === 'paid')
        .reduce((sum, o) => sum + o.totalKobo, 0);
      return {
        ...u,
        ordersCount: custOrders.length,
        totalSpentKobo,
        recentOrders: custOrders.slice(0, 5),
      };
    });

    res.json(enriched);
  } catch (error) {
    console.error('Admin customers error:', error);
    res.status(500).json({ error: 'Unable to load customers.' });
  }
});

// Coupons & Promotions
router.get('/coupons', async (_req, res) => {
  try {
    const rows = await db.select().from(coupons).orderBy(desc(coupons.createdAt));
    res.json(rows);
  } catch (error) {
    console.error('Get coupons error:', error);
    res.status(500).json({ error: 'Unable to load coupons.' });
  }
});

const couponSchema = z.object({
  code: z.string().trim().min(3).max(32),
  description: z.string().trim().max(200).optional().default(''),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.number().int().positive(),
  minOrderAmountNgn: z.number().min(0).default(0),
  maxUses: z.number().int().positive().nullable().optional(),
  expiresAt: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
});

router.post('/coupons', async (req: AuthRequest, res) => {
  try {
    const parsed = couponSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid coupon configuration.' });
    }
    const d = parsed.data;
    const storedValue =
      d.discountType === 'percentage' ? Math.min(90, d.discountValue) : d.discountValue * 100;

    const [created] = await db
      .insert(coupons)
      .values({
        code: d.code.toUpperCase(),
        description: d.description,
        discountType: d.discountType,
        discountValue: storedValue,
        minOrderAmountKobo: Math.round(d.minOrderAmountNgn * 100),
        maxUses: d.maxUses ?? null,
        expiresAt: d.expiresAt ? new Date(d.expiresAt) : null,
        isActive: d.isActive,
      })
      .returning();

    await recordAuditLog({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'CREATE_COUPON',
      entityType: 'coupon',
      entityId: created.code,
      ipAddress: getClientIp(req),
    });

    res.status(201).json(created);
  } catch (error) {
    console.error('Create coupon error:', error);
    res.status(500).json({ error: 'Unable to create coupon. Code may already exist.' });
  }
});

router.patch('/coupons/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const isActive = Boolean(req.body?.isActive);
    const [updated] = await db
      .update(coupons)
      .set({ isActive })
      .where(eq(coupons.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Coupon not found.' });
    res.json(updated);
  } catch (error) {
    console.error('Toggle coupon error:', error);
    res.status(500).json({ error: 'Unable to update coupon.' });
  }
});

router.delete('/coupons/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(coupons).where(eq(coupons.id, id));
    res.json({ success: true });
  } catch (error) {
    console.error('Delete coupon error:', error);
    res.status(500).json({ error: 'Unable to delete coupon.' });
  }
});

// Website Content Management (CMS)
router.get('/settings', async (_req, res) => {
  try {
    const rows = await db.select().from(websiteSettings);
    const out: Record<string, unknown> = {};
    for (const r of rows) out[r.key] = r.value;
    res.json(out);
  } catch (error) {
    console.error('Get settings error:', error);
    res.status(500).json({ error: 'Unable to load website settings.' });
  }
});

router.put('/settings/:key', async (req: AuthRequest, res) => {
  try {
    const key = req.params.key.trim();
    const allowedKeys = [
      'store_announcement',
      'hero_banner',
      'promo_banner',
      'about_content',
      'contact_info',
      'shipping_config',
      'currency_rates',
    ];
    if (!allowedKeys.includes(key)) {
      return res.status(400).json({ error: 'Unknown settings key.' });
    }
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ error: 'Invalid settings payload.' });
    }

    const [updated] = await db
      .insert(websiteSettings)
      .values({
        key,
        value: req.body as Record<string, unknown>,
        updatedByUserId: req.dbUser!.id,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: websiteSettings.key,
        set: {
          value: req.body as Record<string, unknown>,
          updatedByUserId: req.dbUser!.id,
          updatedAt: new Date(),
        },
      })
      .returning();

    await recordAuditLog({
      actorUserId: req.dbUser!.id,
      actorEmail: req.dbUser!.email,
      action: 'UPDATE_SETTING',
      entityType: 'website_setting',
      entityId: key,
      ipAddress: getClientIp(req),
    });

    res.json(updated);
  } catch (error) {
    console.error('Update setting error:', error);
    res.status(500).json({ error: 'Unable to update website setting.' });
  }
});

// Audit Logs & Contact Submissions
router.get('/audit-logs', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(80);
    res.json(rows);
  } catch (error) {
    console.error('Audit logs error:', error);
    res.status(500).json({ error: 'Unable to load audit logs.' });
  }
});

router.get('/contact-submissions', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(contactSubmissions)
      .orderBy(desc(contactSubmissions.createdAt))
      .limit(50);
    res.json(rows);
  } catch (error) {
    console.error('Contact submissions error:', error);
    res.status(500).json({ error: 'Unable to load contact inquiries.' });
  }
});

export default router;
