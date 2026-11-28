import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  categories,
  coupons,
  productImages,
  products,
  productVariants,
  reviews,
  websiteSettings,
} from './schema.ts';
import { ensureBaseRoles } from './users.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureDatabaseSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed() {
  await ensureBaseRoles();

  // Seed default Website Settings (CMS)
  const defaultSettings: Array<{ key: string; value: Record<string, unknown> }> = [
    {
      key: 'store_announcement',
      value: {
        enabled: true,
        text: 'Complimentary Lagos & Abuja express delivery on orders above ₦150,000 · Worldwide DHL shipping available',
      },
    },
    {
      key: 'hero_banner',
      value: {
        headline: 'Style That Speaks. Elegance That Lasts.',
        subheadline:
          'Curated footwear, architectural leather handbags, and refined tailoring crafted for modern elegance across Nigeria and beyond.',
        ctaLabel: 'Shop Collection',
        imageUrl: '/src/assets/images/hero_mimlaposh_campaign_1795868292065.jpg',
      },
    },
    {
      key: 'promo_banner',
      value: {
        title: 'Seasonal Atelier Privilege',
        subtitle: 'Enjoy 10% off your first wardrobe curation with code MIMLA10 at checkout.',
        couponCode: 'MIMLA10',
        active: true,
      },
    },
    {
      key: 'about_content',
      value: {
        intro:
          'Founded with a singular vision to bridge timeless craftsmanship and accessible luxury, Mimlaposh Collection curates refined footwear, leather goods, and contemporary apparel for discerning women and men across Nigeria, West Africa, and the global diaspora.',
        vision:
          'To become Africa’s most trusted affordable luxury fashion house, celebrated globally for enduring quality, sculptural silhouettes, and effortless confidence.',
        mission:
          'To deliver meticulously sourced clothing, shoes, handbags, and accessories at transparent prices, backed by seamless checkout and attentive concierge care.',
        values: [
          'Uncompromising Craftsmanship',
          'Accessible Luxury & Honest Pricing',
          'Confidence Through Timeless Style',
          'Customer-First Concierge Service',
        ],
      },
    },
    {
      key: 'contact_info',
      value: {
        email: 'concierge@mimlaposhcollection.com',
        phone: '+234 (0) 800 000 0000',
        whatsappNumber: '2348000000000',
        address: 'Victoria Island Atelier, Lagos, Nigeria (Appointment & Dispatch Hub)',
        instagramUrl: 'https://instagram.com/mimlaposhcollection',
        twitterUrl: 'https://x.com/mimlaposh',
        tiktokUrl: 'https://tiktok.com/@mimlaposhcollection',
      },
    },
    {
      key: 'shipping_config',
      value: {
        lagosFeeKobo: 350000, // ₦3,500
        nigeriaOtherFeeKobo: 650000, // ₦6,500
        westAfricaFeeKobo: 2500000, // ₦25,000
        internationalFeeKobo: 4500000, // ₦45,000
        freeShippingThresholdKobo: 15000000, // ₦150,000
      },
    },
    {
      key: 'currency_rates',
      value: {
        NGN: 1,
        USD: 0.00063,
        GBP: 0.0005,
      },
    },
  ];

  for (const setting of defaultSettings) {
    await db
      .insert(websiteSettings)
      .values({ key: setting.key, value: setting.value })
      .onConflictDoNothing({ target: websiteSettings.key });
  }

  // Seed categories if empty
  const existingCatCount = await db.select({ value: count() }).from(categories);
  if ((existingCatCount[0]?.value ?? 0) === 0) {
    const categorySeed = [
      { name: "Women's Shoes", slug: 'womens-shoes', displayOrder: 1, description: 'Sculptural heels, pointed pumps, and evening silhouettes.' },
      { name: "Men's Shoes", slug: 'mens-shoes', displayOrder: 2, description: 'Hand-lasted Italian leather loafers, oxfords, and dress shoes.' },
      { name: 'Sneakers', slug: 'sneakers', displayOrder: 3, description: 'Minimalist court trainers and luxury everyday sneakers.' },
      { name: 'Sandals & Slippers', slug: 'sandals-slippers', displayOrder: 4, description: 'Artisanal leather slides, mules, and resort sandals.' },
      { name: 'Handbags', slug: 'handbags', displayOrder: 5, description: 'Structured calfskin top-handle bags and evening clutches.' },
      { name: 'Backpacks', slug: 'backpacks', displayOrder: 6, description: 'Refined full-grain travel and commuter backpacks.' },
      { name: "Women's Clothing", slug: 'womens-clothing', displayOrder: 7, description: 'Tailored blazers, silk blouses, and modern separates.' },
      { name: "Men's Clothing", slug: 'mens-clothing', displayOrder: 8, description: 'Structured suiting, fine linen shirts, and evening wear.' },
      { name: 'Dresses', slug: 'dresses', displayOrder: 9, description: 'Bias-cut silk midis, occasion gowns, and tailored day dresses.' },
      { name: 'Fashion Accessories', slug: 'fashion-accessories', displayOrder: 10, description: 'Silk scarves, eyewear, and curated finishing touches.' },
      { name: 'Belts', slug: 'belts', displayOrder: 11, description: 'Hand-stitched leather belts with brushed champagne-gold hardware.' },
      { name: 'Wallets', slug: 'wallets', displayOrder: 12, description: 'Slim pebbled leather cardholders and bifold wallets.' },
    ];
    for (const cat of categorySeed) {
      await db.insert(categories).values(cat).onConflictDoNothing({ target: categories.slug });
    }
  }

  // Seed sample demo coupon
  await db
    .insert(coupons)
    .values({
      code: 'MIMLA10',
      description: '10% Welcome Privilege (Demo Promotion)',
      discountType: 'percentage',
      discountValue: 10,
      minOrderAmountKobo: 5000000, // ₦50,000
      maxUses: 500,
      isActive: true,
    })
    .onConflictDoNothing({ target: coupons.code });

  // Seed demonstration catalog if no products exist yet
  const existingProductCount = await db.select({ value: count() }).from(products);
  if ((existingProductCount[0]?.value ?? 0) > 0) {
    return;
  }

  const allCats = await db.select().from(categories);
  const catBySlug = new Map<string, number>();
  for (const c of allCats) {
    catBySlug.set(c.slug, c.id);
  }

  const demoCatalog: Array<{
    name: string;
    slug: string;
    sku: string;
    brand: string;
    shortDescription: string;
    description: string;
    categorySlug: string;
    priceKobo: number;
    compareAtPriceKobo: number | null;
    isFeatured: boolean;
    isBestSeller: boolean;
    isNewArrival: boolean;
    salesCount: number;
    image: string;
    specifications: Record<string, string>;
    variants: Array<{
      sku: string;
      size: string;
      color: string;
      colorHex: string;
      stockQuantity: number;
    }>;
  }> = [
    {
      name: 'Aurelia Structured Top-Handle Bag',
      slug: 'aurelia-structured-top-handle-bag',
      sku: 'MLP-BAG-001',
      brand: 'Mimlaposh Atelier',
      shortDescription: 'Two-tone obsidian and champagne calfskin leather bag with brushed brass clasp.',
      description:
        'Demonstration Sample Product. Crafted with structured calfskin-textured leather, contrast champagne-gold front panel, detachable crossbody strap, and suede-lined interior compartments designed for day-to-evening elegance.',
      categorySlug: 'handbags',
      priceKobo: 14500000, // ₦145,000
      compareAtPriceKobo: 17500000,
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: true,
      salesCount: 64,
      image: '/src/assets/images/product_champagne_handbag_1795868291397.jpg',
      specifications: {
        Material: 'Full-Grain Calfskin Finish',
        Hardware: 'Brushed Champagne Gold Brass',
        Dimensions: '26cm × 19cm × 11cm',
        Strap: 'Adjustable Detachable Crossbody Strap',
      },
      variants: [
        { sku: 'MLP-BAG-001-BLK', size: 'Medium', color: 'Obsidian & Champagne', colorHex: '#1A1A1A', stockQuantity: 14 },
        { sku: 'MLP-BAG-001-IVR', size: 'Medium', color: 'Warm Ivory', colorHex: '#E8DFD1', stockQuantity: 8 },
      ],
    },
    {
      name: 'Celeste Satin Strap Stiletto Heels',
      slug: 'celeste-satin-strap-stiletto-heels',
      sku: 'MLP-WSH-002',
      brand: 'Mimlaposh Footwear',
      shortDescription: 'Pointed-toe noir satin stilettos finished with twin champagne metallic ankle straps.',
      description:
        'Demonstration Sample Product. Sculptural pointed-toe evening pumps featuring cushioned lambskin insoles, balanced 95mm stiletto heel, and delicate gold-tone buckle ankle straps.',
      categorySlug: 'womens-shoes',
      priceKobo: 8800000, // ₦88,000
      compareAtPriceKobo: 10500000,
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: true,
      salesCount: 82,
      image: '/src/assets/images/product_womens_heels_1795868292256.jpg',
      specifications: {
        Upper: 'Italian Silk Satin',
        HeelHeight: '95mm Sculpted Stiletto',
        Lining: 'Cushioned Kidskin Leather',
        Origin: 'Artisanal Studio Edition',
      },
      variants: [
        { sku: 'MLP-WSH-002-37', size: 'EU 37', color: 'Noir & Champagne', colorHex: '#111111', stockQuantity: 6 },
        { sku: 'MLP-WSH-002-38', size: 'EU 38', color: 'Noir & Champagne', colorHex: '#111111', stockQuantity: 11 },
        { sku: 'MLP-WSH-002-39', size: 'EU 39', color: 'Noir & Champagne', colorHex: '#111111', stockQuantity: 9 },
        { sku: 'MLP-WSH-002-40', size: 'EU 40', color: 'Noir & Champagne', colorHex: '#111111', stockQuantity: 4 },
        { sku: 'MLP-WSH-002-41', size: 'EU 41', color: 'Noir & Champagne', colorHex: '#111111', stockQuantity: 3 },
      ],
    },
    {
      name: 'Sovereign Horsebit Calfskin Loafers',
      slug: 'sovereign-horsebit-calfskin-loafers',
      sku: 'MLP-MSH-003',
      brand: 'Mimlaposh Sartorial',
      shortDescription: 'Hand-burnished black calfskin loafers accented with signature champagne horsebit hardware.',
      description:
        'Demonstration Sample Product. Built on a sleek almond toe last with Blake-stitched leather soles, breathable calfskin lining, and signature champagne-gold snaffle hardware.',
      categorySlug: 'mens-shoes',
      priceKobo: 11800000, // ₦118,000
      compareAtPriceKobo: null,
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: false,
      salesCount: 71,
      image: '/src/assets/images/product_mens_loafers_1795868292372.jpg',
      specifications: {
        Upper: 'Box Calfskin Leather',
        Construction: 'Blake-Stitched Sole',
        Hardware: 'Champagne Brass Horsebit',
        Care: 'Includes Dust Bag & Shoe Horn',
      },
      variants: [
        { sku: 'MLP-MSH-003-41', size: 'EU 41', color: 'Glossy Noir', colorHex: '#111111', stockQuantity: 5 },
        { sku: 'MLP-MSH-003-42', size: 'EU 42', color: 'Glossy Noir', colorHex: '#111111', stockQuantity: 10 },
        { sku: 'MLP-MSH-003-43', size: 'EU 43', color: 'Glossy Noir', colorHex: '#111111', stockQuantity: 12 },
        { sku: 'MLP-MSH-003-44', size: 'EU 44', color: 'Glossy Noir', colorHex: '#111111', stockQuantity: 7 },
        { sku: 'MLP-MSH-003-45', size: 'EU 45', color: 'Glossy Noir', colorHex: '#111111', stockQuantity: 2 },
      ],
    },
    {
      name: 'Solenne Bias-Cut Silk Midi Dress',
      slug: 'solenne-bias-cut-silk-midi-dress',
      sku: 'MLP-DRS-004',
      brand: 'Mimlaposh Collection',
      shortDescription: 'Fluid champagne-ivory mulberry silk cowl-neck midi dress with architectural drape.',
      description:
        'Demonstration Sample Product. Cut on the true bias for a liquid drape that skims the silhouette gracefully. Finished with delicate rouleau straps and French seams.',
      categorySlug: 'dresses',
      priceKobo: 13200000, // ₦132,000
      compareAtPriceKobo: 15500000,
      isFeatured: true,
      isBestSeller: false,
      isNewArrival: true,
      salesCount: 49,
      image: '/src/assets/images/product_silk_dress_1795868293305.jpg',
      specifications: {
        Fabric: '100% 22-Momme Mulberry Silk',
        Cut: 'True Bias Midi Length',
        Neckline: 'Soft Draped Cowl',
        Care: 'Specialist Dry Clean Only',
      },
      variants: [
        { sku: 'MLP-DRS-004-S', size: 'UK 8 / S', color: 'Champagne Ivory', colorHex: '#DFC9A6', stockQuantity: 7 },
        { sku: 'MLP-DRS-004-M', size: 'UK 10 / M', color: 'Champagne Ivory', colorHex: '#DFC9A6', stockQuantity: 9 },
        { sku: 'MLP-DRS-004-L', size: 'UK 12 / L', color: 'Champagne Ivory', colorHex: '#DFC9A6', stockQuantity: 6 },
        { sku: 'MLP-DRS-004-XL', size: 'UK 14 / XL', color: 'Champagne Ivory', colorHex: '#DFC9A6', stockQuantity: 4 },
      ],
    },
    {
      name: 'Vanguard Linen-Wool Tailored Blazer Set',
      slug: 'vanguard-linen-wool-tailored-blazer-set',
      sku: 'MLP-MCL-005',
      brand: 'Mimlaposh Sartorial',
      shortDescription: 'Structured charcoal-black breathable linen-wool blazer paired with crisp ivory shirt.',
      description:
        'Demonstration Sample Product. Tailored specifically for warm-weather sophistication using lightweight Italian wool-linen hopsack, half-canvas chest construction, and horn buttons.',
      categorySlug: 'mens-clothing',
      priceKobo: 16800000, // ₦168,000
      compareAtPriceKobo: null,
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: true,
      salesCount: 38,
      image: '/src/assets/images/product_mens_tailoring_1795868293008.jpg',
      specifications: {
        Fabric: '60% Virgin Wool, 40% Breathable Linen',
        Fit: 'Modern Tailored Cut',
        Lining: 'Half-Lined Cupro',
        Buttons: 'Natural Dark Horn',
      },
      variants: [
        { sku: 'MLP-MCL-005-48', size: 'EU 48 / M', color: 'Charcoal Black', colorHex: '#1E1E1E', stockQuantity: 6 },
        { sku: 'MLP-MCL-005-50', size: 'EU 50 / L', color: 'Charcoal Black', colorHex: '#1E1E1E', stockQuantity: 8 },
        { sku: 'MLP-MCL-005-52', size: 'EU 52 / XL', color: 'Charcoal Black', colorHex: '#1E1E1E', stockQuantity: 5 },
      ],
    },
    {
      name: 'Atelier Pebbled Leather Belt',
      slug: 'atelier-pebbled-leather-belt',
      sku: 'MLP-BLT-006',
      brand: 'Mimlaposh Leather',
      shortDescription: 'Hand-stitched espresso & black reversible calfskin belt with solid brass buckle.',
      description:
        'Demonstration Sample Product. Crafted from supple pebbled leather with contrast saddle stitching and a solid brushed champagne-brass pin buckle.',
      categorySlug: 'belts',
      priceKobo: 4200000, // ₦42,000
      compareAtPriceKobo: 4900000,
      isFeatured: false,
      isBestSeller: true,
      isNewArrival: false,
      salesCount: 95,
      image: 'atelier://belt',
      specifications: {
        Width: '3.2cm Dress Profile',
        Buckle: 'Brushed Solid Brass',
        Material: 'Full-Grain Vegetable-Tanned Leather',
      },
      variants: [
        { sku: 'MLP-BLT-006-90', size: '90 cm (32")', color: 'Espresso & Noir', colorHex: '#3B2820', stockQuantity: 15 },
        { sku: 'MLP-BLT-006-95', size: '95 cm (34")', color: 'Espresso & Noir', colorHex: '#3B2820', stockQuantity: 18 },
        { sku: 'MLP-BLT-006-100', size: '100 cm (36")', color: 'Espresso & Noir', colorHex: '#3B2820', stockQuantity: 12 },
      ],
    },
    {
      name: 'Monolith Minimalist Court Sneakers',
      slug: 'monolith-minimalist-court-sneakers',
      sku: 'MLP-SNK-007',
      brand: 'Mimlaposh Footwear',
      shortDescription: 'Low-top cream and obsidian nappa leather sneakers with tonal cupsole.',
      description:
        'Demonstration Sample Product. Clean architectural lines meet all-day comfort with supple nappa leather uppers, gold foil heel tab detail, and Margom-inspired stitched rubber soles.',
      categorySlug: 'sneakers',
      priceKobo: 9600000, // ₦96,000
      compareAtPriceKobo: null,
      isFeatured: false,
      isBestSeller: false,
      isNewArrival: true,
      salesCount: 44,
      image: 'atelier://sneakers',
      specifications: {
        Upper: 'Supple Nappa Leather',
        Sole: 'Stitched Natural Rubber Cupsole',
        Insole: 'Ergonomic Ortholite Leather',
      },
      variants: [
        { sku: 'MLP-SNK-007-40', size: 'EU 40', color: 'Warm Ivory & Noir', colorHex: '#F3EFE6', stockQuantity: 7 },
        { sku: 'MLP-SNK-007-41', size: 'EU 41', color: 'Warm Ivory & Noir', colorHex: '#F3EFE6', stockQuantity: 9 },
        { sku: 'MLP-SNK-007-42', size: 'EU 42', color: 'Warm Ivory & Noir', colorHex: '#F3EFE6', stockQuantity: 11 },
        { sku: 'MLP-SNK-007-43', size: 'EU 43', color: 'Warm Ivory & Noir', colorHex: '#F3EFE6', stockQuantity: 6 },
      ],
    },
    {
      name: 'Riviera Braided Leather Mules',
      slug: 'riviera-braided-leather-mules',
      sku: 'MLP-SND-008',
      brand: 'Mimlaposh Footwear',
      shortDescription: 'Hand-woven champagne-beige leather resort slides with cushioned footbed.',
      description:
        'Demonstration Sample Product. Effortless slip-on luxury engineered for Lagos heat and destination getaways, featuring hand-braided lambskin straps and stacked leather heels.',
      categorySlug: 'sandals-slippers',
      priceKobo: 6400000, // ₦64,000
      compareAtPriceKobo: 7500000,
      isFeatured: false,
      isBestSeller: true,
      isNewArrival: true,
      salesCount: 57,
      image: 'atelier://sandals',
      specifications: {
        Upper: 'Hand-Woven Lambskin',
        Footbed: 'Padded Natural Calfskin',
        Heel: '15mm Stacked Leather',
      },
      variants: [
        { sku: 'MLP-SND-008-38', size: 'EU 38', color: 'Champagne Sand', colorHex: '#D8C29D', stockQuantity: 10 },
        { sku: 'MLP-SND-008-39', size: 'EU 39', color: 'Champagne Sand', colorHex: '#D8C29D', stockQuantity: 14 },
        { sku: 'MLP-SND-008-40', size: 'EU 40', color: 'Champagne Sand', colorHex: '#D8C29D', stockQuantity: 8 },
      ],
    },
    {
      name: 'Executive Grained Leather Backpack',
      slug: 'executive-grained-leather-backpack',
      sku: 'MLP-BPK-009',
      brand: 'Mimlaposh Atelier',
      shortDescription: 'Streamlined 16-inch laptop commuter backpack in pebbled black leather.',
      description:
        'Demonstration Sample Product. Designed for modern professionals and frequent flyers with padded 16" laptop sleeve, trolley pass-through strap, and concealed passport pocket.',
      categorySlug: 'backpacks',
      priceKobo: 15800000, // ₦158,000
      compareAtPriceKobo: null,
      isFeatured: false,
      isBestSeller: false,
      isNewArrival: false,
      salesCount: 29,
      image: 'atelier://backpack',
      specifications: {
        Capacity: '18L · Fits 16" Laptop',
        Material: 'Water-Resistant Grained Calfskin',
        Zippers: 'Two-Way Brushed Gold Metal',
      },
      variants: [
        { sku: 'MLP-BPK-009-BLK', size: 'Standard', color: 'Obsidian Black', colorHex: '#111111', stockQuantity: 9 },
      ],
    },
    {
      name: 'Marais Double-Breasted Ivory Blazer',
      slug: 'marais-double-breasted-ivory-blazer',
      sku: 'MLP-WCL-010',
      brand: 'Mimlaposh Collection',
      shortDescription: 'Tailored warm-ivory crepe blazer featuring satin peak lapels and gold buttons.',
      description:
        'Demonstration Sample Product. Crisp shoulder architecture meets fluid crepe tailoring for boardroom authority and evening sophistication.',
      categorySlug: 'womens-clothing',
      priceKobo: 12400000, // ₦124,000
      compareAtPriceKobo: 14200000,
      isFeatured: true,
      isBestSeller: false,
      isNewArrival: true,
      salesCount: 33,
      image: 'atelier://womens-blazer',
      specifications: {
        Fabric: 'Structured Italian Triacetate Crepe',
        Closure: 'Six-Button Double-Breasted Gold Hardware',
        Lining: 'Breathable Silk-Touch Satin',
      },
      variants: [
        { sku: 'MLP-WCL-010-S', size: 'UK 8 / S', color: 'Warm Ivory', colorHex: '#F4EFE6', stockQuantity: 6 },
        { sku: 'MLP-WCL-010-M', size: 'UK 10 / M', color: 'Warm Ivory', colorHex: '#F4EFE6', stockQuantity: 8 },
        { sku: 'MLP-WCL-010-L', size: 'UK 12 / L', color: 'Warm Ivory', colorHex: '#F4EFE6', stockQuantity: 5 },
      ],
    },
    {
      name: 'Verona Slim Bifold Cardholder Wallet',
      slug: 'verona-slim-bifold-cardholder-wallet',
      sku: 'MLP-WLT-011',
      brand: 'Mimlaposh Leather',
      shortDescription: 'RFID-shielded crossgrain leather bifold wallet with six card slots and note sleeve.',
      description:
        'Demonstration Sample Product. Ultra-slim pocket silhouette with hand-painted edges and embossed champagne foil Mimlaposh crest.',
      categorySlug: 'wallets',
      priceKobo: 3600000, // ₦36,000
      compareAtPriceKobo: null,
      isFeatured: false,
      isBestSeller: true,
      isNewArrival: false,
      salesCount: 112,
      image: 'atelier://wallet',
      specifications: {
        Slots: '6 Card Slots + Full Currency Compartment',
        Protection: 'Integrated RFID Shielding',
        Dimensions: '11cm × 8.5cm',
      },
      variants: [
        { sku: 'MLP-WLT-011-BLK', size: 'One Size', color: 'Obsidian Noir', colorHex: '#141414', stockQuantity: 22 },
        { sku: 'MLP-WLT-011-TAN', size: 'One Size', color: 'Warm Taupe', colorHex: '#B69D82', stockQuantity: 15 },
      ],
    },
    {
      name: 'Palais Silk Twill Geometric Scarf',
      slug: 'palais-silk-twill-geometric-scarf',
      sku: 'MLP-ACC-012',
      brand: 'Mimlaposh Atelier',
      shortDescription: 'Hand-rolled 90cm pure silk twill square scarf in black, ivory, and champagne gold.',
      description:
        'Demonstration Sample Product. Versatile luxury accessory printed on crisp 16-momme silk twill with hand-rolled edges—ideal as a neck scarf, headscarf, or handbag handle wrap.',
      categorySlug: 'fashion-accessories',
      priceKobo: 3900000, // ₦39,000
      compareAtPriceKobo: 4600000,
      isFeatured: false,
      isBestSeller: false,
      isNewArrival: true,
      salesCount: 41,
      image: 'atelier://accessory',
      specifications: {
        Material: '100% Pure Silk Twill',
        Dimensions: '90cm × 90cm',
        Finish: 'Hand-Rolled Edges',
      },
      variants: [
        { sku: 'MLP-ACC-012-GLD', size: '90cm Square', color: 'Gold & Obsidian', colorHex: '#C5A059', stockQuantity: 16 },
      ],
    },
  ];

  for (const item of demoCatalog) {
    const categoryId = catBySlug.get(item.categorySlug);
    if (!categoryId) continue;

    const insertedProd = await db
      .insert(products)
      .values({
        name: item.name,
        slug: item.slug,
        sku: item.sku,
        brand: item.brand,
        shortDescription: item.shortDescription,
        description: item.description,
        categoryId,
        priceKobo: item.priceKobo,
        compareAtPriceKobo: item.compareAtPriceKobo,
        currency: 'NGN',
        isFeatured: item.isFeatured,
        isBestSeller: item.isBestSeller,
        isNewArrival: item.isNewArrival,
        isActive: true,
        isDemo: true,
        salesCount: item.salesCount,
        specifications: item.specifications,
        metaTitle: `${item.name} | Mimlaposh Collection`,
        metaDescription: item.shortDescription,
      })
      .onConflictDoNothing({ target: products.slug })
      .returning();

    const prod = insertedProd[0];
    if (!prod) continue;

    await db.insert(productImages).values({
      productId: prod.id,
      url: item.image,
      altText: item.name,
      sortOrder: 0,
      isPrimary: true,
    });

    for (const v of item.variants) {
      await db
        .insert(productVariants)
        .values({
          productId: prod.id,
          sku: v.sku,
          size: v.size,
          color: v.color,
          colorHex: v.colorHex,
          priceAdjustmentKobo: 0,
          stockQuantity: v.stockQuantity,
          lowStockThreshold: 5,
          isActive: true,
        })
        .onConflictDoNothing({ target: productVariants.sku });
    }

    // Seed 1 verified sample review for top featured items
    if (item.isFeatured) {
      await db.insert(reviews).values({
        productId: prod.id,
        authorName: item.categorySlug.startsWith('mens') ? 'Tunde Adebayo' : 'Amaka Okafor',
        rating: 5,
        title: 'Impeccable finishing and swift Lagos delivery',
        comment:
          'The craftsmanship exceeded expectations—packaging felt truly boutique and the fit was exact.',
        isVerifiedPurchase: true,
        isApproved: true,
      });
    }
  }
}
