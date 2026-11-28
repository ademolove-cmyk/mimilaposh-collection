import crypto from 'crypto';

export interface PaymentInitResult {
  configured: boolean;
  gateway: 'paystack' | 'flutterwave';
  authorizationUrl?: string;
  reference: string;
  message?: string;
}

export interface PaymentVerifyResult {
  verified: boolean;
  status: 'success' | 'failed' | 'pending' | 'abandoned';
  gatewayTransactionId: string;
  amountKobo: number;
  currency: string;
  rawMetadata: Record<string, unknown>;
}

export function isGatewayConfigured(gateway: 'paystack' | 'flutterwave'): boolean {
  if (gateway === 'paystack') {
    return Boolean(process.env.PAYSTACK_SECRET_KEY && process.env.PAYSTACK_SECRET_KEY.trim().length > 0);
  }
  return Boolean(process.env.FLUTTERWAVE_SECRET_KEY && process.env.FLUTTERWAVE_SECRET_KEY.trim().length > 0);
}

export async function initializePaystackPayment(params: {
  email: string;
  amountKobo: number;
  currency: string;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, unknown>;
}): Promise<PaymentInitResult> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secretKey) {
    return {
      configured: false,
      gateway: 'paystack',
      reference: params.reference,
      message:
        'Paystack secret key (PAYSTACK_SECRET_KEY) is not configured on the server. Add your sandbox or live secret key in environment secrets to enable live Paystack checkout.',
    };
  }

  const response = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: params.email,
      amount: params.amountKobo,
      currency: params.currency,
      reference: params.reference,
      callback_url: params.callbackUrl,
      metadata: params.metadata,
    }),
  });

  const payload = (await response.json()) as {
    status: boolean;
    message?: string;
    data?: { authorization_url?: string; reference?: string };
  };

  if (!response.ok || !payload.status || !payload.data?.authorization_url) {
    throw new Error(payload.message || 'Paystack initialization failed.');
  }

  return {
    configured: true,
    gateway: 'paystack',
    authorizationUrl: payload.data.authorization_url,
    reference: payload.data.reference || params.reference,
  };
}

export async function verifyPaystackPayment(reference: string): Promise<PaymentVerifyResult> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new Error('PAYSTACK_SECRET_KEY is not configured on the server.');
  }

  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: {
        Authorization: `Bearer ${secretKey}`,
      },
    }
  );

  const payload = (await response.json()) as {
    status: boolean;
    message?: string;
    data?: {
      id?: number | string;
      status?: string;
      amount?: number;
      currency?: string;
    };
  };

  if (!response.ok || !payload.status || !payload.data) {
    throw new Error(payload.message || 'Paystack transaction verification failed.');
  }

  const rawStatus = (payload.data.status || '').toLowerCase();
  let mappedStatus: PaymentVerifyResult['status'] = 'pending';
  if (rawStatus === 'success') mappedStatus = 'success';
  else if (rawStatus === 'failed') mappedStatus = 'failed';
  else if (rawStatus === 'abandoned') mappedStatus = 'abandoned';

  return {
    verified: mappedStatus === 'success',
    status: mappedStatus,
    gatewayTransactionId: String(payload.data.id || reference),
    amountKobo: Number(payload.data.amount || 0),
    currency: (payload.data.currency || 'NGN').toUpperCase(),
    rawMetadata: payload.data as Record<string, unknown>,
  };
}

export function verifyPaystackWebhookSignature(
  rawBody: Buffer,
  signatureHeader: string | undefined
): boolean {
  const secretKey = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secretKey || !signatureHeader) return false;

  const expected = crypto
    .createHmac('sha512', secretKey)
    .update(rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(signatureHeader.trim(), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export async function initializeFlutterwavePayment(params: {
  email: string;
  customerName: string;
  customerPhone: string;
  amountMajor: number;
  currency: string;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, unknown>;
}): Promise<PaymentInitResult> {
  const secretKey = process.env.FLUTTERWAVE_SECRET_KEY?.trim();
  if (!secretKey) {
    return {
      configured: false,
      gateway: 'flutterwave',
      reference: params.reference,
      message:
        'Flutterwave secret key (FLUTTERWAVE_SECRET_KEY) is not configured on the server. Add your sandbox or live secret key in environment secrets to enable live Flutterwave checkout.',
    };
  }

  const response = await fetch('https://api.flutterwave.com/v3/payments', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      tx_ref: params.reference,
      amount: params.amountMajor,
      currency: params.currency,
      redirect_url: params.callbackUrl,
      customer: {
        email: params.email,
        phonenumber: params.customerPhone,
        name: params.customerName,
      },
      customizations: {
        title: 'Mimlaposh Collection',
        description: `Order ${params.reference}`,
      },
      meta: params.metadata,
    }),
  });

  const payload = (await response.json()) as {
    status?: string;
    message?: string;
    data?: { link?: string };
  };

  if (!response.ok || payload.status !== 'success' || !payload.data?.link) {
    throw new Error(payload.message || 'Flutterwave initialization failed.');
  }

  return {
    configured: true,
    gateway: 'flutterwave',
    authorizationUrl: payload.data.link,
    reference: params.reference,
  };
}

export async function verifyFlutterwaveTransaction(
  transactionId: string
): Promise<PaymentVerifyResult> {
  const secretKey = process.env.FLUTTERWAVE_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new Error('FLUTTERWAVE_SECRET_KEY is not configured on the server.');
  }

  const response = await fetch(
    `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(transactionId)}/verify`,
    {
      headers: {
        Authorization: `Bearer ${secretKey}`,
      },
    }
  );

  const payload = (await response.json()) as {
    status?: string;
    message?: string;
    data?: {
      id?: number | string;
      status?: string;
      amount?: number;
      currency?: string;
    };
  };

  if (!response.ok || payload.status !== 'success' || !payload.data) {
    throw new Error(payload.message || 'Flutterwave transaction verification failed.');
  }

  const rawStatus = (payload.data.status || '').toLowerCase();
  let mappedStatus: PaymentVerifyResult['status'] = 'pending';
  if (rawStatus === 'successful') mappedStatus = 'success';
  else if (rawStatus === 'failed') mappedStatus = 'failed';
  else if (rawStatus === 'cancelled') mappedStatus = 'abandoned';

  return {
    verified: mappedStatus === 'success',
    status: mappedStatus,
    gatewayTransactionId: String(payload.data.id || transactionId),
    amountKobo: Math.round(Number(payload.data.amount || 0) * 100),
    currency: (payload.data.currency || 'NGN').toUpperCase(),
    rawMetadata: payload.data as Record<string, unknown>,
  };
}

export function verifyFlutterwaveWebhookHash(headerHash: string | undefined): boolean {
  const expectedHash = process.env.FLUTTERWAVE_WEBHOOK_HASH?.trim();
  if (!expectedHash || !headerHash) return false;

  const expectedBuf = Buffer.from(expectedHash, 'utf8');
  const receivedBuf = Buffer.from(headerHash.trim(), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}
