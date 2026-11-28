import crypto from 'crypto';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  cartItems,
  carts,
  coupons,
  inventoryTransactions,
  notifications,
  orderItems,
  orders,
  payments,
  productImages,
  products,
  productVariants,
  websiteSettings,
} from '../db/schema.ts';
import { optionalAuth, type AuthRequest } from '../middleware/auth.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import {
  initializeFlutterwavePayment,
  initializePaystackPayment,
  verifyFlutterwaveTransaction,
  verifyFlutterwaveWebhookHash,
  verifyPaystackPayment,
  verifyPaystackWebhookSignature,
} from '../services/payments.ts';

const router = Router();

const checkoutLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxRequests: 25,
  keyPrefix: 'checkout',
});

async function getShippingConfig() {
  const rows = await db
    .select()
    .from(websiteSettings)
    .where(eq(websiteSettings.key, 'shipping_config'))
    .limit(1);
  const val = (rows[0]?.value || {}) as Record<string, number>;
  return {
    lagosFeeKobo: Number(val.lagosFeeKobo ?? 350000),
    nigeriaOtherFeeKobo: Number(val.nigeriaOtherFeeKobo ?? 650000),
    westAfricaFeeKobo: Number(val.westAfricaFeeKobo ?? 2500000),
    internationalFeeKobo: Number(val.internationalFeeKobo ?? 4500000),
    freeShippingThresholdKobo: Number(val.freeShippingThresholdKobo ?? 15000000),
  };
}

function computeShippingFeeKobo(
  country: string,
  state: string,
  subtotalKobo: number,
  cfg: Awaited<ReturnType<typeof getShippingConfig>>
): number {
  const normCountry = country.trim().toLowerCase();
  const normState = state.trim().toLowerCase();

  if (normCountry === 'nigeria') {
    if (subtotalKobo >= cfg.freeShippingThresholdKobo) return 0;
    if (normState === 'lagos' || normState === 'abuja' || normState === 'fct') {
      return cfg.lagosFeeKobo;
    }
    return cfg.nigeriaOtherFeeKobo;
  }

  const westAfricaCountries = ['ghana', 'benin', 'togo', 'senegal', 'ivory coast', "cote d'ivoire", 'cameroon', 'gambia', 'sierra leone'];
  if (westAfricaCountries.includes(normCountry)) {
    return cfg.westAfricaFeeKobo;
  }
  return cfg.internationalFeeKobo;
}

const calculateSchema = z.object({
  country: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  couponCode: z.string().trim().max(40).optional().nullable(),
  items: z
    .array(
      z.object({
        variantId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(25),
      })
    )
    .min(1),
});

router.post('/checkout/calculate', async (req, res) => {
  try {
    const parsed = calculateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid shipping or item payload.' });
    }

    const variantIds = parsed.data.items.map((i) => i.variantId);
    const rows = await db
      .select({
        variant: productVariants,
        product: products,
      })
      .from(productVariants)
      .innerJoin(products, eq(productVariants.productId, products.id))
      .where(inArray(productVariants.id, variantIds));

    const byVariantId = new Map(rows.map((r) => [r.variant.id, r]));
    let subtotalKobo = 0;

    for (const item of parsed.data.items) {
      const record = byVariantId.get(item.variantId);
      if (!record || !record.product.isActive || !record.variant.isActive) {
        return res.status(404).json({ error: 'One or more selected products are unavailable.' });
      }
      if (record.variant.stockQuantity < item.quantity) {
        return res.status(409).json({
          error: `Insufficient stock for ${record.product.name} (${record.variant.size}).`,
        });
      }
      const unitPrice = record.product.priceKobo + record.variant.priceAdjustmentKobo;
      subtotalKobo += unitPrice * item.quantity;
    }

    let discountKobo = 0;
    if (parsed.data.couponCode) {
      const code = parsed.data.couponCode.trim().toUpperCase();
      const couponRows = await db
        .select()
        .from(coupons)
        .where(and(eq(coupons.code, code), eq(coupons.isActive, true)))
        .limit(1);
      const coupon = couponRows[0];
      const now = new Date();
      if (
        coupon &&
        (!coupon.expiresAt || coupon.expiresAt > now) &&
        (!coupon.maxUses || coupon.usedCount < coupon.maxUses) &&
        subtotalKobo >= coupon.minOrderAmountKobo
      ) {
        discountKobo =
          coupon.discountType === 'percentage'
            ? Math.round((subtotalKobo * coupon.discountValue) / 100)
            : Math.min(coupon.discountValue, subtotalKobo);
      }
    }

    const cfg = await getShippingConfig();
    const shippingFeeKobo = computeShippingFeeKobo(
      parsed.data.country,
      parsed.data.state,
      subtotalKobo - discountKobo,
      cfg
    );

    res.json({
      subtotalKobo,
      discountKobo,
      shippingFeeKobo,
      totalKobo: Math.max(0, subtotalKobo - discountKobo + shippingFeeKobo),
    });
  } catch (error) {
    console.error('Checkout calculate error:', error);
    res.status(500).json({ error: 'Unable to calculate order totals.' });
  }
});

const createOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(150),
  phone: z.string().trim().min(6).max(30),
  shippingAddress: z.string().trim().min(5).max(300),
  shippingCity: z.string().trim().min(2).max(100),
  shippingState: z.string().trim().min(2).max(100),
  shippingCountry: z.string().trim().min(2).max(80).default('Nigeria'),
  deliveryInstructions: z.string().trim().max(400).optional().default(''),
  couponCode: z.string().trim().max(40).optional().nullable(),
  paymentGateway: z.enum(['paystack', 'flutterwave']),
  cartSessionId: z.string().trim().max(100).optional(),
  items: z
    .array(
      z.object({
        variantId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(25),
      })
    )
    .min(1),
});

router.post('/checkout/orders', checkoutLimiter, optionalAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Please check your delivery and contact details.',
      });
    }

    const input = parsed.data;
    const cfg = await getShippingConfig();

    const createdResult = await db.transaction(async (tx) => {
      const variantIds = input.items.map((i) => i.variantId);
      const variantRows = await tx
        .select({
          variant: productVariants,
          product: products,
        })
        .from(productVariants)
        .innerJoin(products, eq(productVariants.productId, products.id))
        .where(inArray(productVariants.id, variantIds));

      const mapByVariant = new Map(variantRows.map((r) => [r.variant.id, r]));
      const prodIds = Array.from(new Set(variantRows.map((r) => r.product.id)));
      const imgRows =
        prodIds.length > 0
          ? await tx
              .select()
              .from(productImages)
              .where(inArray(productImages.productId, prodIds))
              .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder))
          : [];
      const imgByProd = new Map<number, string>();
      for (const img of imgRows) {
        if (!imgByProd.has(img.productId)) imgByProd.set(img.productId, img.url);
      }

      let subtotalKobo = 0;
      const snapshotItems: Array<{
        productId: number;
        variantId: number;
        productNameSnapshot: string;
        skuSnapshot: string;
        sizeSnapshot: string;
        colorSnapshot: string;
        imageUrlSnapshot: string;
        unitPriceKoboSnapshot: number;
        quantity: number;
        lineTotalKobo: number;
      }> = [];

      for (const reqItem of input.items) {
        const record = mapByVariant.get(reqItem.variantId);
        if (!record || !record.product.isActive || !record.variant.isActive) {
          throw Object.assign(new Error('One of the selected items is no longer available.'), {
            statusCode: 404,
          });
        }
        if (record.variant.stockQuantity < reqItem.quantity) {
          throw Object.assign(
            new Error(
              `Insufficient stock for ${record.product.name} (${record.variant.size}). Available: ${record.variant.stockQuantity}.`
            ),
            { statusCode: 409 }
          );
        }

        const unitPriceKoboSnapshot =
          record.product.priceKobo + record.variant.priceAdjustmentKobo;
        const lineTotalKobo = unitPriceKoboSnapshot * reqItem.quantity;
        subtotalKobo += lineTotalKobo;

        snapshotItems.push({
          productId: record.product.id,
          variantId: record.variant.id,
          productNameSnapshot: record.product.name,
          skuSnapshot: record.variant.sku,
          sizeSnapshot: record.variant.size,
          colorSnapshot: record.variant.color,
          imageUrlSnapshot: imgByProd.get(record.product.id) || '',
          unitPriceKoboSnapshot,
          quantity: reqItem.quantity,
          lineTotalKobo,
        });
      }

      let discountKobo = 0;
      let appliedCoupon: string | null = null;
      if (input.couponCode) {
        const code = input.couponCode.trim().toUpperCase();
        const couponRows = await tx
          .select()
          .from(coupons)
          .where(and(eq(coupons.code, code), eq(coupons.isActive, true)))
          .limit(1);
        const coupon = couponRows[0];
        const now = new Date();
        if (
          coupon &&
          (!coupon.expiresAt || coupon.expiresAt > now) &&
          (!coupon.maxUses || coupon.usedCount < coupon.maxUses) &&
          subtotalKobo >= coupon.minOrderAmountKobo
        ) {
          appliedCoupon = coupon.code;
          discountKobo =
            coupon.discountType === 'percentage'
              ? Math.round((subtotalKobo * coupon.discountValue) / 100)
              : Math.min(coupon.discountValue, subtotalKobo);
        }
      }

      const shippingFeeKobo = computeShippingFeeKobo(
        input.shippingCountry,
        input.shippingState,
        subtotalKobo - discountKobo,
        cfg
      );
      const totalKobo = Math.max(0, subtotalKobo - discountKobo + shippingFeeKobo);

      const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
      const orderReference = `MLP-${new Date().getFullYear()}-${suffix}`;
      const paymentReference = `PAY-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

      const [newOrder] = await tx
        .insert(orders)
        .values({
          orderReference,
          userId: req.dbUser?.id ?? null,
          guestEmail: input.email.toLowerCase(),
          customerName: input.customerName,
          customerPhone: input.phone,
          shippingAddress: input.shippingAddress,
          shippingCity: input.shippingCity,
          shippingState: input.shippingState,
          shippingCountry: input.shippingCountry,
          deliveryInstructions: input.deliveryInstructions,
          currency: 'NGN',
          exchangeRate: '1.000000',
          subtotalKobo,
          discountKobo,
          shippingFeeKobo,
          totalKobo,
          couponCode: appliedCoupon,
          status: 'Order Received',
          paymentStatus: 'pending',
          paymentGateway: input.paymentGateway,
        })
        .returning();

      await tx.insert(orderItems).values(
        snapshotItems.map((si) => ({
          orderId: newOrder.id,
          ...si,
        }))
      );

      await tx.insert(payments).values({
        orderId: newOrder.id,
        reference: paymentReference,
        gateway: input.paymentGateway,
        amountKobo: totalKobo,
        currency: 'NGN',
        status: 'pending',
        idempotencyKey: `idem_${newOrder.id}_${paymentReference}`,
        rawMetadata: {
          cartSessionId: input.cartSessionId || '',
        },
      });

      await tx.insert(notifications).values({
        targetRole: 'admin',
        title: `New Order ${orderReference}`,
        message: `${input.customerName} placed an order for ₦${(totalKobo / 100).toLocaleString('en-NG')} (${input.paymentGateway}).`,
        type: 'order',
        linkUrl: '/admin',
      });

      return { newOrder, paymentReference, totalKobo };
    });

    const origin =
      process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
        ? process.env.APP_URL.replace(/\/$/, '')
        : `${req.protocol}://${req.get('host')}`;
    const callbackUrl = `${origin}/checkout/verify?gateway=${input.paymentGateway}&reference=${encodeURIComponent(
      createdResult.paymentReference
    )}&order=${encodeURIComponent(createdResult.newOrder.orderReference)}`;

    let paymentInit;
    if (input.paymentGateway === 'paystack') {
      paymentInit = await initializePaystackPayment({
        email: input.email,
        amountKobo: createdResult.totalKobo,
        currency: 'NGN',
        reference: createdResult.paymentReference,
        callbackUrl,
        metadata: {
          orderReference: createdResult.newOrder.orderReference,
          orderId: createdResult.newOrder.id,
        },
      });
    } else {
      paymentInit = await initializeFlutterwavePayment({
        email: input.email,
        customerName: input.customerName,
        customerPhone: input.phone,
        amountMajor: Number((createdResult.totalKobo / 100).toFixed(2)),
        currency: 'NGN',
        reference: createdResult.paymentReference,
        callbackUrl,
        metadata: {
          orderReference: createdResult.newOrder.orderReference,
          orderId: createdResult.newOrder.id,
        },
      });
    }

    res.status(201).json({
      order: createdResult.newOrder,
      paymentInit,
    });
  } catch (error: unknown) {
    const err = error as { statusCode?: number; message?: string };
    console.error('Create order error:', error);
    res
      .status(err.statusCode || 500)
      .json({ error: err.message || 'Unable to process checkout right now.' });
  }
});

