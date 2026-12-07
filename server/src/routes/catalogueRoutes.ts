import { Router } from 'express';
import { optionalAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  Category,
  Collection,
  Product,
  ProductVariant,
  Review,
  User,
} from '../models/index.js';
import {
  calculateAuthoritativeUnitPrice,
  getActiveMetalRatesMap,
} from '../services/pricingService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/appError.js';

const router = Router();

// Categories tree
router.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const categories = await Category.find({ isActive: true })
      .sort({ displayOrder: 1, name: 1 })
      .lean();
    sendSuccess(res, categories);
  })
);

// Collections list
router.get(
  '/collections',
  asyncHandler(async (_req, res) => {
    const collections = await Collection.find({ isActive: true })
      .sort({ displayOrder: 1, name: 1 })
      .lean();
    sendSuccess(res, collections);
  })
);

router.get(
  '/collections/:slug',
  asyncHandler(async (req, res) => {
    const collection = await Collection.findOne({ slug: req.params.slug, isActive: true }).lean();
    if (!collection) throw new AppError('Collection not found', 404, 'COLLECTION_NOT_FOUND');
    sendSuccess(res, collection);
  })
);

// Product catalogue with full filtering, sorting & pagination
router.get(
  '/products',
  asyncHandler(async (req, res) => {
    const q = req.query as Record<string, string | undefined>;
    const page = Math.max(1, Number(q.page) || 1);
    const limit = Math.min(48, Math.max(1, Number(q.limit) || 16));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = { status: 'published' };

    if (q.category) {
      const cat = await Category.findOne({ slug: q.category.toLowerCase() }).lean();
      if (cat) {
        const children = await Category.find({ parentId: cat._id }).select('_id').lean();
        filter.categoryId = { $in: [cat._id, ...children.map((c) => c._id)] };
      } else {
        filter.categoryId = null;
      }
    }

    if (q.collection) {
      const col = await Collection.findOne({ slug: q.collection.toLowerCase() }).lean();
      if (col) filter.collectionIds = col._id;
      else filter.collectionIds = null;
    }

    if (q.gender) filter.gender = q.gender;
    if (q.purity) filter.metalPurity = { $in: q.purity.split(',') };
    if (q.metalType) filter.metalType = { $in: q.metalType.split(',') };
    if (q.metalColor) filter.metalColors = { $in: q.metalColor.split(',') };
    if (q.diamondClarity) filter.diamondClarity = { $in: q.diamondClarity.split(',') };
    if (q.diamondColor) filter.diamondColor = { $in: q.diamondColor.split(',') };
    if (q.occasion) filter.occasion = { $in: q.occasion.split(',') };
    if (q.featured === 'true') filter.isFeatured = true;
    if (q.newArrival === 'true') filter.isNewArrival = true;
    if (q.bestseller === 'true') filter.isBestseller = true;
    if (q.hasDiscount === 'true') filter.discountPercent = { $gt: 0 };

    if (q.priceMin || q.priceMax) {
      const priceRange: Record<string, number> = {};
      if (q.priceMin) priceRange.$gte = Math.round(Number(q.priceMin) * 100);
      if (q.priceMax) priceRange.$lte = Math.round(Number(q.priceMax) * 100);
      filter.basePriceMinor = priceRange;
    }

    if (q.weightMin || q.weightMax) {
      const weightRange: Record<string, number> = {};
      if (q.weightMin) weightRange.$gte = Number(q.weightMin);
      if (q.weightMax) weightRange.$lte = Number(q.weightMax);
      filter.netWeightGrams = weightRange;
    }

    if (q.diamondCaratMin) {
      filter.diamondWeightCarats = { $gte: Number(q.diamondCaratMin) };
    }

    if (q.search) {
      const escaped = q.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [
        { name: regex },
        { shortDescription: regex },
        { sku: regex },
        { tags: regex },
        { metalType: regex },
      ];
    }

    // Variant-level filters (size, inStock)
    if (q.size || q.inStock === 'true') {
      const vFilter: Record<string, unknown> = { isActive: true };
      if (q.size) vFilter.size = q.size;
      if (q.inStock === 'true') vFilter.stockQuantity = { $gt: 0 };
      const matchingProductIds = await ProductVariant.distinct('productId', vFilter);
      filter._id = { $in: matchingProductIds };
    }

    let sortObj: Record<string, 1 | -1> = { isFeatured: -1, createdAt: -1 };
    switch (q.sort) {
      case 'newest':
        sortObj = { createdAt: -1 };
        break;
      case 'price_asc':
        sortObj = { basePriceMinor: 1 };
        break;
      case 'price_desc':
        sortObj = { basePriceMinor: -1 };
        break;
      case 'bestselling':
        sortObj = { salesCount: -1 };
        break;
      case 'rating':
        sortObj = { ratingAvg: -1, ratingCount: -1 };
        break;
      default:
        sortObj = { isFeatured: -1, salesCount: -1, createdAt: -1 };
    }

    const [products, total, ratesMap] = await Promise.all([
      Product.find(filter)
        .populate('categoryId', 'name slug')
        .populate('collectionIds', 'name slug')
        .sort(sortObj)
        .skip(skip)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
      getActiveMetalRatesMap(),
    ]);

    const productIds = products.map((p) => p._id);
    const variants = await ProductVariant.find({
      productId: { $in: productIds },
      isActive: true,
    }).lean();

    const variantMap = new Map<string, typeof variants>();
    for (const v of variants) {
      const pid = String(v.productId);
      const list = variantMap.get(pid) || [];
      list.push(v);
      variantMap.set(pid, list);
    }

    const enriched = await Promise.all(
      products.map(async (p) => {
        const pVariants = variantMap.get(String(p._id)) || [];
        const defaultVariant = pVariants.find((v) => v.isDefault) || pVariants[0] || null;
        const priceBreakdown = await calculateAuthoritativeUnitPrice(p, defaultVariant, ratesMap);
        const totalStock = pVariants.reduce((sum, v) => sum + v.stockQuantity, 0);
        return {
          ...p,
          variants: pVariants,
          defaultVariant,
          totalStock,
          computedPriceMinor: priceBreakdown.finalUnitPriceMinor,
          computedOriginalPriceMinor: priceBreakdown.originalUnitPriceMinor,
          priceBreakdown,
        };
      })
    );

    sendSuccess(res, enriched, 'Products retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  })
);

// Single product by slug or id
router.get(
  '/products/:slug',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const slugOrId = String(req.params.slug);
    const isObjectId = /^[a-f\d]{24}$/i.test(slugOrId);
    const product = await Product.findOne(
      isObjectId
        ? { _id: slugOrId, status: 'published' }
        : { slug: slugOrId.toLowerCase(), status: 'published' }
    )
      .populate('categoryId', 'name slug')
      .populate('collectionIds', 'name slug story')
      .lean();

    if (!product) {
      throw new AppError('Jewellery piece not found', 404, 'PRODUCT_NOT_FOUND');
    }

    const [variants, ratesMap, reviews, related] = await Promise.all([
      ProductVariant.find({ productId: product._id, isActive: true }).lean(),
      getActiveMetalRatesMap(),
      Review.find({ productId: product._id, status: 'approved' })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
      Product.find({
        _id: { $ne: product._id },
        status: 'published',
        $or: [
          { categoryId: product.categoryId },
          { collectionIds: { $in: product.collectionIds } },
        ],
      })
        .limit(4)
        .lean(),
    ]);

    const defaultVariant = variants.find((v) => v.isDefault) || variants[0] || null;
    const priceBreakdown = await calculateAuthoritativeUnitPrice(product, defaultVariant, ratesMap);
    const totalStock = variants.reduce((sum, v) => sum + v.stockQuantity, 0);

    // Track recently viewed for authenticated user
    if (req.user) {
      await User.updateOne(
        { _id: req.user.userId },
        {
          $pull: { recentlyViewed: product._id },
        }
      );
      await User.updateOne(
        { _id: req.user.userId },
        {
          $push: {
            recentlyViewed: { $each: [product._id], $position: 0, $slice: 12 },
          },
        }
      );
    }

    sendSuccess(res, {
      ...product,
      variants,
      defaultVariant,
      totalStock,
      computedPriceMinor: priceBreakdown.finalUnitPriceMinor,
      computedOriginalPriceMinor: priceBreakdown.originalUnitPriceMinor,
      priceBreakdown,
      reviews,
      relatedProducts: related,
    });
  })
);

// Intelligent search endpoint with suggestions & no-result recommendations
router.get(
  '/search',
  asyncHandler(async (req, res) => {
    const raw = String(req.query.q || '').trim();
    if (!raw) {
      const popular = await Product.find({ status: 'published', isBestseller: true })
        .limit(6)
        .select('name slug basePriceMinor images metalPurity')
        .lean();
      sendSuccess(res, {
        query: '',
        results: [],
        suggestions: [],
        popularSearches: ['Solitaire Ring', '22K Gold Necklace', 'Diamond Earrings', 'Mangalsutra', 'Men Chain', 'Bridal Set'],
        recommendations: popular,
      });
      return;
    }

    const tokens = raw.split(/\s+/).filter(Boolean).slice(0, 5);
    const regexes = tokens.map((t) => new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));

    const results = await Product.find({
      status: 'published',
      $and: regexes.map((rx) => ({
        $or: [
          { name: rx },
          { shortDescription: rx },
          { description: rx },
          { sku: rx },
          { tags: rx },
          { metalType: rx },
          { metalPurity: rx },
          { occasion: rx },
        ],
      })),
    })
      .populate('categoryId', 'name slug')
      .limit(24)
      .lean();

    const recommendations =
      results.length === 0
        ? await Product.find({ status: 'published', isFeatured: true }).limit(6).lean()
        : [];

    sendSuccess(res, {
      query: raw,
      results,
      suggestions: results.slice(0, 5).map((r) => ({ name: r.name, slug: r.slug, sku: r.sku })),
      popularSearches: ['Solitaire Ring', '22K Gold Bangles', 'Emerald Necklace', 'Bridal Choker', 'Men Gold Chain'],
      recommendations,
    });
  })
);

export default router;
