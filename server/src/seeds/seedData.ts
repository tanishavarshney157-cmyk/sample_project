import {
  Banner,
  BlogPost,
  Category,
  Collection,
  Coupon,
  CurrencyRate,
  HomepageSection,
  MetalRate,
  Product,
  ProductVariant,
  Setting,
  ShippingRate,
  ShippingZone,
} from '../models/index.js';
import { ensureDefaultRoles } from '../services/authService.js';
import { logger } from '../utils/logger.js';

export async function runDatabaseSeed(): Promise<void> {
  await ensureDefaultRoles();

  const existingProducts = await Product.countDocuments();
  if (existingProducts >= 40) {
    logger.info(`Database already seeded (${existingProducts} products). Skipping seed.`);
    return;
  }

  logger.info('Seeding VASTA luxury jewellery database...');

  // 1. Metal Rates (Sample Demonstration Rates in INR paise per gram)
  const rateDefs = [
    { purity: '24K', ratePerGramMinor: 785000, metalType: 'Gold' },
    { purity: '22K', ratePerGramMinor: 719500, metalType: 'Gold' },
    { purity: '18K', ratePerGramMinor: 589000, metalType: 'Gold' },
    { purity: '14K', ratePerGramMinor: 459000, metalType: 'Gold' },
    { purity: 'Platinum', ratePerGramMinor: 345000, metalType: 'Platinum' },
  ] as const;

  for (const r of rateDefs) {
    await MetalRate.findOneAndUpdate(
      { purity: r.purity, isActive: true },
      {
        $setOnInsert: {
          metalType: r.metalType,
          purity: r.purity,
          ratePerGramMinor: r.ratePerGramMinor,
          currencyCode: 'INR',
          effectiveDate: new Date(),
          sourceNote: 'Sample demonstration rate — update daily via Admin Panel before launch.',
          isDemoRate: true,
          isActive: true,
        },
      },
      { upsert: true }
    );
  }

  // 2. Currencies
  const currencyDefs = [
    {
      code: 'INR',
      symbol: '₹',
      name: 'Indian Rupee',
      rateFromInr: 1,
      decimalPlaces: 0,
      isSettlementSupported: true,
      disclaimer: 'Base settlement currency.',
    },
    {
      code: 'USD',
      symbol: '$',
      name: 'US Dollar',
      rateFromInr: 0.0119,
      decimalPlaces: 2,
      isSettlementSupported: false,
      disclaimer: 'Indicative USD display conversion. Final settlement in INR unless configured.',
    },
    {
      code: 'GBP',
      symbol: '£',
      name: 'British Pound',
      rateFromInr: 0.0094,
      decimalPlaces: 2,
      isSettlementSupported: false,
      disclaimer: 'Indicative GBP display conversion. Final settlement in INR unless configured.',
    },
    {
      code: 'EUR',
      symbol: '€',
      name: 'Euro',
      rateFromInr: 0.011,
      decimalPlaces: 2,
      isSettlementSupported: false,
      disclaimer: 'Indicative EUR display conversion. Final settlement in INR unless configured.',
    },
    {
      code: 'AED',
      symbol: 'AED ',
      name: 'UAE Dirham',
      rateFromInr: 0.0437,
      decimalPlaces: 2,
      isSettlementSupported: false,
      disclaimer: 'Indicative AED display conversion. Confirm regional courier settlement at checkout.',
    },
  ] as const;

  for (const c of currencyDefs) {
    await CurrencyRate.updateOne({ code: c.code }, { $set: c }, { upsert: true });
  }

  // 3. Shipping Zones & Rates (COD strictly controlled per country/zone)
  const zoneInMetro = await ShippingZone.findOneAndUpdate(
    { code: 'IN-ALL' },
    {
      $set: {
        name: 'India — Insured Domestic Delivery',
        code: 'IN-ALL',
        countries: ['IN'],
        countryNames: ['India'],
        postalCodePrefixes: [],
        excludedPostalCodes: ['999'],
        isCodAllowed: true,
        codMinOrderMinor: 500000, // ₹5,000
        codMaxOrderMinor: 50000000, // ₹5,00,000
        codFeeMinor: 0,
        estimatedMinDays: 3,
        estimatedMaxDays: 6,
        isInternational: false,
        courierOptions: ['Blue Dart Insured Vault', 'Sequel Logistics', 'Delhivery Secure'],
        notes: 'Complimentary insured shipping across India on orders above ₹25,000.',
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );

  await ShippingRate.findOneAndUpdate(
    { zoneId: zoneInMetro._id, name: 'India Insured Standard' },
    {
      $set: {
        zoneId: zoneInMetro._id,
        name: 'India Insured Standard',
        minOrderMinor: 0,
        maxOrderMinor: 999999999,
        rateMinor: 49900,
        freeShippingThresholdMinor: 2500000,
        courierPartner: 'Sequel Logistics',
        isActive: true,
      },
    },
    { upsert: true }
  );

  const zoneUae = await ShippingZone.findOneAndUpdate(
    { code: 'AE-DXB' },
    {
      $set: {
        name: 'United Arab Emirates — Dubai & Abu Dhabi',
        code: 'AE-DXB',
        countries: ['AE'],
        countryNames: ['United Arab Emirates'],
        postalCodePrefixes: [],
        excludedPostalCodes: [],
        isCodAllowed: true,
        codMinOrderMinor: 2500000,
        codMaxOrderMinor: 25000000,
        codFeeMinor: 150000,
        estimatedMinDays: 5,
        estimatedMaxDays: 9,
        isInternational: true,
        courierOptions: ['Brinks Global Priority', 'DHL Express Insured'],
        notes: 'Regional UAE COD available up to ₹2,50,000 equivalent with concierge verification.',
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );

  await ShippingRate.findOneAndUpdate(
    { zoneId: zoneUae._id, name: 'UAE Insured Air Vault' },
    {
      $set: {
        zoneId: zoneUae._id,
        name: 'UAE Insured Air Vault',
        minOrderMinor: 0,
        maxOrderMinor: 999999999,
        rateMinor: 350000,
        freeShippingThresholdMinor: 15000000,
        courierPartner: 'DHL Express Insured',
        isActive: true,
      },
    },
    { upsert: true }
  );

  const zoneIntlEnquiry = await ShippingZone.findOneAndUpdate(
    { code: 'INTL-ENQUIRY' },
    {
      $set: {
        name: 'US, UK, Europe & Singapore — Concierge Dispatch',
        code: 'INTL-ENQUIRY',
        countries: ['US', 'GB', 'DE', 'FR', 'SG', 'AU', 'CA'],
        countryNames: ['United States', 'United Kingdom', 'Germany', 'France', 'Singapore', 'Australia', 'Canada'],
        postalCodePrefixes: [],
        excludedPostalCodes: [],
        isCodAllowed: false,
        codMinOrderMinor: 0,
        codMaxOrderMinor: 0,
        codFeeMinor: 0,
        estimatedMinDays: 7,
        estimatedMaxDays: 14,
        isInternational: true,
        courierOptions: ['Malca-Amit International', 'Brinks Global'],
        notes: 'Cash on Delivery is not enabled for US/UK/EU/SG. Submit an International Concierge Enquiry for customs & insured dispatch.',
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );

  await ShippingRate.findOneAndUpdate(
    { zoneId: zoneIntlEnquiry._id, name: 'International Concierge Air' },
    {
      $set: {
        zoneId: zoneIntlEnquiry._id,
        name: 'International Concierge Air',
        minOrderMinor: 0,
        maxOrderMinor: 999999999,
        rateMinor: 650000,
        courierPartner: 'Malca-Amit International',
        isActive: true,
      },
    },
    { upsert: true }
  );

  // 4. Categories
  const categoryDefs = [
    { name: 'Gold Jewellery', slug: 'gold', image: '/images/products/emerald-necklace.png', displayOrder: 1, description: 'Hallmark-ready 22K and 18K gold heirlooms crafted with royal finesse.' },
    { name: 'Diamond Jewellery', slug: 'diamond', image: '/images/products/solitaire-ring.png', displayOrder: 2, description: 'Luminous solitaires and modern fine diamond settings.' },
    { name: 'Rings', slug: 'rings', image: '/images/products/solitaire-ring.png', displayOrder: 3, description: 'Solitaires, engagement bands, cocktail rings, and sovereign signets.' },
    { name: 'Earrings', slug: 'earrings', image: '/images/products/diamond-earrings.png', displayOrder: 4, description: 'Sculptural drops, jhumkas, chandbalis, and everyday studs.' },
    { name: 'Necklaces', slug: 'necklaces', image: '/images/products/bridal-necklace.png', displayOrder: 5, description: 'Statement chokers, layered harams, and minimalist diamond collars.' },
    { name: 'Bracelets', slug: 'bracelets', image: '/images/products/diamond-bracelet.png', displayOrder: 6, description: 'Tennis bracelets, delicate cuffs, and architectural gold links.' },
    { name: 'Bangles', slug: 'bangles', image: '/images/products/gold-bangles.png', displayOrder: 7, description: 'Heritage filigree kadas and stackable 22K gold bangles.' },
    { name: "Men's Jewellery", slug: 'mens', image: '/images/products/mens-gold-chain.png', displayOrder: 8, description: 'Bold chains, royal signet rings, cufflinks, and structured bracelets.' },
    { name: 'Mangalsutra', slug: 'mangalsutra', image: '/images/products/emerald-necklace.png', displayOrder: 9, description: 'Sacred contemporary and traditional gold-and-diamond mangalsutras.' },
    { name: 'Pendants', slug: 'pendants', image: '/images/products/diamond-pendant.png', displayOrder: 10, description: 'Poised solitaire and filigree pendants on fine gold chains.' },
    { name: 'Chains', slug: 'chains', image: '/images/products/mens-gold-chain.png', displayOrder: 11, description: 'Precision-linked 22K and 18K gold chains for men and women.' },
    { name: 'Gold Coins', slug: 'gold-coins', image: '/images/products/gold-bangles.png', displayOrder: 12, description: '24K 999 purity commemorative coins (sample policy showcase).' },
  ];

  const catMap = new Map<string, string>();
  for (const c of categoryDefs) {
    const doc = await Category.findOneAndUpdate({ slug: c.slug }, { $set: c }, { upsert: true, new: true });
    catMap.set(c.slug, String(doc._id));
  }

  // 5. Collections
  const collectionDefs = [
    { name: 'Bridal Vivaha', slug: 'bridal-collection', subtitle: 'Heirlooms for the Sacred Vow', story: 'Inspired by royal Indian palatial architecture and sacred wedding rituals, Bridal Vivaha brings together sculpted 22K gold and hand-set diamonds.', heroImage: '/images/products/bridal-necklace.png', accentTag: 'Bridal Flagship', displayOrder: 1, isFeatured: true },
    { name: 'Wedding Collection', slug: 'wedding-collection', subtitle: 'Ceremonial Radiance', story: 'Complete wedding ensembles crafted for sangeet, muhurat, and reception ceremonies.', heroImage: '/images/products/emerald-necklace.png', accentTag: 'Ceremonial', displayOrder: 2, isFeatured: true },
    { name: 'Everyday Essentials', slug: 'everyday-essentials', subtitle: 'Effortless Lightness', story: 'Featherweight 18K diamond and gold silhouettes designed for daily sophistication.', heroImage: '/images/products/diamond-pendant.png', accentTag: 'Daily Fine', displayOrder: 3, isFeatured: true },
    { name: 'Festive Collection', slug: 'festive-collection', subtitle: 'Golden Celebrations', story: 'Luminous 22K gold bangles, jhumkas, and necklaces conceived for Diwali, Eid, and milestone festivities.', heroImage: '/images/products/gold-bangles.png', accentTag: 'Festive', displayOrder: 4, isFeatured: true },
    { name: 'Anniversary Collection', slug: 'anniversary-collection', subtitle: 'Milestones in Carats', story: 'Eternity bands, tennis bracelets, and solitaire pendants marking enduring devotion.', heroImage: '/images/products/diamond-bracelet.png', accentTag: 'Milestone', displayOrder: 5, isFeatured: false },
    { name: 'Luxury Collection', slug: 'luxury-collection', subtitle: 'Haute Joaillerie', story: 'Limited-edition high jewellery showcasing architectural diamond geometry and royal goldsmithing.', heroImage: '/images/products/solitaire-ring.png', accentTag: 'Atelier', displayOrder: 6, isFeatured: true },
    { name: 'Contemporary Collection', slug: 'contemporary-collection', subtitle: 'Modern Poise', story: 'Clean lines, brushed satin gold, and geometric diamond compositions.', heroImage: '/images/products/diamond-earrings.png', accentTag: 'Modern', displayOrder: 7, isFeatured: false },
    { name: 'Gifts for Him', slug: 'gifts-for-him', subtitle: 'Sovereign Distinction', story: 'Curated heavy chains, signet rings, and diamond cufflinks crafted for the discerning gentleman.', heroImage: '/images/products/mens-gold-chain.png', accentTag: 'For Him', displayOrder: 8, isFeatured: true },
    { name: 'Gifts for Her', slug: 'gifts-for-her', subtitle: 'Timeless Expressions', story: 'Refined diamond pendants, solitaire rings, and delicate bracelets presented in signature emerald cases.', heroImage: '/images/products/diamond-pendant.png', accentTag: 'For Her', displayOrder: 9, isFeatured: false },
  ];

  const colMap = new Map<string, string>();
  for (const col of collectionDefs) {
    const doc = await Collection.findOneAndUpdate({ slug: col.slug }, { $set: col }, { upsert: true, new: true });
    colMap.set(col.slug, String(doc._id));
  }

  // 6. 42 Sample Products across all categories & collections
  type SeedProductSpec = {
    sku: string;
    name: string;
    cat: string;
    cols: string[];
    gender: 'women' | 'men' | 'unisex';
    metalType: 'Gold' | 'Diamond' | 'Platinum' | 'Gold & Diamond';
    purity: '14K' | '18K' | '22K' | '24K' | 'Platinum';
    weight: number;
    diamondCarat?: number;
    clarity?: string;
    dColor?: string;
    cut?: string;
    stoneMinor: number;
    basePriceMinor: number;
    discount?: number;
    pricingMode: 'fixed' | 'calculated';
    img: string;
    preset3d?: 'solitaire-ring' | 'pendant' | 'bangle' | 'necklace' | 'earring' | 'chain' | 'bracelet';
    occasion: string[];
    featured?: boolean;
    newArrival?: boolean;
    bestseller?: boolean;
    sizes?: string[];
  };

  const productSpecs: SeedProductSpec[] = [
    // Core 10 specified in prompt
    { sku: 'VST-RNG-001', name: 'VASTA Royal Solitaire Ring', cat: 'rings', cols: ['luxury-collection', 'bridal-collection', 'gifts-for-her'], gender: 'women', metalType: 'Gold & Diamond', purity: '18K', weight: 4.8, diamondCarat: 1.25, clarity: 'VVS1', dColor: 'EF', cut: 'Ideal', stoneMinor: 11800000, basePriceMinor: 15800000, discount: 5, pricingMode: 'calculated', img: '/images/products/solitaire-ring.png', preset3d: 'solitaire-ring', occasion: ['Engagement', 'Anniversary'], featured: true, bestseller: true, sizes: ['10', '12', '14', '16'] },
    { sku: 'VST-PND-002', name: 'Eternal Diamond Pendant', cat: 'pendants', cols: ['everyday-essentials', 'gifts-for-her'], gender: 'women', metalType: 'Gold & Diamond', purity: '18K', weight: 3.1, diamondCarat: 0.45, clarity: 'VVS2', dColor: 'FG', cut: 'Excellent', stoneMinor: 3400000, basePriceMinor: 5850000, discount: 0, pricingMode: 'calculated', img: '/images/products/diamond-pendant.png', preset3d: 'pendant', occasion: ['Daily Wear', 'Anniversary'], featured: true, newArrival: true },
    { sku: 'VST-NCK-003', name: 'Emerald Grace Gold Necklace', cat: 'necklaces', cols: ['luxury-collection', 'festive-collection'], gender: 'women', metalType: 'Gold', purity: '22K', weight: 28.4, stoneMinor: 2400000, basePriceMinor: 26500000, discount: 4, pricingMode: 'calculated', img: '/images/products/emerald-necklace.png', preset3d: 'necklace', occasion: ['Festive', 'Wedding'], featured: true, bestseller: true },
    { sku: 'VST-EAR-004', name: 'Celestial Diamond Earrings', cat: 'earrings', cols: ['contemporary-collection', 'luxury-collection'], gender: 'women', metalType: 'Gold & Diamond', purity: '18K', weight: 6.2, diamondCarat: 0.92, clarity: 'VVS1', dColor: 'EF', cut: 'Excellent', stoneMinor: 6800000, basePriceMinor: 11400000, discount: 0, pricingMode: 'calculated', img: '/images/products/diamond-earrings.png', preset3d: 'earring', occasion: ['Evening', 'Wedding'], featured: true, newArrival: true },
    { sku: 'VST-BNG-005', name: 'Heritage Gold Bangles', cat: 'bangles', cols: ['festive-collection', 'bridal-collection'], gender: 'women', metalType: 'Gold', purity: '22K', weight: 32.0, stoneMinor: 0, basePriceMinor: 27200000, discount: 3, pricingMode: 'calculated', img: '/images/products/gold-bangles.png', preset3d: 'bangle', occasion: ['Festive', 'Wedding'], featured: true, bestseller: true, sizes: ['2.4', '2.6', '2.8'] },
    { sku: 'VST-MEN-006', name: "Imperial Men's Gold Chain", cat: 'mens', cols: ['gifts-for-him', 'luxury-collection'], gender: 'men', metalType: 'Gold', purity: '22K', weight: 24.5, stoneMinor: 0, basePriceMinor: 20800000, discount: 0, pricingMode: 'calculated', img: '/images/products/mens-gold-chain.png', preset3d: 'chain', occasion: ['Daily Wear', 'Gifting'], featured: true, bestseller: true, sizes: ['20 in', '22 in', '24 in'] },
    { sku: 'VST-BRC-007', name: 'Aurora Diamond Bracelet', cat: 'bracelets', cols: ['anniversary-collection', 'luxury-collection'], gender: 'women', metalType: 'Gold & Diamond', purity: '18K', weight: 11.4, diamondCarat: 2.1, clarity: 'VVS1', dColor: 'EF', cut: 'Ideal', stoneMinor: 14500000, basePriceMinor: 22900000, discount: 5, pricingMode: 'calculated', img: '/images/products/diamond-bracelet.png', preset3d: 'bracelet', occasion: ['Anniversary', 'Evening'], featured: true, newArrival: true, sizes: ['6.5 in', '7.0 in'] },
    { sku: 'VST-BRD-008', name: 'Regal Bridal Necklace', cat: 'necklaces', cols: ['bridal-collection', 'wedding-collection'], gender: 'women', metalType: 'Gold & Diamond', purity: '22K', weight: 58.6, diamondCarat: 3.4, clarity: 'VS1', dColor: 'FG', cut: 'Very Good', stoneMinor: 19500000, basePriceMinor: 69500000, discount: 0, pricingMode: 'calculated', img: '/images/products/bridal-necklace.png', preset3d: 'necklace', occasion: ['Bridal', 'Wedding'], featured: true, bestseller: true },
    { sku: 'VST-MNG-009', name: 'Timeless Gold Mangalsutra', cat: 'mangalsutra', cols: ['bridal-collection', 'everyday-essentials'], gender: 'women', metalType: 'Gold & Diamond', purity: '22K', weight: 14.2, diamondCarat: 0.35, clarity: 'VS1', dColor: 'GH', cut: 'Excellent', stoneMinor: 2200000, basePriceMinor: 14600000, discount: 0, pricingMode: 'calculated', img: '/images/products/emerald-necklace.png', preset3d: 'necklace', occasion: ['Bridal', 'Daily Wear'], featured: true, bestseller: true },
    { sku: 'VST-ENG-010', name: 'Majesty Diamond Engagement Ring', cat: 'rings', cols: ['bridal-collection', 'anniversary-collection'], gender: 'women', metalType: 'Platinum', purity: 'Platinum', weight: 5.4, diamondCarat: 1.5, clarity: 'IF', dColor: 'D', cut: 'Ideal', stoneMinor: 17500000, basePriceMinor: 21500000, discount: 0, pricingMode: 'calculated', img: '/images/products/solitaire-ring.png', preset3d: 'solitaire-ring', occasion: ['Engagement'], featured: true, newArrival: true, sizes: ['10', '12', '14', '16'] },

    // 32 additional curated VASTA pieces across all categories
    { sku: 'VST-RNG-011', name: 'Noor Halo Diamond Ring', cat: 'rings', cols: ['contemporary-collection', 'gifts-for-her'], gender: 'women', metalType: 'Gold & Diamond', purity: '18K', weight: 3.9, diamondCarat: 0.72, clarity: 'VVS2', dColor: 'EF', cut: 'Excellent', stoneMinor: 5400000, basePriceMinor: 8400000, pricingMode: 'calculated', img: '/images/products/solitaire-ring.png', preset3d: 'solitaire-ring', occasion: ['Engagement', 'Anniversary'], newArrival: true, sizes: ['10', '12', '14'] },
    { sku: 'VST-RNG-012', name: 'Sovereign 22K Gold Band', cat: 'rings', cols: ['everyday-essentials', 'wedding-collection'], gender: 'unisex', metalType: 'Gold', purity: '22K', weight: 6.5, stoneMinor: 0, basePriceMinor: 5500000, pricingMode: 'calculated', img: '/images/products/solitaire-ring.png', preset3d: 'solitaire-ring', occasion: ['Wedding', 'Daily Wear'], bestseller: true, sizes: ['12', '14', '16', '18', '20'] },
    { sku: 'VST-RNG-013', name: 'Aurelia Rose Gold Eternity Band', cat: 'rings', cols: ['anniversary-collection', 'everyday-essentials'], gender: 'women', metalType: 'Gold & Diamond', purity: '18K', weight: 3.4, diamondCarat: 0.6, clarity: 'VVS1', dColor: 'FG', cut: 'Ideal', stoneMinor: 4200000, basePriceMinor: 6800000, discount: 8, pricingMode: 'calculated', img: '/images/products/solitaire-ring.png', preset3d: 'solitaire-ring', occasion: ['Anniversary'], sizes: ['10', '12', '14'] },
    { sku: 'VST-RNG-014', name: 'Maharaja Onyx & Gold Signet Ring', cat: 'rings', cols: ['gifts-for-him', 'luxury-collection'], gender: 'men', metalType: 'Gold', purity: '18K', weight: 9.8, stoneMinor: 950000, basePriceMinor: 7800000, pricingMode: 'calculated', img: '/images/products/mens-gold-chain.png', preset3d: 'solitaire-ring', occasion: ['Evening', 'Gifting'], newArrival: true, sizes: ['18', '20', '22'] },
    { sku: 'VST-RNG-015', name: 'Ziva Minimalist Solitaire Twist Ring', cat: 'rings', cols: ['everyday-essentials'], gender: 'women', metalType: 'Gold & Diamond', purity: '14K', weight: 2.6, diamondCarat: 0.25, clarity: 'VS1', dColor: 'GH', cut: 'Very Good', stoneMinor: 1650000, basePriceMinor: 3250000, pricingMode: 'calculated', img: '/images/products/solitaire-ring.png', preset3d: 'solitaire-ring', occasion: ['Daily Wear'], sizes: ['10', '12', '14'] },

    { sku: 'VST-EAR-016', name: 'Rajwadi 22K Temple Jhumkas', cat: 'earrings', cols: ['bridal-collection', 'festive-collection'], gender: 'women', metalType: 'Gold', purity: '22K', weight: 16.4, stoneMinor: 0, basePriceMinor: 13900000, pricingMode: 'calculated', img: '/images/products/diamond-earrings.png', preset3d: 'earring', occasion: ['Wedding', 'Festive'], bestseller: true },
    { sku: 'VST-EAR-017', name: 'Aria Solitaire Diamond Studs', cat: 'earrings', cols: ['everyday-essentials', 'gifts-for-her'], gender: 'women', metalType: 'Gold & Diamond', purity: '18K', weight: 2.2, diamondCarat: 0.6, clarity: 'VVS1', dColor: 'EF', cut: 'Ideal', stoneMinor: 4600000, basePriceMinor: 6400000, pricingMode: 'calculated', img: '/images/products/diamond-earrings.png', preset3d: 'earring', occasion: ['Daily Wear', 'Gifting'], bestseller: true },
    { sku: 'VST-EAR-018', name: 'Meher Diamond Chandbalis', cat: 'earrings', cols: ['bridal-collection', 'wedding-collection'], gender: 'women', metalType: 'Gold & Diamond', purity: '18K', weight: 14.8, diamondCarat: 1.85, clarity: 'VS1', dColor: 'FG', cut: 'Excellent', stoneMinor: 11200000, basePriceMinor: 21500000, discount: 6, pricingMode: 'calculated', img: '/images/products/diamond-earrings.png', preset3d: 'earring', occasion: ['Bridal', 'Festive'] },
    { sku: 'VST-EAR-019', name: 'Sienna Sculptural Gold Hoops', cat: 'earrings', cols: ['contemporary-collection', 'everyday-essentials'], gender: 'women', metalType: 'Gold', purity: '18K', weight: 5.4, stoneMinor: 0, basePriceMinor: 3850000, pricingMode: 'calculated', img: '/images/products/diamond-earrings.png', preset3d: 'earring', occasion: ['Daily Wear'], newArrival: true },

    { sku: 'VST-NCK-020', name: 'Kashi Filigree 22K Gold Haram', cat: 'necklaces', cols: ['bridal-collection', 'wedding-collection'], gender: 'women', metalType: 'Gold', purity: '22K', weight: 46.2, stoneMinor: 0, basePriceMinor: 39200000, pricingMode: 'calculated', img: '/images/products/bridal-necklace.png', preset3d: 'necklace', occasion: ['Bridal', 'Wedding'] },
    { sku: 'VST-NCK-021', name: 'Lumiere Graduated Diamond Collar', cat: 'necklaces', cols: ['luxury-collection', 'anniversary-collection'], gender: 'women', metalType: 'Gold & Diamond', purity: '18K', weight: 22.5, diamondCarat: 4.2, clarity: 'VVS1', dColor: 'EF', cut: 'Ideal', stoneMinor: 28500000, basePriceMinor: 44800000, pricingMode: 'calculated', img: '/images/products/bridal-necklace.png', preset3d: 'necklace', occasion: ['Evening', 'Bridal'], featured: true },
    { sku: 'VST-NCK-022', name: 'Vanya Delicate Gold Layered Necklace', cat: 'necklaces', cols: ['everyday-essentials', 'contemporary-collection'], gender: 'women', metalType: 'Gold', purity: '18K', weight: 8.6, stoneMinor: 0, basePriceMinor: 6150000, pricingMode: 'calculated', img: '/images/products/emerald-necklace.png', preset3d: 'necklace', occasion: ['Daily Wear'], newArrival: true },
    { sku: 'VST-NCK-023', name: 'Devi Rani Haar Gold Necklace', cat: 'necklaces', cols: ['festive-collection', 'bridal-collection'], gender: 'women', metalType: 'Gold', purity: '22K', weight: 52.0, stoneMinor: 1200000, basePriceMinor: 45800000, pricingMode: 'calculated', img: '/images/products/emerald-necklace.png', preset3d: 'necklace', occasion: ['Bridal', 'Festive'] },

    { sku: 'VST-BNG-024', name: 'Kundan Filigree 22K Kada', cat: 'bangles', cols: ['bridal-collection', 'festive-collection'], gender: 'women', metalType: 'Gold', purity: '22K', weight: 26.8, stoneMinor: 1800000, basePriceMinor: 24900000, pricingMode: 'calculated', img: '/images/products/gold-bangles.png', preset3d: 'bangle', occasion: ['Wedding', 'Festive'], sizes: ['2.4', '2.6', '2.8'] },
    { sku: 'VST-BNG-025', name: 'Riviera Diamond Stackable Bangle', cat: 'bangles', cols: ['contemporary-collection', 'anniversary-collection'], gender: 'women', metalType: 'Gold & Diamond', purity: '18K', weight: 12.1, diamondCarat: 1.1, clarity: 'VVS2', dColor: 'EF', cut: 'Excellent', stoneMinor: 7800000, basePriceMinor: 16200000, discount: 5, pricingMode: 'calculated', img: '/images/products/gold-bangles.png', preset3d: 'bangle', occasion: ['Evening', 'Anniversary'], sizes: ['2.4', '2.6'] },
    { sku: 'VST-BNG-026', name: 'Surya Classic Plain Gold Bangles (Pair)', cat: 'bangles', cols: ['everyday-essentials', 'festive-collection'], gender: 'women', metalType: 'Gold', purity: '22K', weight: 20.0, stoneMinor: 0, basePriceMinor: 16900000, pricingMode: 'calculated', img: '/images/products/gold-bangles.png', preset3d: 'bangle', occasion: ['Daily Wear', 'Festive'], sizes: ['2.4', '2.6', '2.8'] },

    { sku: 'VST-BRC-027', name: 'Mira Petite Diamond Line Bracelet', cat: 'bracelets', cols: ['everyday-essentials', 'gifts-for-her'], gender: 'women', metalType: 'Gold & Diamond', purity: '18K', weight: 7.4, diamondCarat: 0.95, clarity: 'VS1', dColor: 'FG', cut: 'Excellent', stoneMinor: 6100000, basePriceMinor: 11200000, pricingMode: 'calculated', img: '/images/products/diamond-bracelet.png', preset3d: 'bracelet', occasion: ['Daily Wear', 'Gifting'], sizes: ['6.5 in', '7.0 in'] },
    { sku: 'VST-BRC-028', name: 'Aarav Gold Bar Curb Bracelet', cat: 'bracelets', cols: ['gifts-for-him', 'contemporary-collection'], gender: 'men', metalType: 'Gold', purity: '22K', weight: 18.2, stoneMinor: 0, basePriceMinor: 15400000, pricingMode: 'calculated', img: '/images/products/mens-gold-chain.png', preset3d: 'bracelet', occasion: ['Daily Wear', 'Gifting'], sizes: ['7.5 in', '8.0 in'] },
    { sku: 'VST-BRC-029', name: 'Celeste Rose Gold Charm Bracelet', cat: 'bracelets', cols: ['gifts-for-her', 'everyday-essentials'], gender: 'women', metalType: 'Gold', purity: '18K', weight: 6.8, stoneMinor: 0, basePriceMinor: 4850000, discount: 10, pricingMode: 'calculated', img: '/images/products/diamond-bracelet.png', preset3d: 'bracelet', occasion: ['Gifting'], newArrival: true, sizes: ['6.5 in', '7.0 in'] },

    { sku: 'VST-MEN-030', name: "Vanguard Men's Diamond Signet", cat: 'mens', cols: ['gifts-for-him', 'luxury-collection'], gender: 'men', metalType: 'Gold & Diamond', purity: '18K', weight: 10.5, diamondCarat: 0.4, clarity: 'VVS1', dColor: 'EF', cut: 'Ideal', stoneMinor: 3100000, basePriceMinor: 10400000, pricingMode: 'calculated', img: '/images/products/mens-gold-chain.png', preset3d: 'solitaire-ring', occasion: ['Evening', 'Gifting'], sizes: ['18', '20', '22'] },
    { sku: 'VST-MEN-031', name: 'Regent 18K Gold Cufflinks', cat: 'mens', cols: ['gifts-for-him', 'wedding-collection'], gender: 'men', metalType: 'Gold & Diamond', purity: '18K', weight: 11.2, diamondCarat: 0.24, clarity: 'VVS2', dColor: 'FG', cut: 'Excellent', stoneMinor: 1950000, basePriceMinor: 9650000, pricingMode: 'fixed', img: '/images/products/mens-gold-chain.png', occasion: ['Wedding', 'Formal'] },
    { sku: 'VST-MEN-032', name: 'Ruler Rope 22K Gold Chain', cat: 'chains', cols: ['gifts-for-him', 'everyday-essentials'], gender: 'men', metalType: 'Gold', purity: '22K', weight: 16.0, stoneMinor: 0, basePriceMinor: 13600000, pricingMode: 'calculated', img: '/images/products/mens-gold-chain.png', preset3d: 'chain', occasion: ['Daily Wear'], sizes: ['20 in', '22 in'] },
    { sku: 'VST-MEN-033', name: 'Aurelius Men Gold Cross Pendant', cat: 'mens', cols: ['gifts-for-him'], gender: 'men', metalType: 'Gold', purity: '18K', weight: 7.5, stoneMinor: 0, basePriceMinor: 5350000, pricingMode: 'calculated', img: '/images/products/mens-gold-chain.png', preset3d: 'pendant', occasion: ['Daily Wear'] },

    { sku: 'VST-MNG-034', name: 'Tara Contemporary Diamond Mangalsutra', cat: 'mangalsutra', cols: ['everyday-essentials', 'contemporary-collection'], gender: 'women', metalType: 'Gold & Diamond', purity: '18K', weight: 6.4, diamondCarat: 0.28, clarity: 'VS1', dColor: 'FG', cut: 'Excellent', stoneMinor: 1850000, basePriceMinor: 6400000, pricingMode: 'calculated', img: '/images/products/diamond-pendant.png', preset3d: 'pendant', occasion: ['Daily Wear', 'Bridal'], newArrival: true },
    { sku: 'VST-MNG-035', name: 'Saubhagya Heritage Long Mangalsutra', cat: 'mangalsutra', cols: ['bridal-collection', 'wedding-collection'], gender: 'women', metalType: 'Gold', purity: '22K', weight: 28.0, stoneMinor: 0, basePriceMinor: 23800000, pricingMode: 'calculated', img: '/images/products/emerald-necklace.png', preset3d: 'necklace', occasion: ['Bridal', 'Wedding'] },

    { sku: 'VST-PND-036', name: 'Rhea Pear-Cut Diamond Pendant', cat: 'pendants', cols: ['anniversary-collection', 'gifts-for-her'], gender: 'women', metalType: 'Gold & Diamond', purity: '18K', weight: 3.4, diamondCarat: 0.55, clarity: 'VVS1', dColor: 'EF', cut: 'Ideal', stoneMinor: 4300000, basePriceMinor: 6750000, pricingMode: 'calculated', img: '/images/products/diamond-pendant.png', preset3d: 'pendant', occasion: ['Anniversary', 'Gifting'] },
    { sku: 'VST-PND-037', name: 'Padma 22K Gold Lotus Medallion', cat: 'pendants', cols: ['festive-collection', 'everyday-essentials'], gender: 'women', metalType: 'Gold', purity: '22K', weight: 5.8, stoneMinor: 0, basePriceMinor: 4950000, pricingMode: 'calculated', img: '/images/products/diamond-pendant.png', preset3d: 'pendant', occasion: ['Festive', 'Daily Wear'] },

    { sku: 'VST-CHN-038', name: 'Lyra Delicate Box Gold Chain', cat: 'chains', cols: ['everyday-essentials'], gender: 'women', metalType: 'Gold', purity: '22K', weight: 6.2, stoneMinor: 0, basePriceMinor: 5250000, pricingMode: 'calculated', img: '/images/products/mens-gold-chain.png', preset3d: 'chain', occasion: ['Daily Wear'], sizes: ['16 in', '18 in'] },
    { sku: 'VST-CHN-039', name: 'Emperor Heavy Figaro 22K Chain', cat: 'chains', cols: ['gifts-for-him', 'festive-collection'], gender: 'men', metalType: 'Gold', purity: '22K', weight: 30.2, stoneMinor: 0, basePriceMinor: 25600000, pricingMode: 'calculated', img: '/images/products/mens-gold-chain.png', preset3d: 'chain', occasion: ['Festive', 'Gifting'], sizes: ['22 in', '24 in'] },

    { sku: 'VST-COIN-040', name: 'VASTA 24K Royal Crest Gold Coin (5g)', cat: 'gold-coins', cols: ['festive-collection', 'gifts-for-him', 'gifts-for-her'], gender: 'unisex', metalType: 'Gold', purity: '24K', weight: 5.0, stoneMinor: 0, basePriceMinor: 4320000, pricingMode: 'calculated', img: '/images/products/gold-bangles.png', occasion: ['Festive', 'Gifting'] },
    { sku: 'VST-COIN-041', name: 'VASTA 24K Royal Crest Gold Coin (10g)', cat: 'gold-coins', cols: ['festive-collection', 'wedding-collection'], gender: 'unisex', metalType: 'Gold', purity: '24K', weight: 10.0, stoneMinor: 0, basePriceMinor: 8580000, pricingMode: 'calculated', img: '/images/products/gold-bangles.png', occasion: ['Festive', 'Wedding'] },
    { sku: 'VST-GLD-042', name: 'Zaveri Heritage Gold Choker Set', cat: 'gold', cols: ['bridal-collection', 'luxury-collection'], gender: 'women', metalType: 'Gold', purity: '22K', weight: 41.5, stoneMinor: 1500000, basePriceMinor: 36800000, discount: 5, pricingMode: 'calculated', img: '/images/products/bridal-necklace.png', preset3d: 'necklace', occasion: ['Bridal', 'Wedding'], featured: true },
  ];

  for (const spec of productSpecs) {
    const slug = spec.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const catId = catMap.get(spec.cat);
    const colIds = spec.cols.map((c) => colMap.get(c)).filter(Boolean) as string[];
    if (!catId) continue;

    const prod = await Product.findOneAndUpdate(
      { sku: spec.sku },
      {
        $setOnInsert: {
          sku: spec.sku,
          name: spec.name,
          slug,
          shortDescription: `Sample ${spec.purity} ${spec.metalType} creation (${spec.weight}g) featuring refined VASTA proportions.`,
          description: `${spec.name} showcases VASTA's signature emerald-and-gold atelier aesthetic. Crafted in ${spec.purity} ${spec.metalType} (${spec.weight}g net weight)${spec.diamondCarat ? ` with ${spec.diamondCarat} ct ${spec.clarity || 'VVS'} diamonds` : ''}. Note: Listed specifications and pricing reflect sample demonstration data for storefront preview.`,
          categoryId: catId,
          collectionIds: colIds,
          gender: spec.gender,
          pricingMode: spec.pricingMode,
          basePriceMinor: spec.basePriceMinor,
          discountPercent: spec.discount ?? 0,
          metalType: spec.metalType,
          metalPurity: spec.purity,
          metalColors:
            spec.purity === 'Platinum'
              ? ['Platinum']
              : spec.metalType.includes('Diamond')
                ? ['Yellow Gold', 'Rose Gold', 'White Gold']
                : ['Yellow Gold', 'Rose Gold'],
          netWeightGrams: spec.weight,
          grossWeightGrams: Number((spec.weight + (spec.diamondCarat ? spec.diamondCarat * 0.2 : 0.2)).toFixed(2)),
          diamondWeightCarats: spec.diamondCarat,
          diamondClarity: spec.clarity,
          diamondColor: spec.dColor,
          diamondCut: spec.cut,
          makingChargeType: 'percent',
          makingChargeValueMinor: spec.purity === '22K' ? 12 : 14,
          stoneChargeMinor: spec.stoneMinor,
          taxRatePercent: 3,
          certification: {
            isVerified: false,
            authority: '',
            hallmarkType: '',
            note: 'Sample demonstration product — official BIS Hallmark HUID & IGI/GIA diamond certificates are populated only from verified business inventory.',
          },
          images: [
            { url: spec.img, alt: `${spec.name} primary studio view`, isPrimary: true },
            { url: spec.img, alt: `${spec.name} detail view`, isPrimary: false },
          ],
          model3d: {
            enabled: Boolean(spec.preset3d),
            presetType: spec.preset3d,
            isSampleAsset: true,
          },
          occasion: spec.occasion,
          tags: [spec.purity, spec.metalType, ...spec.occasion],
          isFeatured: Boolean(spec.featured),
          isNewArrival: Boolean(spec.newArrival),
          isBestseller: Boolean(spec.bestseller),
          isDemoSample: true,
          status: 'published',
          seo: {
            metaTitle: `${spec.name} | VASTA Luxury Jewellery`,
            metaDescription: `Explore ${spec.name} in ${spec.purity} ${spec.metalType}.`,
          },
        },
      },
      { upsert: true, new: true }
    );

    const existingVars = await ProductVariant.countDocuments({ productId: prod._id });
    if (existingVars === 0) {
      const colors =
        spec.purity === 'Platinum'
          ? (['Platinum'] as const)
          : spec.metalType.includes('Diamond')
            ? (['Yellow Gold', 'Rose Gold', 'White Gold'] as const)
            : (['Yellow Gold', 'Rose Gold'] as const);
      const sizes = spec.sizes && spec.sizes.length ? spec.sizes : [undefined];

      let first = true;
      for (const color of colors) {
        for (const sz of sizes.slice(0, 2)) {
          const vSku = `${spec.sku}-${color.split(' ')[0].slice(0, 2).toUpperCase()}${sz ? `-${sz.replace(/\s+/g, '')}` : ''}`;
          await ProductVariant.create({
            productId: prod._id,
            sku: vSku,
            metalColor: color,
            purity: spec.purity,
            size: sz,
            weightGrams: spec.weight,
            stockQuantity: first ? 8 : 5,
            lowStockThreshold: 2,
            isDefault: first,
            isActive: true,
          });
          first = false;
        }
      }
    }
  }

  // 7. Coupons
  const now = new Date();
  const nextYear = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
  await Coupon.updateOne(
    { code: 'VASTAROYAL5' },
    {
      $setOnInsert: {
        code: 'VASTAROYAL5',
        description: '5% privilege on orders above ₹40,000 (Sample Promotional Offer)',
        discountType: 'percent',
        discountValue: 5,
        minOrderMinor: 4000000,
        maxDiscountMinor: 1500000,
        usageLimit: 500,
        validFrom: now,
        validUntil: nextYear,
        isActive: true,
      },
    },
    { upsert: true }
  );

  // 8. Banners & Homepage Sections
  const bannerCount = await Banner.countDocuments();
  if (bannerCount === 0) {
    await Banner.insertMany([
      {
        title: 'Heritage 22K Gold Craftsmanship',
        subtitle: 'Sculpted temple forms and royal chokers in luminous gold.',
        eyebrow: 'Gold Atelier',
        ctaText: 'Explore Gold',
        ctaLink: '/shop?category=gold',
        imageUrl: '/images/products/emerald-necklace.png',
        placement: 'gold_showcase',
        displayOrder: 1,
      },
      {
        title: 'Luminous Solitaires & Fine Diamonds',
        subtitle: 'Precision-faceted brilliance suspended in 18K gold and platinum.',
        eyebrow: 'Diamond Vault',
        ctaText: 'Discover Diamonds',
        ctaLink: '/shop?category=diamond',
        imageUrl: '/images/products/solitaire-ring.png',
        placement: 'diamond_showcase',
        displayOrder: 2,
      },
      {
        title: 'Bridal Vivaha — Crafted for Sacred Vows',
        subtitle: 'Multi-generational heirloom necklaces, jhumkas, and mangalsutras.',
        eyebrow: 'Bridal Editorial',
        ctaText: 'Explore Bridal',
        ctaLink: '/shop?collection=bridal-collection',
        imageUrl: '/images/products/bridal-necklace.png',
        placement: 'bridal',
        displayOrder: 3,
      },
      {
        title: "The Sovereign Men's Edit",
        subtitle: 'Heavy 22K chains, signet rings, and precision cufflinks.',
        eyebrow: "Men's Vault",
        ctaText: "Shop Men's",
        ctaLink: '/shop?category=mens',
        imageUrl: '/images/products/mens-gold-chain.png',
        placement: 'mens',
        displayOrder: 4,
      },
    ]);
  }

  const sections = [
    { key: 'hero_3d', title: 'Crafted for Eternity.', subtitle: 'Discover exceptional gold and diamond jewellery, where timeless craftsmanship meets modern elegance.', displayOrder: 1 },
    { key: 'shop_by_category', title: 'Shop by Category', subtitle: 'Curated silhouettes in gold, diamond, and platinum', displayOrder: 2 },
    { key: 'featured_collections', title: 'Featured Jewellery Collections', subtitle: 'Distinct editorial worlds crafted for every chapter', displayOrder: 3 },
    { key: 'new_arrivals', title: 'New Arrivals', subtitle: 'Freshly unveiled creations from the VASTA atelier', displayOrder: 4 },
    { key: 'bestsellers', title: 'Bestselling Creations', subtitle: 'Signature pieces cherished by patrons', displayOrder: 5 },
    { key: 'gold_showcase', title: 'The Gold Atelier', subtitle: 'Warm 22K & 18K gold sculpted with timeless balance', displayOrder: 6 },
    { key: 'diamond_showcase', title: 'The Diamond Vault', subtitle: 'Exceptional brilliance, precision-cut proportions', displayOrder: 7 },
    { key: 'brand_storytelling', title: 'Timeless Elegance. Eternal Brilliance.', subtitle: 'From sketch to setting — the VASTA philosophy', displayOrder: 8 },
    { key: 'bridal_collection', title: 'Bridal Vivaha Collection', subtitle: 'Heirlooms for auspicious beginnings', displayOrder: 9 },
    { key: 'mens_collection', title: "Men's Sovereign Edit", subtitle: 'Refined masculinity in solid gold and diamonds', displayOrder: 10 },
    { key: 'shop_by_occasion', title: 'Shop by Occasion', subtitle: 'Weddings, engagements, milestones & daily poise', displayOrder: 11 },
    { key: 'shop_by_budget', title: 'Shop by Budget', subtitle: 'Transparent pricing across every tier', displayOrder: 12 },
    { key: 'craftsmanship', title: 'Craftsmanship & Quality', subtitle: 'Precision metallurgy, hand-polishing & secure settings', displayOrder: 13 },
    { key: 'certification', title: 'Authenticity & Hallmarking Standards', subtitle: 'Transparent verification policy', displayOrder: 14 },
    { key: 'customer_reviews', title: 'Patron Perspectives', subtitle: 'Verified customer reflections & demonstration previews', displayOrder: 15 },
    { key: 'educational_articles', title: 'The VASTA Journal', subtitle: 'Jewellery care, diamond anatomy & purity guides', displayOrder: 16 },
    { key: 'editorial_gallery', title: 'Inside the Atelier Gallery', subtitle: 'Editorial looks curated in emerald and gold', displayOrder: 17 },
    { key: 'newsletter', title: 'Join the Private Preview List', subtitle: 'Receive atelier releases and gold rate insights', displayOrder: 18 },
  ];

  for (const s of sections) {
    await HomepageSection.updateOne({ key: s.key }, { $setOnInsert: { ...s, isVisible: true } }, { upsert: true });
  }

  // 9. Blog Posts
  const blogDefs = [
    {
      title: 'Understanding Gold Purity: 14K, 18K, 22K & 24K Explained',
      slug: 'understanding-gold-purity',
      excerpt: 'How karatage shapes colour, durability, daily wearability, and diamond setting security.',
      content: 'Pure 24K gold is 99.9% pure and revered for investment coins, while 22K (91.6%) offers rich royal warmth for traditional necklaces and bangles. For intricate diamond jewellery, 18K (75%) provides superior structural tensile strength to hold precious stones securely for decades.',
      coverImage: '/images/products/gold-bangles.png',
      category: 'Gold Purity Guide',
      readTimeMinutes: 4,
    },
    {
      title: 'The Four Cs & Beyond: Choosing a Luminous Solitaire Diamond',
      slug: 'choosing-a-solitaire-diamond',
      excerpt: 'Why cut proportions govern brilliance more than carat weight alone.',
      content: 'When selecting a solitaire diamond, Cut dictates how light enters and returns through the crown. Combined with Color (D–F colourless grades) and Clarity (VVS–VS), balanced proportions deliver unmistakable fire under natural and candlelit settings.',
      coverImage: '/images/products/solitaire-ring.png',
      category: 'Diamond Buying Guide',
      readTimeMinutes: 5,
    },
    {
      title: 'Preserving Heirloom Gold & Diamond Brilliance at Home',
      slug: 'preserving-heirloom-jewellery',
      excerpt: 'Essential storage, cleaning, and travel practices for fine jewellery.',
      content: 'Store each gold and diamond piece separately in soft velvet pouches to prevent micro-abrasions. Apply fragrances and cosmetics prior to wearing jewellery, and clean periodically with lukewarm water, mild soap, and a soft-bristle brush.',
      coverImage: '/images/products/diamond-pendant.png',
      category: 'Jewellery Care',
      readTimeMinutes: 4,
    },
  ];

  for (const b of blogDefs) {
    await BlogPost.updateOne(
      { slug: b.slug },
      { $setOnInsert: { ...b, isPublished: true, publishedAt: new Date() } },
      { upsert: true }
    );
  }

  // 10. Settings (Brand Info, Announcements, Draft Policies)
  const defaultSettings = [
    {
      key: 'announcements',
      group: 'announcements',
      value: {
        items: [
          'Discover Our Exclusive Sample Collections — Crafted for Eternity',
          'Complimentary Insured Shipping in India on Orders Above ₹25,000',
          'Demo Storefront Notice: Sample catalogue prices & assets shown pending business verification',
        ],
        enabled: true,
      },
    },
    {
      key: 'brand_info',
      group: 'brand',
      value: {
        name: 'VASTA',
        tagline: 'Timeless Elegance. Eternal Brilliance.',
        supportEmail: 'concierge@vasta-demo.example',
        whatsappNumber: '',
        address: 'Configurable Flagship Salon Address — Update in Admin CMS before Launch',
        socialLinks: {
          instagram: 'https://instagram.com',
          pinterest: 'https://pinterest.com',
          youtube: 'https://youtube.com',
        },
      },
    },
    {
      key: 'cod_config',
      group: 'commerce',
      value: {
        enabled: true,
        highValueThresholdInr: 200000,
        note: 'Cash on Delivery only. Supported in explicitly configured zones.',
      },
    },
    {
      key: 'policies_draft',
      group: 'policies',
      isDraftPolicy: true,
      value: {
        notice: 'DRAFT POLICY CONTENT — Requires legal and business-owner review & approval prior to commercial launch.',
        shippingPolicy:
          'Draft Policy: Insured domestic deliveries in India typically arrive within 3–6 business days. Cash on Delivery is subject to zone eligibility and value caps. International orders outside configured COD zones require concierge verification.',
        returnPolicy:
          'Draft Policy: Unworn, undamaged pieces with intact security tags may be requested for return or exchange within 14 days of delivery, subject to quality inspection.',
        cancellationPolicy:
          'Draft Policy: Orders may be cancelled prior to packing and dispatch from your Customer Dashboard.',
        privacyPolicy:
          'Draft Policy: VASTA collects only information required to manage customer accounts, order fulfilment, and concierge enquiries. Passwords are hashed and payment credentials are never collected online in COD mode.',
        termsConditions:
          'Draft Policy: All prices on this demonstration platform are sample values computed in INR. Final gold rates, hallmark certificates, and statutory taxes apply upon live business activation.',
      },
    },
  ] as const;

  for (const s of defaultSettings) {
    await Setting.updateOne(
      { key: s.key },
      { $setOnInsert: s },
      { upsert: true }
    );
  }

  logger.info('VASTA database seed completed (42 sample products + full configuration).');
}