// Shared idempotent order payment finalization inside DB transaction
export async function finalizeVerifiedPayment(params: {
  paymentReference: string;
  gateway: 'paystack' | 'flutterwave';
  gatewayTransactionId: string;
  paidAmountKobo: number;
  paidCurrency: string;
  status: 'success' | 'failed' | 'pending' | 'abandoned';
  rawMetadata: Record<string, unknown>;
}) {
  return await db.transaction(async (tx) => {
    const payRows = await tx
      .select()
      .from(payments)
      .where(eq(payments.reference, params.paymentReference))
      .limit(1);

    const payment = payRows[0];
    if (!payment) {
      throw Object.assign(new Error('Payment reference not found.'), { statusCode: 404 });
    }

    const orderRows = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, payment.orderId))
      .limit(1);
    const order = orderRows[0];
    if (!order) {
      throw Object.assign(new Error('Order not found.'), { statusCode: 404 });
    }

    // Idempotency guard: already processed successfully
    if (payment.status === 'success' && order.paymentStatus === 'paid') {
      return { order, payment, alreadyProcessed: true };
    }

    if (params.status !== 'success') {
      const mappedOrderPayStatus =
        params.status === 'failed'
          ? 'failed'
          : params.status === 'abandoned'
          ? 'abandoned'
          : 'pending';

      const [updatedPay] = await tx
        .update(payments)
        .set({
          status: params.status,
          gatewayTransactionId: params.gatewayTransactionId,
          rawMetadata: params.rawMetadata,
          updatedAt: new Date(),
        })
        .where(eq(payments.id, payment.id))
        .returning();

      const [updatedOrder] = await tx
        .update(orders)
        .set({
          paymentStatus: mappedOrderPayStatus,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, order.id))
        .returning();

      return { order: updatedOrder, payment: updatedPay, alreadyProcessed: false };
    }

    // Verify paid amount & currency strictly match expected order total
    if (
      params.paidAmountKobo < order.totalKobo ||
      params.paidCurrency.toUpperCase() !== order.currency.toUpperCase()
    ) {
      throw Object.assign(
        new Error('Verified payment amount or currency does not match order total.'),
        { statusCode: 400 }
      );
    }

    // Deduct stock atomically & record inventory ledger
    const items = await tx
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id));

    for (const item of items) {
      if (!item.variantId || !item.productId) continue;
      const varRows = await tx
        .select()
        .from(productVariants)
        .where(eq(productVariants.id, item.variantId))
        .limit(1);
      const variant = varRows[0];
      if (!variant) continue;

      const prevStock = variant.stockQuantity;
      const newStock = Math.max(0, prevStock - item.quantity);

      await tx
        .update(productVariants)
        .set({ stockQuantity: newStock, updatedAt: new Date() })
        .where(eq(productVariants.id, variant.id));

      await tx
        .update(products)
        .set({ salesCount: sql`${products.salesCount} + ${item.quantity}` })
        .where(eq(products.id, item.productId));

      await tx.insert(inventoryTransactions).values({
        productId: item.productId,
        variantId: variant.id,
        delta: -item.quantity,
        previousStock: prevStock,
        newStock,
        reason: 'order_deduction',
        referenceType: 'order',
        referenceId: order.orderReference,
      });

      if (newStock <= variant.lowStockThreshold) {
        await tx.insert(notifications).values({
          targetRole: 'admin',
          title: `Low Stock Alert: ${item.skuSnapshot}`,
          message: `${item.productNameSnapshot} (${item.sizeSnapshot}) has ${newStock} unit(s) remaining.`,
          type: 'low_stock',
          linkUrl: '/admin',
        });
      }
    }

    // Increment coupon usage if applied
    if (order.couponCode) {
      await tx
        .update(coupons)
        .set({ usedCount: sql`${coupons.usedCount} + 1` })
        .where(eq(coupons.code, order.couponCode));
    }

    // Clear cart if linked
    const meta = (payment.rawMetadata || {}) as Record<string, string>;
    if (meta.cartSessionId) {
      const cartRows = await tx
        .select()
        .from(carts)
        .where(eq(carts.sessionId, meta.cartSessionId))
        .limit(1);
      if (cartRows[0]) {
        await tx.delete(cartItems).where(eq(cartItems.cartId, cartRows[0].id));
        await tx
          .update(carts)
          .set({ couponCode: null, updatedAt: new Date() })
          .where(eq(carts.id, cartRows[0].id));
      }
    }

    const [updatedPay] = await tx
      .update(payments)
      .set({
        status: 'success',
        gatewayTransactionId: params.gatewayTransactionId,
        rawMetadata: params.rawMetadata,
        verifiedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(payments.id, payment.id))
      .returning();

    const [updatedOrder] = await tx
      .update(orders)
      .set({
        paymentStatus: 'paid',
        status: order.status === 'Order Received' ? 'Payment Confirmed' : order.status,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id))
      .returning();

    return { order: updatedOrder, payment: updatedPay, alreadyProcessed: false };
  });
}

