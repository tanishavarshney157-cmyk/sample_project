export type CurrencyCode = 'INR' | 'USD' | 'GBP' | 'EUR' | 'AED';

export interface CurrencyRate {
  code: CurrencyCode;
  symbol: string;
  name: string;
  rateFromInr: number;
  decimalPlaces: number;
  isSettlementSupported: boolean;
  disclaimer: string;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  displayOrder: number;
}

export interface Collection {
  _id: string;
  name: string;
  slug: string;
  subtitle: string;
  story: string;
  heroImage: string;
  accentTag?: string;
  isFeatured: boolean;
}

export interface ProductVariant {
  _id: string;
  productId: string;
  sku: string;
  metalColor: 'Yellow Gold' | 'Rose Gold' | 'White Gold' | 'Platinum';
  purity: '14K' | '18K' | '22K' | '24K' | 'Platinum';
  size?: string;
  weightGrams?: number;
  stockQuantity: number;
  lowStockThreshold: number;
  isDefault: boolean;
  isActive: boolean;
}

export interface PriceBreakdown {
  metalRateMinor: number;
  netWeightGrams: number;
  metalValueMinor: number;
  diamondValueMinor: number;
  makingChargeMinor: number;
  otherChargesMinor: number;
  subtotalMinor: number;
  discountMinor: number;
  taxMinor: number;
  finalUnitPriceMinor: number;
  originalUnitPriceMinor: number;
}

export interface Product {
  _id: string;
  sku: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  categoryId: Category | string;
  collectionIds: Collection[] | string[];
  gender: 'women' | 'men' | 'unisex';
  pricingMode: 'fixed' | 'calculated';
  basePriceMinor: number;
  originalPriceMinor?: number;
  discountPercent: number;
  metalType: string;
  metalPurity: string;
  metalColors: string[];
  netWeightGrams: number;
  grossWeightGrams: number;
  diamondWeightCarats?: number;
  diamondClarity?: string;
  diamondColor?: string;
  diamondCut?: string;
  certification: {
    isVerified: boolean;
    authority?: string;
    hallmarkType?: string;
    note: string;
  };
  careInstructions: string;
  images: { url: string; alt: string; isPrimary?: boolean }[];
  videoUrl?: string;
  model3d?: {
    enabled: boolean;
    modelUrl?: string;
    presetType?: 'solitaire-ring' | 'pendant' | 'bangle' | 'necklace' | 'earring' | 'chain' | 'bracelet';
    isSampleAsset: boolean;
  };
  occasion: string[];
  tags: string[];
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestseller: boolean;
  isDemoSample: boolean;
  status: 'draft' | 'published' | 'archived';
  ratingAvg: number;
  ratingCount: number;
  salesCount: number;
  variants?: ProductVariant[];
  defaultVariant?: ProductVariant | null;
  totalStock?: number;
  computedPriceMinor?: number;
  computedOriginalPriceMinor?: number;
  priceBreakdown?: PriceBreakdown;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  phoneVerified: boolean;
  emailVerified: boolean;
  authProviders: string[];
  roleName: string;
  preferredCurrency: CurrencyCode;
  preferredCountry: string;
}

export interface CartItemHydrated {
  productId: string;
  variantId: string;
  name: string;
  slug: string;
  sku: string;
  image: string;
  metalColor: string;
  purity: string;
  size?: string;
  quantity: number;
  stockQuantity: number;
  savedForLater: boolean;
  unitPriceMinor: number;
  originalUnitPriceMinor: number;
  lineTotalMinor: number;
  unitPriceBreakdown: PriceBreakdown;
}

export interface CartResponse {
  id?: string;
  items: CartItemHydrated[];
  savedForLater: CartItemHydrated[];
  couponCode?: string;
  couponMessage?: string;
  summary: {
    itemCount: number;
    subtotalPreTaxMinor: number;
    taxMinor: number;
    couponDiscountMinor: number;
    estimatedTotalMinor: number;
  };
  recommendations: Product[];
}

export interface OrderRecord {
  _id: string;
  orderNumber: string;
  invoiceNumber: string;
  customerInfo: { name: string; email: string; phone: string };
  shippingAddress: {
    recipientName: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    countryCode: string;
    countryName: string;
  };
  items: {
    productId: string;
    variantId: string;
    sku: string;
    name: string;
    slug: string;
    image: string;
    metalColor: string;
    purity: string;
    size?: string;
    quantity: number;
    unitPriceBreakdown: PriceBreakdown;
    totalLineMinor: number;
  }[];
  pricingSummary: {
    subtotalMinor: number;
    couponDiscountMinor: number;
    shippingMinor: number;
    codFeeMinor: number;
    taxMinor: number;
    grandTotalMinor: number;
  };
  couponCode?: string;
  paymentMethod: 'COD';
  paymentStatus: 'pending' | 'collected' | 'failed' | 'reconciled';
  orderStatus: string;
  verificationRequired: boolean;
  shipment: {
    zoneName?: string;
    courierName?: string;
    trackingNumber?: string;
    trackingUrl?: string;
    estimatedDeliveryText?: string;
    shippedAt?: string;
    deliveredAt?: string;
    exceptionNote?: string;
  };
  placedAt: string;
}
