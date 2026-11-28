import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  cartItems,
  carts,
  categories,
  contactSubmissions,
  coupons,
  newsletterSubscribers,
  notifications,
  orderItems,
  orders,
  productImages,
  products,
  productVariants,
  reviews,
  websiteSettings,
} from '../db/schema.ts';
import { optionalAuth, type AuthRequest } from '../middleware/auth.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { isGatewayConfigured } from '../services/payments.ts';

const router = Router();

const contactLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 8,
  keyPrefix: 'contact',
});

function getCartSessionId(req: AuthRequest): string {
  const headerId = req.headers['x-cart-session'];
  if (typeof headerId === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(headerId)) {
    return headerId;
  }
  return '';
}

async function getOrCreateCart(sessionId: string, userId?: number | null) {
  if (userId) {
    const userCarts = await db
      .select()
      .from(carts)
      .where(eq(carts.userId, userId))
      .limit(1);
    if (userCarts[0]) {
      return userCarts[0];
    }
  }

  if (sessionId) {
    const sessCarts = await db
      .select()
      .from(carts)
      .where(eq(carts.sessionId, sessionId))
      .limit(1);
    if (sessCarts[0]) {
      if (userId && !sessCarts[0].userId) {
        const updated = await db
          .update(carts)
          .set({ userId, updatedAt: new Date() })
          .where(eq(carts.id, sessCarts[0].id))
          .returning();
        return updated[0];
      }
      return sessCarts[0];
    }
  }

  const finalSession =
    sessionId || `mlp_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const inserted = await db
    .insert(carts)
    .values({
      sessionId: finalSession,
      userId: userId ?? null,
    })
    .returning();
  return inserted[0];
}

export async function buildCartPayload(cartId: number) {
  const cartRows = await db
    .select()
    .from(carts)
    .where(eq(carts.id, cartId))
    .limit(1);
  const cart = cartRows[0];
  if (!cart) {
    return {
      sessionId: '',
      items: [],
      couponCode: null,
      discountKobo: 0,
      subtotalKobo: 0,
      totalCount: 0,
    };
  }

  const rows = await db
    .select({
      itemId: cartItems.id,
      quantity: cartItems.quantity,
      productId: products.id,
      productName: products.name,
      productSlug: products.slug,
      productBrand: products.brand,
      basePriceKobo: products.priceKobo,
      isActiveProduct: products.isActive,
      variantId: productVariants.id,
      variantSku: productVariants.sku,
      size: productVariants.size,
      color: productVariants.color,
      colorHex: productVariants.colorHex,
      priceAdjustmentKobo: productVariants.priceAdjustmentKobo,
      stockQuantity: productVariants.stockQuantity,
    })
    .from(cartItems)
    .innerJoin(products, eq(cartItems.productId, products.id))
    .innerJoin(productVariants, eq(cartItems.variantId, productVariants.id))
    .where(eq(cartItems.cartId, cart.id))
    .orderBy(asc(cartItems.createdAt));

  const productIds = Array.from(new Set(rows.map((r) => r.productId)));
  const imageMap = new Map<number, string>();
  if (productIds.length > 0) {
    const imgs = await db
      .select()
      .from(productImages)
      .where(inArray(productImages.productId, productIds))
      .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder));
    for (const img of imgs) {
      if (!imageMap.has(img.productId)) {
        imageMap.set(img.productId, img.url);
      }
    }
  }

  let subtotalKobo = 0;
  let totalCount = 0;
  const items = rows.map((r) => {
    const unitPriceKobo = r.basePriceKobo + r.priceAdjustmentKobo;
    const lineTotalKobo = unitPriceKobo * r.quantity;
    subtotalKobo += lineTotalKobo;
    totalCount += r.quantity;
    return {
      id: r.itemId,
      productId: r.productId,
      productName: r.productName,
      productSlug: r.productSlug,
      brand: r.productBrand,
      variantId: r.variantId,
      sku: r.variantSku,
      size: r.size,
      color: r.color,
      colorHex: r.colorHex,
      unitPriceKobo,
      quantity: r.quantity,
      stockQuantity: r.stockQuantity,
      lineTotalKobo,
      imageUrl: imageMap.get(r.productId) || '',
    };
  });

  let discountKobo = 0;
  let activeCouponCode: string | null = cart.couponCode;
  if (activeCouponCode && subtotalKobo > 0) {
    const couponRows = await db
      .select()
      .from(coupons)
      .where(
        and(eq(coupons.code, activeCouponCode.toUpperCase()), eq(coupons.isActive, true))
      )
      .limit(1);
    const coupon = couponRows[0];
    const now = new Date();
    if (
      coupon &&
      (!coupon.expiresAt || coupon.expiresAt > now) &&
      (!coupon.maxUses || coupon.usedCount < coupon.maxUses) &&
      subtotalKobo >= coupon.minOrderAmountKobo
    ) {
      if (coupon.discountType === 'percentage') {
        discountKobo = Math.round((subtotalKobo * coupon.discountValue) / 100);
      } else {
        discountKobo = Math.min(coupon.discountValue, subtotalKobo);
      }
    } else {
      activeCouponCode = null;
    }
  }

  return {
    sessionId: cart.sessionId,
    items,
    couponCode: activeCouponCode,
    discountKobo,
    subtotalKobo,
    totalCount,
  };
}

// GET /api/bootstrap
router.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const [cats, settingsRows] = await Promise.all([
      db
        .select()
        .from(categories)
        .where(eq(categories.isActive, true))
        .orderBy(asc(categories.displayOrder), asc(categories.name)),
      db.select().from(websiteSettings),
    ]);

    const settings: Record<string, unknown> = {};
    for (const s of settingsRows) {
      settings[s.key] = s.value;
    }

    res.json({
      categories: cats,
      settings,
      gateways: {
        paystackConfigured: isGatewayConfigured('paystack'),
        flutterwaveConfigured: isGatewayConfigured('flutterwave'),
      },
      user: req.dbUser
        ? {
            id: req.dbUser.id,
            uid: req.dbUser.uid,
            email: req.dbUser.email,
            fullName: req.dbUser.fullName,
            phone: req.dbUser.phone,
            role: req.dbUser.roleName,
          }
        : null,
    });
  } catch (error) {
    console.error('Bootstrap error:', error);
    res.status(500).json({ error: 'Unable to load store configuration.' });
  }
});

// GET /api/products
router.get('/products', async (req, res) => {
  try {
    const {
      category,
      q,
      minPrice,
      maxPrice,
      size,
      color,
      brand,
      inStock,
      newArrivals,
      bestSellers,
      featured,
      sort = 'newest',
      page = '1',
      limit = '12',
    } = req.query as Record<string, string | undefined>;

    const conditions = [eq(products.isActive, true)];

    if (category && category !== 'all') {
      const catRow = await db
        .select()
        .from(categories)
        .where(eq(categories.slug, category))
        .limit(1);
      if (catRow[0]) {
        conditions.push(eq(products.categoryId, catRow[0].id));
      } else {
        return res.json({ items: [], total: 0, page: 1, totalPages: 1, facets: { sizes: [], colors: [], brands: [] } });
      }
    }

    if (q && q.trim()) {
      const pattern = `%${q.trim()}%`;
      const searchCond = or(
        ilike(products.name, pattern),
        ilike(products.shortDescription, pattern),
        ilike(products.brand, pattern),
        ilike(products.sku, pattern)
      );
      if (searchCond) conditions.push(searchCond);
    }

    if (minPrice && !Number.isNaN(Number(minPrice))) {
      conditions.push(gte(products.priceKobo, Math.round(Number(minPrice) * 100)));
    }
    if (maxPrice && !Number.isNaN(Number(maxPrice))) {
      conditions.push(lte(products.priceKobo, Math.round(Number(maxPrice) * 100)));
    }
    if (brand && brand !== 'all') {
      conditions.push(eq(products.brand, brand));
    }
    if (newArrivals === 'true') {
      conditions.push(eq(products.isNewArrival, true));
    }
    if (bestSellers === 'true') {
      conditions.push(eq(products.isBestSeller, true));
    }
    if (featured === 'true') {
      conditions.push(eq(products.isFeatured, true));
    }

    let orderByClause = desc(products.createdAt);
    if (sort === 'price_asc') orderByClause = asc(products.priceKobo);
    else if (sort === 'price_desc') orderByClause = desc(products.priceKobo);
    else if (sort === 'best_selling') orderByClause = desc(products.salesCount);
    else if (sort === 'popular') orderByClause = desc(products.viewCount);

    const allMatched = await db
      .select({
        product: products,
        categoryName: categories.name,
        categorySlug: categories.slug,
      })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .where(and(...conditions))
      .orderBy(orderByClause);

    const productIds = allMatched.map((m) => m.product.id);
    if (productIds.length === 0) {
      return res.json({
        items: [],
        total: 0,
        page: 1,
        totalPages: 1,
        facets: { sizes: [], colors: [], brands: [] },
      });
    }

    const [allImages, allVariants] = await Promise.all([
      db
        .select()
        .from(productImages)
        .where(inArray(productImages.productId, productIds))
        .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder)),
      db
        .select()
        .from(productVariants)
        .where(
          and(
            inArray(productVariants.productId, productIds),
            eq(productVariants.isActive, true)
          )
        ),
    ]);

    const imagesByProd = new Map<number, typeof allImages>();
    for (const img of allImages) {
      const list = imagesByProd.get(img.productId) || [];
      list.push(img);
      imagesByProd.set(img.productId, list);
    }

    const variantsByProd = new Map<number, typeof allVariants>();
    const sizeSet = new Set<string>();
    const colorSet = new Set<string>();
    const brandSet = new Set<string>();

    for (const v of allVariants) {
      const list = variantsByProd.get(v.productId) || [];
      list.push(v);
      variantsByProd.set(v.productId, list);
      sizeSet.add(v.size);
      colorSet.add(v.color);
    }

    const enriched = allMatched
      .map((row) => {
        brandSet.add(row.product.brand);
        const pVariants = variantsByProd.get(row.product.id) || [];
        const pImages = imagesByProd.get(row.product.id) || [];
        const totalStock = pVariants.reduce((sum, v) => sum + v.stockQuantity, 0);
        return {
          ...row.product,
          categoryName: row.categoryName,
          categorySlug: row.categorySlug,
          images: pImages,
          variants: pVariants,
          totalStock,
        };
      })
      .filter((item) => {
        if (inStock === 'true' && item.totalStock <= 0) return false;
        if (size && size !== 'all') {
          if (!item.variants.some((v) => v.size === size)) return false;
        }
        if (color && color !== 'all') {
          if (!item.variants.some((v) => v.color === color)) return false;
        }
        return true;
      });

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(48, Math.max(1, Number(limit) || 12));
    const total = enriched.length;
    const totalPages = Math.max(1, Math.ceil(total / limitNum));
    const offset = (pageNum - 1) * limitNum;
    const paginated = enriched.slice(offset, offset + limitNum);

    res.json({
      items: paginated,
      total,
      page: pageNum,
      totalPages,
      facets: {
        sizes: Array.from(sizeSet).sort(),
        colors: Array.from(colorSet).sort(),
        brands: Array.from(brandSet).sort(),
      },
    });
  } catch (error) {
    console.error('Products fetch error:', error);
    res.status(500).json({ error: 'Unable to load products right now.' });
  }
});

// GET /api/products/:slug
router.get('/products/:slug', async (req, res) => {
  try {
    const slug = req.params.slug;
    const rows = await db
      .select({
        product: products,
        categoryName: categories.name,
        categorySlug: categories.slug,
      })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .where(and(eq(products.slug, slug), eq(products.isActive, true)))
      .limit(1);

    const found = rows[0];
    if (!found) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    // Increment view counter asynchronously
    db.update(products)
      .set({ viewCount: sql`${products.viewCount} + 1` })
      .where(eq(products.id, found.product.id))
      .catch(() => {});

    const [images, variants, productReviews, relatedRows] = await Promise.all([
      db
        .select()
        .from(productImages)
        .where(eq(productImages.productId, found.product.id))
        .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder)),
      db
        .select()
        .from(productVariants)
        .where(
          and(
            eq(productVariants.productId, found.product.id),
            eq(productVariants.isActive, true)
          )
        )
        .orderBy(asc(productVariants.id)),
      db
        .select()
        .from(reviews)
        .where(
          and(
            eq(reviews.productId, found.product.id),
            eq(reviews.isApproved, true)
          )
        )
        .orderBy(desc(reviews.createdAt)),
      db
        .select({
          product: products,
          categoryName: categories.name,
          categorySlug: categories.slug,
        })
        .from(products)
        .innerJoin(categories, eq(products.categoryId, categories.id))
        .where(
          and(
            eq(products.isActive, true),
            sql`${products.id} != ${found.product.id}`
          )
        )
        .orderBy(desc(products.isFeatured), desc(products.salesCount))
        .limit(4),
    ]);

    const relatedIds = relatedRows.map((r) => r.product.id);
    const relatedImgs =
      relatedIds.length > 0
        ? await db
            .select()
            .from(productImages)
            .where(inArray(productImages.productId, relatedIds))
            .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder))
        : [];
    const relatedVariants =
      relatedIds.length > 0
        ? await db
            .select()
            .from(productVariants)
            .where(inArray(productVariants.productId, relatedIds))
        : [];

    const related = relatedRows.map((r) => ({
      ...r.product,
      categoryName: r.categoryName,
      categorySlug: r.categorySlug,
      images: relatedImgs.filter((i) => i.productId === r.product.id),
      variants: relatedVariants.filter((v) => v.productId === r.product.id),
      totalStock: relatedVariants
        .filter((v) => v.productId === r.product.id)
        .reduce((acc, v) => acc + v.stockQuantity, 0),
    }));

    const totalStock = variants.reduce((sum, v) => sum + v.stockQuantity, 0);
    const avgRating =
      productReviews.length > 0
        ? Number(
            (
              productReviews.reduce((s, r) => s + r.rating, 0) /
              productReviews.length
            ).toFixed(1)
          )
        : 0;

    res.json({
      ...found.product,
      categoryName: found.categoryName,
      categorySlug: found.categorySlug,
      images,
      variants,
      totalStock,
      reviews: productReviews,
      averageRating: avgRating,
      reviewCount: productReviews.length,
      related,
    });
  } catch (error) {
    console.error('Product detail error:', error);
    res.status(500).json({ error: 'Unable to load product details.' });
  }
});

// POST /api/products/:slug/reviews
const reviewSchema = z.object({
  authorName: z.string().trim().min(2).max(80),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().default(''),
  comment: z.string().trim().min(5).max(1200),
});

router.post('/products/:slug/reviews', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please provide a valid rating and review.' });
    }

    const prodRows = await db
      .select()
      .from(products)
      .where(eq(products.slug, req.params.slug))
      .limit(1);
    const product = prodRows[0];
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    let isVerifiedPurchase = false;
    if (req.dbUser) {
      const pastOrders = await db
        .select({ id: orders.id })
        .from(orders)
        .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
        .where(
          and(
            eq(orders.userId, req.dbUser.id),
            eq(orders.paymentStatus, 'paid'),
            eq(orderItems.productId, product.id)
          )
        )
        .limit(1);
      isVerifiedPurchase = pastOrders.length > 0;
    }

    const inserted = await db
      .insert(reviews)
      .values({
        productId: product.id,
        userId: req.dbUser?.id ?? null,
        authorName: parsed.data.authorName,
        rating: parsed.data.rating,
        title: parsed.data.title,
        comment: parsed.data.comment,
        isVerifiedPurchase,
        isApproved: true,
      })
      .returning();

    res.status(201).json(inserted[0]);
  } catch (error) {
    console.error('Review submit error:', error);
    res.status(500).json({ error: 'Unable to submit review.' });
  }
});

// Cart Endpoints
router.get('/cart', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const sessionId = getCartSessionId(req);
    const cart = await getOrCreateCart(sessionId, req.dbUser?.id);
    const payload = await buildCartPayload(cart.id);
    res.json(payload);
  } catch (error) {
    console.error('Get cart error:', error);
    res.status(500).json({ error: 'Unable to fetch shopping bag.' });
  }
});

const addCartSchema = z.object({
  productId: z.number().int().positive(),
  variantId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(25),
});

router.post('/cart/items', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = addCartSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid cart item selection.' });
    }

    const { productId, variantId, quantity } = parsed.data;

    const variantRows = await db
      .select()
      .from(productVariants)
      .innerJoin(products, eq(productVariants.productId, products.id))
      .where(
        and(
          eq(productVariants.id, variantId),
          eq(productVariants.productId, productId),
          eq(productVariants.isActive, true),
          eq(products.isActive, true)
        )
      )
      .limit(1);

    const variant = variantRows[0]?.product_variants;
    if (!variant) {
      return res.status(404).json({ error: 'Selected product variation is unavailable.' });
    }
    if (variant.stockQuantity <= 0) {
      return res.status(409).json({ error: 'This size/variation is currently out of stock.' });
    }

    const sessionId = getCartSessionId(req);
    const cart = await getOrCreateCart(sessionId, req.dbUser?.id);

    const existingRows = await db
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.variantId, variantId)))
      .limit(1);

    const existing = existingRows[0];
    const desiredQty = (existing?.quantity || 0) + quantity;
    if (desiredQty > variant.stockQuantity) {
      return res.status(409).json({
        error: `Only ${variant.stockQuantity} unit(s) available in stock for ${variant.size} (${variant.color}).`,
      });
    }

    if (existing) {
      await db
        .update(cartItems)
        .set({ quantity: desiredQty, updatedAt: new Date() })
        .where(eq(cartItems.id, existing.id));
    } else {
      await db.insert(cartItems).values({
        cartId: cart.id,
        productId,
        variantId,
        quantity: desiredQty,
      });
    }

    const payload = await buildCartPayload(cart.id);
    res.json(payload);
  } catch (error) {
    console.error('Add to cart error:', error);
    res.status(500).json({ error: 'Unable to add item to bag.' });
  }
});

const updateCartItemSchema = z.object({
  quantity: z.number().int().min(1).max(25).optional(),
  variantId: z.number().int().positive().optional(),
});

router.patch('/cart/items/:itemId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const itemId = Number(req.params.itemId);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ error: 'Invalid cart item identifier.' });
    }

    const parsed = updateCartItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid cart update payload.' });
    }

    const sessionId = getCartSessionId(req);
    const cart = await getOrCreateCart(sessionId, req.dbUser?.id);

    const existingRows = await db
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)))
      .limit(1);

    const existing = existingRows[0];
    if (!existing) {
      return res.status(404).json({ error: 'Bag item not found.' });
    }

    const targetVariantId = parsed.data.variantId ?? existing.variantId;
    const targetQuantity = parsed.data.quantity ?? existing.quantity;

    const variantRows = await db
      .select()
      .from(productVariants)
      .where(
        and(
          eq(productVariants.id, targetVariantId),
          eq(productVariants.productId, existing.productId),
          eq(productVariants.isActive, true)
        )
      )
      .limit(1);

    const variant = variantRows[0];
    if (!variant) {
      return res.status(404).json({ error: 'Selected variation is unavailable.' });
    }
    if (targetQuantity > variant.stockQuantity) {
      return res.status(409).json({
        error: `Only ${variant.stockQuantity} unit(s) available in stock for ${variant.size}.`,
      });
    }

    if (targetVariantId !== existing.variantId) {
      // Check if target variant is already in cart; if so merge safely
      const duplicate = await db
        .select()
        .from(cartItems)
        .where(
          and(
            eq(cartItems.cartId, cart.id),
            eq(cartItems.variantId, targetVariantId)
          )
        )
        .limit(1);

      if (duplicate[0]) {
        const mergedQty = Math.min(
          variant.stockQuantity,
          duplicate[0].quantity + targetQuantity
        );
        await db
          .update(cartItems)
          .set({ quantity: mergedQty, updatedAt: new Date() })
          .where(eq(cartItems.id, duplicate[0].id));
        await db.delete(cartItems).where(eq(cartItems.id, existing.id));
      } else {
        await db
          .update(cartItems)
          .set({
            variantId: targetVariantId,
            quantity: targetQuantity,
            updatedAt: new Date(),
          })
          .where(eq(cartItems.id, existing.id));
      }
    } else {
      await db
        .update(cartItems)
        .set({ quantity: targetQuantity, updatedAt: new Date() })
        .where(eq(cartItems.id, existing.id));
    }

    const payload = await buildCartPayload(cart.id);
    res.json(payload);
  } catch (error) {
    console.error('Update cart item error:', error);
    res.status(500).json({ error: 'Unable to update bag item.' });
  }
});

router.delete('/cart/items/:itemId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const itemId = Number(req.params.itemId);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ error: 'Invalid cart item identifier.' });
    }
    const sessionId = getCartSessionId(req);
    const cart = await getOrCreateCart(sessionId, req.dbUser?.id);

    await db
      .delete(cartItems)
      .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)));

    const payload = await buildCartPayload(cart.id);
    res.json(payload);
  } catch (error) {
    console.error('Delete cart item error:', error);
    res.status(500).json({ error: 'Unable to remove bag item.' });
  }
});

router.post('/cart/coupon', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const sessionId = getCartSessionId(req);
    const cart = await getOrCreateCart(sessionId, req.dbUser?.id);

    if (!code) {
      await db
        .update(carts)
        .set({ couponCode: null, updatedAt: new Date() })
        .where(eq(carts.id, cart.id));
      return res.json(await buildCartPayload(cart.id));
    }

    const currentCart = await buildCartPayload(cart.id);
    const couponRows = await db
      .select()
      .from(coupons)
      .where(and(eq(coupons.code, code), eq(coupons.isActive, true)))
      .limit(1);

    const coupon = couponRows[0];
    if (!coupon) {
      return res.status(404).json({ error: 'Invalid or inactive discount code.' });
    }
    if (coupon.expiresAt && coupon.expiresAt <= new Date()) {
      return res.status(400).json({ error: 'This discount code has expired.' });
    }
    if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) {
      return res.status(400).json({ error: 'This discount code has reached its usage limit.' });
    }
    if (currentCart.subtotalKobo < coupon.minOrderAmountKobo) {
      const minNgn = (coupon.minOrderAmountKobo / 100).toLocaleString('en-NG');
      return res.status(400).json({
        error: `Minimum order of ₦${minNgn} is required for code ${coupon.code}.`,
      });
    }

    await db
      .update(carts)
      .set({ couponCode: coupon.code, updatedAt: new Date() })
      .where(eq(carts.id, cart.id));

    res.json(await buildCartPayload(cart.id));
  } catch (error) {
    console.error('Apply coupon error:', error);
    res.status(500).json({ error: 'Unable to validate discount code.' });
  }
});

// POST /api/contact (with honeypot + rate limiting)
const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(150),
  phone: z.string().trim().max(40).optional().default(''),
  subject: z.string().trim().min(3).max(150),
  message: z.string().trim().min(10).max(2500),
  website: z.string().optional().default(''), // Honeypot field (must be empty)
});

router.post('/contact', contactLimiter, async (req, res) => {
  try {
    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please complete all required fields accurately.' });
    }

    // Honeypot spam protection
    if (parsed.data.website && parsed.data.website.trim().length > 0) {
      return res.status(200).json({ success: true, message: 'Message received.' });
    }

    const ip =
      (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() ||
      req.socket.remoteAddress ||
      '';

    await db.insert(contactSubmissions).values({
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      subject: parsed.data.subject,
      message: parsed.data.message,
      ipAddress: ip,
    });

    await db.insert(notifications).values({
      targetRole: 'admin',
      title: 'New Concierge Inquiry',
      message: `${parsed.data.name}: ${parsed.data.subject}`,
      type: 'info',
      linkUrl: '/admin',
    });

    res.status(201).json({
      success: true,
      message: 'Thank you for contacting Mimlaposh Collection. Our concierge team will respond shortly.',
    });
  } catch (error) {
    console.error('Contact form error:', error);
    res.status(500).json({ error: 'Unable to submit your inquiry right now.' });
  }
});

// POST /api/newsletter
const newsletterSchema = z.object({
  email: z.string().trim().email().max(150),
});

router.post('/newsletter', contactLimiter, async (req, res) => {
  try {
    const parsed = newsletterSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    await db
      .insert(newsletterSubscribers)
      .values({ email: parsed.data.email.toLowerCase() })
      .onConflictDoNothing({ target: newsletterSubscribers.email });

    res.status(201).json({
      success: true,
      message: 'Welcome to the Mimlaposh Atelier List.',
    });
  } catch (error) {
    console.error('Newsletter error:', error);
    res.status(500).json({ error: 'Unable to complete subscription.' });
  }
});

export default router;
