export type CurrencyCode = 'NGN' | 'USD' | 'GBP';

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  displayOrder: number;
  isActive: boolean;
}

export interface ProductImage {
  id: number;
  productId: number;
  url: string;
  altText: string;
  sortOrder: number;
  isPrimary: boolean;
}

export interface ProductVariant {
  id: number;
  productId: number;
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  priceAdjustmentKobo: number;
  stockQuantity: number;
  lowStockThreshold: number;
  isActive: boolean;
}

export interface ProductReview {
  id: number;
  productId: number;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  sku: string;
  brand: string;
  shortDescription: string;
  description: string;
  categoryId: number;
  categoryName?: string;
  categorySlug?: string;
  priceKobo: number;
  compareAtPriceKobo: number | null;
  currency: string;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isActive: boolean;
  isDemo: boolean;
  salesCount: number;
  viewCount: number;
  specifications: Record<string, string>;
  images: ProductImage[];
  variants: ProductVariant[];
  totalStock: number;
  reviews?: ProductReview[];
  averageRating?: number;
  reviewCount?: number;
  related?: Product[];
}

export interface CartItem {
  id: number;
  productId: number;
  productName: string;
  productSlug: string;
  brand: string;
  variantId: number;
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  unitPriceKobo: number;
  quantity: number;
  stockQuantity: number;
  lineTotalKobo: number;
  imageUrl: string;
}

export interface CartPayload {
  sessionId: string;
  items: CartItem[];
  couponCode: string | null;
  discountKobo: number;
  subtotalKobo: number;
  totalCount: number;
}

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  role: 'customer' | 'admin' | 'super_admin';
}

export interface ShippingAddress {
  id: number;
  label: string;
  fullName: string;
  phone: string;
  streetAddress: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  isDefault: boolean;
}

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number | null;
  variantId: number | null;
  productNameSnapshot: string;
  skuSnapshot: string;
  sizeSnapshot: string;
  colorSnapshot: string;
  imageUrlSnapshot: string;
  unitPriceKoboSnapshot: number;
  quantity: number;
  lineTotalKobo: number;
}

export interface OrderRecord {
  id: number;
  orderReference: string;
  customerName: string;
  guestEmail: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  shippingCountry: string;
  deliveryInstructions: string;
  currency: string;
  subtotalKobo: number;
  discountKobo: number;
  shippingFeeKobo: number;
  totalKobo: number;
  couponCode: string | null;
  status: string;
  paymentStatus: string;
  paymentGateway: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface StoreSettings {
  store_announcement?: {
    enabled: boolean;
    text: string;
  };
  hero_banner?: {
    headline: string;
    subheadline: string;
    ctaLabel: string;
    imageUrl: string;
  };
  promo_banner?: {
    title: string;
    subtitle: string;
    couponCode: string;
    active: boolean;
  };
  about_content?: {
    intro: string;
    vision: string;
    mission: string;
    values: string[];
  };
  contact_info?: {
    email: string;
    phone: string;
    whatsappNumber: string;
    address: string;
    instagramUrl: string;
    twitterUrl: string;
    tiktokUrl: string;
  };
  shipping_config?: {
    lagosFeeKobo: number;
    nigeriaOtherFeeKobo: number;
    westAfricaFeeKobo: number;
    internationalFeeKobo: number;
    freeShippingThresholdKobo: number;
  };
  currency_rates?: {
    NGN: number;
    USD: number;
    GBP: number;
  };
}
