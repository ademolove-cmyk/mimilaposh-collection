import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  orderItems,
  orders,
  productImages,
  products,
  productVariants,
  shippingAddresses,
  users,
  wishlistItems,
  wishlists,
} from '../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';

const router = Router();

router.use(requireAuth);

// GET /api/account/me
router.get('/me', async (req: AuthRequest, res) => {
  res.json({
    id: req.dbUser!.id,
    uid: req.dbUser!.uid,
    email: req.dbUser!.email,
    fullName: req.dbUser!.fullName,
    phone: req.dbUser!.phone,
    role: req.dbUser!.roleName,
  });
});

// PATCH /api/account/profile
const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).optional().default(''),
});

router.patch('/profile', async (req: AuthRequest, res) => {
  try {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please provide valid profile information.' });
    }

    const updated = await db
      .update(users)
      .set({
        fullName: parsed.data.fullName,
        phone: parsed.data.phone,
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.dbUser!.id))
      .returning();

    res.json({
      id: updated[0].id,
      email: updated[0].email,
      fullName: updated[0].fullName,
      phone: updated[0].phone,
      role: req.dbUser!.roleName,
    });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

// Saved Addresses
router.get('/addresses', async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(shippingAddresses)
      .where(eq(shippingAddresses.userId, req.dbUser!.id))
      .orderBy(desc(shippingAddresses.isDefault), desc(shippingAddresses.createdAt));
    res.json(rows);
  } catch (error) {
    console.error('Get addresses error:', error);
    res.status(500).json({ error: 'Unable to load saved addresses.' });
  }
});

const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).default('Home'),
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(30),
  streetAddress: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  country: z.string().trim().min(2).max(80).default('Nigeria'),
  postalCode: z.string().trim().max(30).optional().default(''),
  isDefault: z.boolean().optional().default(false),
});

router.post('/addresses', async (req: AuthRequest, res) => {
  try {
    const parsed = addressSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please complete all required address fields.' });
    }

    if (parsed.data.isDefault) {
      await db
        .update(shippingAddresses)
        .set({ isDefault: false })
        .where(eq(shippingAddresses.userId, req.dbUser!.id));
    }

    const inserted = await db
      .insert(shippingAddresses)
      .values({
        userId: req.dbUser!.id,
        ...parsed.data,
      })
      .returning();

    res.status(201).json(inserted[0]);
  } catch (error) {
    console.error('Add address error:', error);
    res.status(500).json({ error: 'Unable to save address.' });
  }
});

router.delete('/addresses/:id', async (req: AuthRequest, res) => {
  try {
    const addressId = Number(req.params.id);
    if (!Number.isInteger(addressId)) {
      return res.status(400).json({ error: 'Invalid address identifier.' });
    }
    await db
      .delete(shippingAddresses)
      .where(
        and(
          eq(shippingAddresses.id, addressId),
          eq(shippingAddresses.userId, req.dbUser!.id)
        )
      );
    res.json({ success: true });
  } catch (error) {
    console.error('Delete address error:', error);
    res.status(500).json({ error: 'Unable to remove address.' });
  }
});

// Order History
router.get('/orders', async (req: AuthRequest, res) => {
  try {
    const userOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, req.dbUser!.id))
      .orderBy(desc(orders.createdAt));

    if (userOrders.length === 0) {
      return res.json([]);
    }

    const orderIds = userOrders.map((o) => o.id);
    const items = await db
      .select()
      .from(orderItems)
      .where(inArray(orderItems.orderId, orderIds));

    const enriched = userOrders.map((o) => ({
      ...o,
      items: items.filter((i) => i.orderId === o.id),
    }));

    res.json(enriched);
  } catch (error) {
    console.error('Customer orders error:', error);
    res.status(500).json({ error: 'Unable to load order history.' });
  }
});

// Wishlist
async function getOrCreateWishlist(userId: number) {
  const rows = await db
    .select()
    .from(wishlists)
    .where(eq(wishlists.userId, userId))
    .limit(1);
  if (rows[0]) return rows[0];
  const inserted = await db
    .insert(wishlists)
    .values({ userId })
    .onConflictDoNothing({ target: wishlists.userId })
    .returning();
  if (inserted[0]) return inserted[0];
  const fallback = await db
    .select()
    .from(wishlists)
    .where(eq(wishlists.userId, userId))
    .limit(1);
  return fallback[0];
}

router.get('/wishlist', async (req: AuthRequest, res) => {
  try {
    const wishlist = await getOrCreateWishlist(req.dbUser!.id);
    const rows = await db
      .select({
        wishlistItemId: wishlistItems.id,
        product: products,
      })
      .from(wishlistItems)
      .innerJoin(products, eq(wishlistItems.productId, products.id))
      .where(eq(wishlistItems.wishlistId, wishlist.id))
      .orderBy(desc(wishlistItems.createdAt));

    const prodIds = rows.map((r) => r.product.id);
    if (prodIds.length === 0) return res.json([]);

    const [imgs, vars] = await Promise.all([
      db
        .select()
        .from(productImages)
        .where(inArray(productImages.productId, prodIds))
        .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder)),
      db
        .select()
        .from(productVariants)
        .where(inArray(productVariants.productId, prodIds)),
    ]);

    const items = rows.map((r) => ({
      ...r.product,
      images: imgs.filter((i) => i.productId === r.product.id),
      variants: vars.filter((v) => v.productId === r.product.id),
      totalStock: vars
        .filter((v) => v.productId === r.product.id)
        .reduce((acc, v) => acc + v.stockQuantity, 0),
    }));

    res.json(items);
  } catch (error) {
    console.error('Get wishlist error:', error);
    res.status(500).json({ error: 'Unable to load wishlist.' });
  }
});

router.post('/wishlist/:productId', async (req: AuthRequest, res) => {
  try {
    const productId = Number(req.params.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    const wishlist = await getOrCreateWishlist(req.dbUser!.id);
    await db
      .insert(wishlistItems)
      .values({ wishlistId: wishlist.id, productId })
      .onConflictDoNothing({
        target: [wishlistItems.wishlistId, wishlistItems.productId],
      });
    res.status(201).json({ success: true });
  } catch (error) {
    console.error('Add wishlist error:', error);
    res.status(500).json({ error: 'Unable to save item to wishlist.' });
  }
});

router.delete('/wishlist/:productId', async (req: AuthRequest, res) => {
  try {
    const productId = Number(req.params.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    const wishlist = await getOrCreateWishlist(req.dbUser!.id);
    await db
      .delete(wishlistItems)
      .where(
        and(
          eq(wishlistItems.wishlistId, wishlist.id),
          eq(wishlistItems.productId, productId)
        )
      );
    res.json({ success: true });
  } catch (error) {
    console.error('Remove wishlist error:', error);
    res.status(500).json({ error: 'Unable to remove item from wishlist.' });
  }
});

export default router;