// GET /api/payments/verify
router.get('/payments/verify', checkoutLimiter, async (req, res) => {
  try {
    const gateway = (req.query.gateway as string) || 'paystack';
    const reference = (req.query.reference as string) || (req.query.tx_ref as string);
    const transactionId = req.query.transaction_id as string | undefined;

    if (!reference) {
      return res.status(400).json({ error: 'Payment reference is required.' });
    }

    if (gateway === 'flutterwave') {
      if (!transactionId) {
        return res.status(400).json({ error: 'Flutterwave transaction_id is required.' });
      }
      const verified = await verifyFlutterwaveTransaction(transactionId);
      const result = await finalizeVerifiedPayment({
        paymentReference: reference,
        gateway: 'flutterwave',
        gatewayTransactionId: verified.gatewayTransactionId,
        paidAmountKobo: verified.amountKobo,
        paidCurrency: verified.currency,
        status: verified.status,
        rawMetadata: verified.rawMetadata,
      });
      return res.json(result);
    }

    const verified = await verifyPaystackPayment(reference);
    const result = await finalizeVerifiedPayment({
      paymentReference: reference,
      gateway: 'paystack',
      gatewayTransactionId: verified.gatewayTransactionId,
      paidAmountKobo: verified.amountKobo,
      paidCurrency: verified.currency,
      status: verified.status,
      rawMetadata: verified.rawMetadata,
    });
    res.json(result);
  } catch (error: unknown) {
    const err = error as { statusCode?: number; message?: string };
    console.error('Payment verify error:', error);
    res.status(err.statusCode || 500).json({
      error: err.message || 'Unable to verify payment transaction.',
    });
  }
});

