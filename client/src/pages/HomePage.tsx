import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, Award, Gem, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { api } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import type { Category, Collection, Product } from '../types';
import { ProductCard } from '../components/ProductCard';
import { QuickViewModal } from '../components/QuickViewModal';
import { PageMeta } from '../components/PageMeta';
import { prefersReducedMotion } from '../three/webglSupport';

gsap.registerPlugin(ScrollTrigger);

const HeroRingScene = lazy(() =>
  import('../three/HeroRingScene').then((m) => ({ default: m.HeroRingScene }))
);

interface BlogSummary {
  _id: string;
  title: string;
  slug: string;
  excerpt: string;
  coverImage: string;
  category: string;
  readTimeMinutes: number;
}

export function HomePage() {
  const queryClient = useQueryClient();
  const user = useAppStore((s) => s.user);
  const addToast = useAppStore((s) => s.addToast);
  const setMiniCartOpen = useAppStore((s) => s.setMiniCartOpen);
  const disable3D = useAppStore((s) => s.disable3D);
  const setDisable3D = useAppStore((s) => s.setDisable3D);

  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const storyRef = useRef<HTMLDivElement>(null);

  const { data: siteRes } = useQuery({
    queryKey: ['site-content'],
    queryFn: () =>
      api.get<{
        data: {
          sections: { key: string; title: string; subtitle?: string; isVisible: boolean; displayOrder: number }[];
        };
      }>('/content/site'),
  });

  const { data: catRes } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get<{ data: Category[] }>('/categories'),
  });

  const { data: colRes } = useQuery({
    queryKey: ['collections'],
    queryFn: () => api.get<{ data: Collection[] }>('/collections'),
  });

  const { data: newArrivalsRes } = useQuery({
    queryKey: ['products', 'newArrival'],
    queryFn: () => api.get<{ data: Product[] }>('/products?newArrival=true&limit=4'),
  });

  const { data: bestsellersRes } = useQuery({
    queryKey: ['products', 'bestseller'],
    queryFn: () => api.get<{ data: Product[] }>('/products?bestseller=true&limit=4'),
  });

  const { data: goldRes } = useQuery({
    queryKey: ['products', 'gold-showcase'],
    queryFn: () => api.get<{ data: Product[] }>('/products?metalType=Gold&limit=4'),
  });

  const { data: diamondRes } = useQuery({
    queryKey: ['products', 'diamond-showcase'],
    queryFn: () => api.get<{ data: Product[] }>('/products?metalType=Gold+%26+Diamond&limit=4'),
  });

  const { data: bridalRes } = useQuery({
    queryKey: ['products', 'bridal-showcase'],
    queryFn: () => api.get<{ data: Product[] }>('/products?collection=bridal-collection&limit=4'),
  });

  const { data: mensRes } = useQuery({
    queryKey: ['products', 'mens-showcase'],
    queryFn: () => api.get<{ data: Product[] }>('/products?gender=men&limit=4'),
  });

  const { data: blogsRes } = useQuery({
    queryKey: ['blogs'],
    queryFn: () => api.get<{ data: BlogSummary[] }>('/content/blogs'),
  });

  const { data: wishlistRes } = useQuery({
    queryKey: ['wishlist'],
    queryFn: () => api.get<{ data: Product[] }>('/wishlist'),
    enabled: Boolean(user),
  });

  useEffect(() => {
    if (prefersReducedMotion() || !storyRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('.story-pillar', {
        y: 28,
        opacity: 0,
        duration: 0.75,
        stagger: 0.14,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: storyRef.current,
          start: 'top 78%',
          once: true,
        },
      });
    }, storyRef);
    return () => ctx.revert();
  }, []);

  const addToCart = useMutation({
    mutationFn: (payload: { productId: string; variantId: string; quantity: number }) =>
      api.post('/cart/items', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      addToast('Added piece to your VASTA shopping bag', 'success');
      setMiniCartOpen(true);
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  const toggleWishlist = useMutation({
    mutationFn: async (product: Product) => {
      if (!user) throw new Error('Please sign in to save pieces to your wishlist.');
      const isSaved = wishlistRes?.data?.some((w) => w._id === product._id);
      if (isSaved) return api.delete(`/wishlist/items/${product._id}`);
      return api.post('/wishlist/items', { productId: product._id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      addToast('Wishlist updated', 'success');
    },
    onError: (err: Error) => addToast(err.message, 'info'),
  });

  const handleQuickAdd = (product: Product) => {
    const v = product.defaultVariant || product.variants?.[0];
    if (!v) {
      addToast('Please choose a variant on the product page.', 'info');
      return;
    }
    addToCart.mutate({ productId: product._id, variantId: v._id, quantity: 1 });
  };

  const sectionVisible = (key: string) => {
    const sections = siteRes?.data?.sections;
    if (!sections || !sections.length) return true;
    const found = sections.find((s) => s.key === key);
    return found ? found.isVisible : true;
  };

  const wishlistedIds = new Set((wishlistRes?.data || []).map((w) => w._id));
  const categories = (catRes?.data || []).slice(0, 8);
  const collections = (colRes?.data || []).filter((c) => c.isFeatured).slice(0, 6);

  return (
    <div>
      <PageMeta
        title="VASTA | Timeless Elegance. Eternal Brilliance."
        description="Discover VASTA — luxury gold and diamond jewellery for men and women, crafted with modern elegance and interactive 3D inspection."
        canonicalPath="/"
      />

      {/* 3. Interactive 3D Hero Section */}
      {sectionVisible('hero_3d') && (
        <section className="relative overflow-hidden bg-[#063D30] text-[#FAF7EF]">
          <div className="mx-auto grid max-w-[1400px] grid-cols-1 items-center gap-8 px-6 py-12 md:px-10 lg:min-h-[640px] lg:grid-cols-12 lg:py-16">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7 }}
              className="z-10 lg:col-span-6"
            >
              <p className="text-xs font-medium uppercase tracking-[0.28em] text-[#C9A45C]">
                VASTA Luxury Gold &amp; Diamond Atelier
              </p>
              <h1 className="mt-4 font-display text-5xl font-medium leading-[1.06] text-white sm:text-6xl lg:text-7xl">
                Crafted for Eternity.
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-[#E8D5AD]/90 sm:text-lg">
                Discover exceptional gold and diamond jewellery, where timeless craftsmanship meets
                modern elegance.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-4">
                <Link
                  to="/shop"
                  className="inline-flex items-center gap-2 bg-[#C9A45C] px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#10251E] transition hover:bg-[#E8D5AD]"
                >
                  Explore Collection <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/shop?category=diamond"
                  className="inline-flex items-center gap-2 border border-[#C9A45C]/60 px-7 py-3.5 text-xs font-medium uppercase tracking-[0.2em] text-[#FAF7EF] transition hover:border-[#E8D5AD] hover:bg-[#10251E]"
                >
                  Discover Diamonds
                </Link>
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-6 border-t border-[#C9A45C]/20 pt-6 text-[11px] uppercase tracking-[0.18em] text-[#E8D5AD]/80">
                <span>22K &amp; 18K Fine Gold</span>
                <span>•</span>
                <span>Interactive 3D Inspection</span>
                <span>•</span>
                <span>Cash on Delivery (Eligible Zones)</span>
              </div>
            </motion.div>

            <div className="relative h-[380px] sm:h-[440px] lg:col-span-6 lg:h-[540px]">
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center">
                    <img
                      src="/images/products/solitaire-ring.png"
                      alt="VASTA Solitaire Ring"
                      className="h-72 w-72 object-contain"
                    />
                  </div>
                }
              >
                <HeroRingScene />
              </Suspense>
              <button
                type="button"
                onClick={() => setDisable3D(!disable3D)}
                className="absolute bottom-2 left-2 z-20 border border-[#C9A45C]/30 bg-[#10251E]/80 px-3 py-1 text-[10px] uppercase tracking-[0.16em] text-[#E8D5AD] hover:border-[#C9A45C]"
              >
                {disable3D ? 'Enable 3D Ring' : 'Switch to Static Preview'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 4. Shop by Category */}
      {sectionVisible('shop_by_category') && (
        <section className="mx-auto max-w-[1400px] px-6 py-16 md:px-10">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#063D30]/15 pb-5">
            <div>
              <p className="text-[11px] uppercase tracking-[0.25em] text-[#C9A45C]">Departments</p>
              <h2 className="mt-1 font-display text-3xl text-[#063D30] sm:text-4xl">
                Shop by Category
              </h2>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.18em] text-[#063D30] hover:text-[#C9A45C]"
            >
              View All Categories <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
            {categories.map((cat) => (
              <Link
                key={cat._id}
                to={`/shop?category=${cat.slug}`}
                className="group border border-[#063D30]/12 bg-white p-3 text-center transition hover:border-[#C9A45C]"
              >
                <div className="aspect-square overflow-hidden bg-[#10251E]/5">
                  <img
                    src={cat.image}
                    alt={cat.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                </div>
                <p className="mt-3 font-display text-lg font-medium text-[#10251E] group-hover:text-[#063D30]">
                  {cat.name}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 5. Featured Jewellery Collections */}
      {sectionVisible('featured_collections') && (
        <section className="bg-white py-16">
          <div className="mx-auto max-w-[1400px] px-6 md:px-10">
            <div className="text-center">
              <p className="text-[11px] uppercase tracking-[0.25em] text-[#C9A45C]">
                Signature Worlds
              </p>
              <h2 className="mt-1 font-display text-3xl text-[#063D30] sm:text-4xl">
                Featured Jewellery Collections
              </h2>
            </div>
            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              {collections.map((col) => (
                <Link
                  key={col._id}
                  to={`/shop?collection=${col.slug}`}
                  className="group relative flex min-h-[320px] flex-col justify-end overflow-hidden border border-[#C9A45C]/30 bg-[#10251E] p-6 text-[#FAF7EF]"
                >
                  <img
                    src={col.heroImage}
                    alt={col.name}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover opacity-60 transition duration-700 group-hover:scale-105 group-hover:opacity-70"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#10251E] via-[#10251E]/45 to-transparent" />
                  <div className="relative z-10">
                    {col.accentTag && (
                      <span className="text-[10px] uppercase tracking-[0.24em] text-[#C9A45C]">
                        {col.accentTag}
                      </span>
                    )}
                    <h3 className="mt-1 font-display text-3xl text-white">{col.name}</h3>
                    <p className="mt-1 text-xs text-[#E8D5AD]">{col.subtitle}</p>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#C9A45C]">
                      Explore <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. New Arrivals */}
      {sectionVisible('new_arrivals') && (
        <section className="mx-auto max-w-[1400px] px-6 py-16 md:px-10">
          <div className="flex items-end justify-between border-b border-[#063D30]/15 pb-5">
            <div>
              <p className="text-[11px] uppercase tracking-[0.25em] text-[#C9A45C]">
                Fresh from the Atelier
              </p>
              <h2 className="mt-1 font-display text-3xl text-[#063D30] sm:text-4xl">
                New Arrivals
              </h2>
            </div>
            <Link
              to="/shop?newArrival=true"
              className="text-xs uppercase tracking-[0.18em] text-[#063D30] hover:text-[#C9A45C]"
            >
              See All New →
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {(newArrivalsRes?.data || []).map((p) => (
              <ProductCard
                key={p._id}
                product={p}
                onQuickView={setQuickViewProduct}
                onAddToCart={handleQuickAdd}
                onToggleWishlist={(prod) => toggleWishlist.mutate(prod)}
                isWishlisted={wishlistedIds.has(p._id)}
              />
            ))}
          </div>
        </section>
      )}

      {/* 7. Bestselling Products */}
      {sectionVisible('bestsellers') && (
        <section className="border-y border-[#063D30]/10 bg-white py-16">
          <div className="mx-auto max-w-[1400px] px-6 md:px-10">
            <div className="flex items-end justify-between border-b border-[#063D30]/15 pb-5">
              <div>
                <p className="text-[11px] uppercase tracking-[0.25em] text-[#C9A45C]">
                  Patron Favourites
                </p>
                <h2 className="mt-1 font-display text-3xl text-[#063D30] sm:text-4xl">
                  Bestselling Creations
                </h2>
              </div>
              <Link
                to="/shop?bestseller=true"
                className="text-xs uppercase tracking-[0.18em] text-[#063D30] hover:text-[#C9A45C]"
              >
                Explore Bestsellers →
              </Link>
            </div>
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {(bestsellersRes?.data || []).map((p) => (
                <ProductCard
                  key={p._id}
                  product={p}
                  onQuickView={setQuickViewProduct}
                  onAddToCart={handleQuickAdd}
                  onToggleWishlist={(prod) => toggleWishlist.mutate(prod)}
                  isWishlisted={wishlistedIds.has(p._id)}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. Gold Jewellery Showcase & 9. Diamond Jewellery Showcase */}
      {(sectionVisible('gold_showcase') || sectionVisible('diamond_showcase')) && (
        <section className="mx-auto max-w-[1400px] space-y-16 px-6 py-16 md:px-10">
          {sectionVisible('gold_showcase') && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="flex flex-col justify-center bg-[#063D30] p-8 text-[#FAF7EF] lg:col-span-4 lg:p-10">
                <p className="text-[11px] uppercase tracking-[0.25em] text-[#C9A45C]">
                  22K &amp; 18K Heritage
                </p>
                <h2 className="mt-2 font-display text-4xl text-white">Gold Jewellery Showcase</h2>
                <p className="mt-4 text-sm leading-relaxed text-[#E8D5AD]/85">
                  Luminous 22K temple necklaces, filigree bangles, and timeless mangalsutras
                  crafted with balanced weight and sculptural precision.
                </p>
                <Link
                  to="/shop?category=gold"
                  className="mt-7 inline-flex w-fit items-center gap-2 border border-[#C9A45C] px-6 py-3 text-xs uppercase tracking-[0.18em] text-[#E8D5AD] hover:bg-[#C9A45C] hover:text-[#10251E]"
                >
                  Shop Gold Atelier <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-8">
                {(goldRes?.data || []).slice(0, 2).map((p) => (
                  <ProductCard
                    key={p._id}
                    product={p}
                    onQuickView={setQuickViewProduct}
                    onAddToCart={handleQuickAdd}
                    onToggleWishlist={(prod) => toggleWishlist.mutate(prod)}
                    isWishlisted={wishlistedIds.has(p._id)}
                  />
                ))}
              </div>
            </div>
          )}

          {sectionVisible('diamond_showcase') && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="order-2 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:order-1 lg:col-span-8">
                {(diamondRes?.data || []).slice(0, 2).map((p) => (
                  <ProductCard
                    key={p._id}
                    product={p}
                    onQuickView={setQuickViewProduct}
                    onAddToCart={handleQuickAdd}
                    onToggleWishlist={(prod) => toggleWishlist.mutate(prod)}
                    isWishlisted={wishlistedIds.has(p._id)}
                  />
                ))}
              </div>
              <div className="order-1 flex flex-col justify-center border border-[#C9A45C]/40 bg-[#10251E] p-8 text-[#FAF7EF] lg:order-2 lg:col-span-4 lg:p-10">
                <p className="text-[11px] uppercase tracking-[0.25em] text-[#C9A45C]">
                  Precision Brilliance
                </p>
                <h2 className="mt-2 font-display text-4xl text-white">Diamond Jewellery Showcase</h2>
                <p className="mt-4 text-sm leading-relaxed text-[#E8D5AD]/85">
                  Solitaires, cascading drops, and tennis bracelets engineered in 18K gold and
                  platinum for maximum optical fire.
                </p>
                <Link
                  to="/shop?category=diamond"
                  className="mt-7 inline-flex w-fit items-center gap-2 bg-[#C9A45C] px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#10251E] hover:bg-[#E8D5AD]"
                >
                  Discover Diamonds <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 10. Immersive Scroll-Based Brand Storytelling */}
      {sectionVisible('brand_storytelling') && (
        <section ref={storyRef} className="bg-[#10251E] py-20 text-[#FAF7EF]">
          <div className="mx-auto max-w-[1400px] px-6 md:px-10">
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-[11px] uppercase tracking-[0.28em] text-[#C9A45C]">
                The VASTA Philosophy
              </p>
              <h2 className="mt-3 font-display text-4xl text-white sm:text-5xl">
                Timeless Elegance. Eternal Brilliance.
              </h2>
              <p className="mt-5 text-sm leading-relaxed text-[#E8D5AD]/80 sm:text-base">
                Every VASTA creation begins with architectural proportion, honouring centuries of
                Indian goldsmithing while embracing contemporary global luxury.
              </p>
            </div>

            <div className="mt-14 grid grid-cols-1 gap-8 md:grid-cols-3">
              {[
                {
                  step: '01',
                  title: 'Design & Proportion',
                  text: 'Hand-drawn silhouettes refined in CAD and interactive 3D to balance carat brilliance with wearable comfort.',
                },
                {
                  step: '02',
                  title: 'Master Goldsmithing',
                  text: 'Precision casting, hand-engraved filigree, and multi-stage mirror polishing in 22K, 18K, and platinum.',
                },
                {
                  step: '03',
                  title: 'Transparent Pricing',
                  text: 'Itemized metal weight, live-configurable gold rates, stone charges, and taxes presented openly before checkout.',
                },
              ].map((p) => (
                <div
                  key={p.step}
                  className="story-pillar border border-[#C9A45C]/30 bg-[#063D30]/45 p-8"
                >
                  <span className="font-display text-3xl text-[#C9A45C]">{p.step}</span>
                  <h3 className="mt-3 font-display text-2xl text-white">{p.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#FAF7EF]/75">{p.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 11. Bridal & 12. Men's Collections */}
      {(sectionVisible('bridal_collection') || sectionVisible('mens_collection')) && (
        <section className="mx-auto max-w-[1400px] space-y-16 px-6 py-16 md:px-10">
          {sectionVisible('bridal_collection') && (
            <div>
              <div className="flex items-end justify-between border-b border-[#063D30]/15 pb-5">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.25em] text-[#C9A45C]">
                    Heirlooms for the Vow
                  </p>
                  <h2 className="mt-1 font-display text-3xl text-[#063D30] sm:text-4xl">
                    Bridal Vivaha Collection
                  </h2>
                </div>
                <Link
                  to="/shop?collection=bridal-collection"
                  className="text-xs uppercase tracking-[0.18em] text-[#063D30] hover:text-[#C9A45C]"
                >
                  Explore Bridal →
                </Link>
              </div>
              <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {(bridalRes?.data || []).map((p) => (
                  <ProductCard
                    key={p._id}
                    product={p}
                    onQuickView={setQuickViewProduct}
                    onAddToCart={handleQuickAdd}
                    onToggleWishlist={(prod) => toggleWishlist.mutate(prod)}
                    isWishlisted={wishlistedIds.has(p._id)}
                  />
                ))}
              </div>
            </div>
          )}

          {sectionVisible('mens_collection') && (
            <div>
              <div className="flex items-end justify-between border-b border-[#063D30]/15 pb-5">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.25em] text-[#C9A45C]">
                    Sovereign Distinction
                  </p>
                  <h2 className="mt-1 font-display text-3xl text-[#063D30] sm:text-4xl">
                    Men&apos;s Jewellery Collection
                  </h2>
                </div>
                <Link
                  to="/shop?gender=men"
                  className="text-xs uppercase tracking-[0.18em] text-[#063D30] hover:text-[#C9A45C]"
                >
                  Explore Men&apos;s →
                </Link>
              </div>
              <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {(mensRes?.data || []).map((p) => (
                  <ProductCard
                    key={p._id}
                    product={p}
                    onQuickView={setQuickViewProduct}
                    onAddToCart={handleQuickAdd}
                    onToggleWishlist={(prod) => toggleWishlist.mutate(prod)}
                    isWishlisted={wishlistedIds.has(p._id)}
                  />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 13. Shop by Occasion & 14. Shop by Budget */}
      <section className="border-y border-[#063D30]/10 bg-white py-16">
        <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-12 px-6 md:px-10 lg:grid-cols-2">
          {sectionVisible('shop_by_occasion') && (
            <div>
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#C9A45C]">Curated Moments</p>
              <h2 className="mt-1 font-display text-3xl text-[#063D30]">Shop by Occasion</h2>
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {['Engagement', 'Wedding', 'Bridal', 'Anniversary', 'Festive', 'Daily Wear'].map((occ) => (
                  <Link
                    key={occ}
                    to={`/shop?occasion=${encodeURIComponent(occ)}`}
                    className="border border-[#063D30]/15 bg-[#FAF7EF] px-4 py-4 text-center font-display text-xl text-[#10251E] transition hover:border-[#C9A45C] hover:bg-[#063D30] hover:text-[#FAF7EF]"
                  >
                    {occ}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {sectionVisible('shop_by_budget') && (
            <div>
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#C9A45C]">
                Sample Price Tiers
              </p>
              <h2 className="mt-1 font-display text-3xl text-[#063D30]">Shop by Budget</h2>
              <div className="mt-6 grid grid-cols-2 gap-3">
                {[
                  { label: 'Under ₹50,000', q: 'priceMax=50000' },
                  { label: '₹50,000 – ₹1,25,000', q: 'priceMin=50000&priceMax=125000' },
                  { label: '₹1,25,000 – ₹2,50,000', q: 'priceMin=125000&priceMax=250000' },
                  { label: 'Above ₹2,50,000', q: 'priceMin=250000' },
                ].map((tier) => (
                  <Link
                    key={tier.label}
                    to={`/shop?${tier.q}`}
                    className="border border-[#063D30]/15 bg-[#FAF7EF] px-4 py-4 text-center text-sm font-medium text-[#063D30] transition hover:border-[#C9A45C] hover:bg-[#063D30] hover:text-[#FAF7EF]"
                  >
                    {tier.label}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 15. Craftsmanship & 16. Verified Certification & Authenticity */}
      {(sectionVisible('craftsmanship') || sectionVisible('certification')) && (
        <section className="mx-auto max-w-[1400px] px-6 py-16 md:px-10">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-4">
            {[
              {
                icon: Gem,
                title: 'Precision Craftsmanship',
                desc: 'Hand-finished settings inspected under 10x magnification for secure stone retention.',
              },
              {
                icon: ShieldCheck,
                title: 'Honest Certification Policy',
                desc: 'We never display fabricated certificate numbers. Verified BIS/IGI/GIA IDs appear only for verified live inventory.',
              },
              {
                icon: Award,
                title: 'Transparent Breakdown',
                desc: 'Clear separation of net metal weight, gold rate, diamond value, making charges, and statutory GST.',
              },
              {
                icon: Truck,
                title: 'Insured COD & Courier',
                desc: 'Configurable Cash on Delivery and insured vault delivery for supported domestic & regional postal zones.',
              },
            ].map((item) => (
              <div key={item.title} className="border border-[#063D30]/12 bg-white p-6">
                <item.icon className="h-6 w-6 text-[#C9A45C]" />
                <h3 className="mt-4 font-display text-2xl text-[#063D30]">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#10251E]/75">{item.desc}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border border-[#C9A45C]/35 bg-[#063D30] px-6 py-4 text-xs text-[#FAF7EF]">
            <span>
              Notice: Sample products on this staging storefront carry demonstration pricing and
              clearly marked placeholder certification status prior to business verification.
            </span>
            <Link to="/certification" className="uppercase tracking-[0.18em] text-[#C9A45C] underline">
              Read Authenticity Standards
            </Link>
          </div>
        </section>
      )}

      {/* 17. Patron Perspectives & 18. Jewellery Care & Educational Articles */}
      {sectionVisible('educational_articles') && (
        <section className="border-t border-[#063D30]/10 bg-white py-16">
          <div className="mx-auto max-w-[1400px] px-6 md:px-10">
            <div className="flex items-end justify-between border-b border-[#063D30]/15 pb-5">
              <div>
                <p className="text-[11px] uppercase tracking-[0.25em] text-[#C9A45C]">
                  Education &amp; Care
                </p>
                <h2 className="mt-1 font-display text-3xl text-[#063D30] sm:text-4xl">
                  The VASTA Journal
                </h2>
              </div>
              <Link to="/blog" className="text-xs uppercase tracking-[0.18em] text-[#063D30]">
                All Articles →
              </Link>
            </div>
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {(blogsRes?.data || []).map((post) => (
                <Link
                  key={post._id}
                  to={`/blog/${post.slug}`}
                  className="group border border-[#063D30]/12 bg-[#FAF7EF] transition hover:border-[#C9A45C]"
                >
                  <div className="aspect-[16/10] overflow-hidden bg-[#10251E]/10">
                    <img
                      src={post.coverImage}
                      alt={post.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-6">
                    <p className="text-[10px] uppercase tracking-[0.22em] text-[#C9A45C]">
                      {post.category} • {post.readTimeMinutes} min read
                    </p>
                    <h3 className="mt-2 font-display text-2xl text-[#063D30]">{post.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#10251E]/75">{post.excerpt}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 19. Instagram-inspired Editorial Gallery & 20. Newsletter */}
      {sectionVisible('editorial_gallery') && (
        <section className="mx-auto max-w-[1400px] px-6 py-16 md:px-10">
          <div className="text-center">
            <p className="text-[11px] uppercase tracking-[0.25em] text-[#C9A45C]">
              @VASTAJewellery • Lookbook
            </p>
            <h2 className="mt-1 font-display text-3xl text-[#063D30]">
              Inside the Emerald Atelier
            </h2>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              '/images/products/solitaire-ring.png',
              '/images/products/emerald-necklace.png',
              '/images/products/diamond-earrings.png',
              '/images/products/gold-bangles.png',
              '/images/products/bridal-necklace.png',
              '/images/products/diamond-bracelet.png',
            ].map((src, i) => (
              <Link
                key={i}
                to="/shop"
                className="group aspect-square overflow-hidden border border-[#C9A45C]/25 bg-[#10251E]"
              >
                <img
                  src={src}
                  alt={`VASTA Atelier lookbook ${i + 1}`}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              </Link>
            ))}
          </div>
        </section>
      )}

      {sectionVisible('newsletter') && (
        <section className="border-t border-[#C9A45C]/30 bg-[#063D30] py-14 text-center text-[#FAF7EF]">
          <div className="mx-auto max-w-xl px-6">
            <Sparkles className="mx-auto h-6 w-6 text-[#C9A45C]" />
            <h2 className="mt-3 font-display text-3xl text-white">
              Join the VASTA Private Preview List
            </h2>
            <p className="mt-2 text-xs text-[#E8D5AD]/85">
              Receive early invitations to bridal trunk previews and seasonal collections.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newsletterEmail.trim()) return;
                try {
                  await api.post('/newsletter/subscribe', {
                    email: newsletterEmail.trim(),
                    source: 'homepage',
                  });
                  addToast('Welcome to the VASTA Private Preview List.', 'success');
                  setNewsletterEmail('');
                } catch (err) {
                  addToast(err instanceof Error ? err.message : 'Subscription failed', 'error');
                }
              }}
              className="mt-6 flex border border-[#C9A45C]/50 bg-[#10251E]"
            >
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Your email address"
                className="w-full bg-transparent px-4 py-3 text-xs text-white placeholder:text-[#E8D5AD]/50 focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 bg-[#C9A45C] px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#10251E] hover:bg-[#E8D5AD]"
              >
                Subscribe
              </button>
            </form>
          </div>
        </section>
      )}

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAddToCart={(product, variantId) =>
          addToCart.mutate({ productId: product._id, variantId, quantity: 1 })
        }
      />
    </div>
  );
}