// POST /api/webhooks/paystack
router.post('/webhooks/paystack', async (req, res) => {
  try {
    const rawBody = (req as unknown as { rawBody?: Buffer }).rawBody;
    const sig = req.headers['x-paystack-signature'] as string | undefined;

    if (!rawBody || !verifyPaystackWebhookSignature(rawBody, sig)) {
      return res.status(401).json({ error: 'Invalid Paystack webhook signature.' });
    }

    const event = req.body as {
      event?: string;
      data?: {
        id?: number | string;
        reference?: string;
        amount?: number;
        currency?: string;
        status?: string;
      };
    };

    if (event.data?.reference) {
      const status =
        event.event === 'charge.success' || event.data.status === 'success'
          ? 'success'
          : event.data.status === 'failed'
          ? 'failed'
          : 'pending';

      await finalizeVerifiedPayment({
        paymentReference: event.data.reference,
        gateway: 'paystack',
        gatewayTransactionId: String(event.data.id || event.data.reference),
        paidAmountKobo: Number(event.data.amount || 0),
        paidCurrency: (event.data.currency || 'NGN').toUpperCase(),
        status,
        rawMetadata: event.data as Record<string, unknown>,
      });
    }

    res.status(200).json({ received: true });
  } catch (error) {
    console.error('Paystack webhook error:', error);
    res.status(500).json({ error: 'Webhook processing error.' });
  }
});

// POST /api/webhooks/flutterwave
router.post('/webhooks/flutterwave', async (req, res) => {
  try {
    const sig = req.headers['verif-hash'] as string | undefined;
    if (!verifyFlutterwaveWebhookHash(sig)) {
      return res.status(401).json({ error: 'Invalid Flutterwave webhook signature.' });
    }

    const payload = req.body as {
      event?: string;
      data?: {
        id?: number | string;
        tx_ref?: string;
        amount?: number;
        currency?: string;
        status?: string;
      };
    };

    if (payload.data?.tx_ref && payload.data?.id) {
      // Re-verify directly with Flutterwave API for defense in depth
      const verified = await verifyFlutterwaveTransaction(String(payload.data.id));
      await finalizeVerifiedPayment({
        paymentReference: payload.data.tx_ref,
        gateway: 'flutterwave',
        gatewayTransactionId: verified.gatewayTransactionId,
        paidAmountKobo: verified.amountKobo,
        paidCurrency: verified.currency,
        status: verified.status,
        rawMetadata: verified.rawMetadata,
      });
    }

    res.status(200).json({ received: true });
  } catch (error) {
    console.error('Flutterwave webhook error:', error);
    res.status(500).json({ error: 'Webhook processing error.' });
  }
});

// GET /api/orders/track/:reference
router.get('/orders/track/:reference', checkoutLimiter, optionalAuth, async (req: AuthRequest, res) => {
  try {
    const ref = req.params.reference.trim().toUpperCase();
    const orderRows = await db
      .select()
      .from(orders)
      .where(eq(orders.orderReference, ref))
      .limit(1);

    const order = orderRows[0];
    if (!order) {
      return res.status(404).json({ error: 'No order found matching that reference code.' });
    }

    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id));

    const payRows = await db
      .select({
        reference: payments.reference,
        gateway: payments.gateway,
        status: payments.status,
        verifiedAt: payments.verifiedAt,
      })
      .from(payments)
      .where(eq(payments.orderId, order.id));

    const isOwnerOrAdmin =
      (req.dbUser && req.dbUser.id === order.userId) ||
      req.dbUser?.roleName === 'admin' ||
      req.dbUser?.roleName === 'super_admin';

    // Privacy protection: mask street address & phone for unauthenticated lookup
    res.json({
      orderReference: order.orderReference,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentGateway: order.paymentGateway,
      currency: order.currency,
      subtotalKobo: order.subtotalKobo,
      discountKobo: order.discountKobo,
      shippingFeeKobo: order.shippingFeeKobo,
      totalKobo: order.totalKobo,
      shippingCity: order.shippingCity,
      shippingState: order.shippingState,
      shippingCountry: order.shippingCountry,
      customerName: isOwnerOrAdmin
        ? order.customerName
        : `${order.customerName.slice(0, 2)}***`,
      shippingAddress: isOwnerOrAdmin ? order.shippingAddress : 'Protected for customer privacy',
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      items,
      payment: payRows[0] || null,
    });
  } catch (error) {
    console.error('Track order error:', error);
    res.status(500).json({ error: 'Unable to retrieve order tracking information.' });
  }
});

export default router;
