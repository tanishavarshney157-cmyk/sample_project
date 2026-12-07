import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Globe,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import type { CurrencyCode } from '../types';
import { VastaLogo } from './VastaLogo';

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Gold', to: '/shop?category=gold', mega: 'gold' },
  { label: 'Diamond', to: '/shop?category=diamond', mega: 'diamond' },
  { label: 'Rings', to: '/shop?category=rings' },
  { label: 'Earrings', to: '/shop?category=earrings' },
  { label: 'Necklaces', to: '/shop?category=necklaces' },
  { label: 'Bracelets', to: '/shop?category=bracelets' },
  { label: 'Bangles', to: '/shop?category=bangles' },
  { label: "Men's Jewellery", to: '/shop?category=mens', mega: 'mens' },
  { label: 'Bridal Collection', to: '/shop?collection=bridal-collection', mega: 'bridal' },
  { label: 'Collections', to: '/shop', mega: 'collections' },
  { label: 'New Arrivals', to: '/shop?newArrival=true' },
  { label: 'About VASTA', to: '/about' },
];

const MEGA_CONTENT: Record<
  string,
  { title: string; links: { label: string; to: string }[]; image: string; cta: string; ctaTo: string }
> = {
  gold: {
    title: 'The Gold Atelier (22K & 18K)',
    links: [
      { label: 'Gold Rings', to: '/shop?category=rings&metalType=Gold' },
      { label: 'Gold Earrings', to: '/shop?category=earrings&metalType=Gold' },
      { label: 'Gold Necklaces', to: '/shop?category=necklaces&metalType=Gold' },
      { label: 'Gold Bangles', to: '/shop?category=bangles' },
      { label: 'Gold Chains', to: '/shop?category=chains' },
      { label: 'Mangalsutra', to: '/shop?category=mangalsutra' },
      { label: '24K Gold Coins (Sample)', to: '/shop?category=gold-coins' },
    ],
    image: '/images/products/emerald-necklace.png',
    cta: 'Explore All Gold',
    ctaTo: '/shop?category=gold',
  },
  diamond: {
    title: 'The Diamond Vault',
    links: [
      { label: 'Solitaire & Engagement Rings', to: '/shop?category=rings&metalType=Gold+%26+Diamond' },
      { label: 'Diamond Earrings', to: '/shop?category=earrings&metalType=Gold+%26+Diamond' },
      { label: 'Diamond Necklaces', to: '/shop?category=necklaces&metalType=Gold+%26+Diamond' },
      { label: 'Diamond Bracelets', to: '/shop?category=bracelets' },
      { label: 'Diamond Pendants', to: '/shop?category=pendants' },
      { label: 'Diamond Buying Guide', to: '/guides/diamond-buying' },
    ],
    image: '/images/products/solitaire-ring.png',
    cta: 'Discover Diamonds',
    ctaTo: '/shop?category=diamond',
  },
  mens: {
    title: "Men's Sovereign Jewellery",
    links: [
      { label: "Men's Signet & Diamond Rings", to: '/shop?category=mens&gender=men' },
      { label: 'Heavy 22K Gold Chains', to: '/shop?category=chains&gender=men' },
      { label: "Men's Bracelets", to: '/shop?category=bracelets&gender=men' },
      { label: '18K Gold Cufflinks', to: '/shop?category=mens' },
      { label: 'Gifts for Him', to: '/shop?collection=gifts-for-him' },
    ],
    image: '/images/products/mens-gold-chain.png',
    cta: "Explore Men's Edit",
    ctaTo: '/shop?category=mens',
  },
  bridal: {
    title: 'Bridal Vivaha & Wedding',
    links: [
      { label: 'Bridal Collection', to: '/shop?collection=bridal-collection' },
      { label: 'Wedding Collection', to: '/shop?collection=wedding-collection' },
      { label: 'Regal Bridal Necklaces', to: '/shop?category=necklaces&collection=bridal-collection' },
      { label: 'Bridal Bangles & Kadas', to: '/shop?category=bangles' },
      { label: 'Sacred Mangalsutra', to: '/shop?category=mangalsutra' },
    ],
    image: '/images/products/bridal-necklace.png',
    cta: 'View Bridal Lookbook',
    ctaTo: '/shop?collection=bridal-collection',
  },
  collections: {
    title: 'Signature VASTA Collections',
    links: [
      { label: 'Bridal Vivaha', to: '/shop?collection=bridal-collection' },
      { label: 'Everyday Essentials', to: '/shop?collection=everyday-essentials' },
      { label: 'Festive Collection', to: '/shop?collection=festive-collection' },
      { label: 'Anniversary Collection', to: '/shop?collection=anniversary-collection' },
      { label: 'Luxury Haute Joaillerie', to: '/shop?collection=luxury-collection' },
      { label: 'Contemporary Edit', to: '/shop?collection=contemporary-collection' },
      { label: 'Gifts for Her', to: '/shop?collection=gifts-for-her' },
    ],
    image: '/images/products/diamond-earrings.png',
    cta: 'Browse Full Catalogue',
    ctaTo: '/shop',
  },
};

const COUNTRY_CURRENCIES: { country: string; label: string; currency: CurrencyCode }[] = [
  { country: 'IN', label: 'India (INR ₹)', currency: 'INR' },
  { country: 'AE', label: 'UAE (AED)', currency: 'AED' },
  { country: 'US', label: 'United States (USD $)', currency: 'USD' },
  { country: 'GB', label: 'United Kingdom (GBP £)', currency: 'GBP' },
  { country: 'EU', label: 'Europe (EUR €)', currency: 'EUR' },
];

export function Navbar({
  announcements = [],
  cartCount = 0,
  wishlistCount = 0,
}: {
  announcements?: string[];
  cartCount?: number;
  wishlistCount?: number;
}) {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const currency = useAppStore((s) => s.currency);
  const countryCode = useAppStore((s) => s.countryCode);
  const setCurrency = useAppStore((s) => s.setCurrency);
  const setCountryCode = useAppStore((s) => s.setCountryCode);
  const setMiniCartOpen = useAppStore((s) => s.setMiniCartOpen);
  const setSearchOpen = useAppStore((s) => s.setSearchOpen);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeMega, setActiveMega] = useState<string | null>(null);
  const [announcementIdx, setAnnouncementIdx] = useState(0);

  const activeAnnouncement =
    announcements[announcementIdx % Math.max(1, announcements.length)] ||
    'Discover Our Exclusive Collections — Crafted for Eternity';

  return (
    <header className="sticky top-0 z-50 border-b border-[#C9A45C]/25 bg-[#FAF7EF]/95 backdrop-blur-md">
      {/* Top Announcement Bar */}
      <div className="bg-[#063D30] px-4 py-2 text-center text-[11px] tracking-[0.18em] text-[#E8D5AD]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <span className="hidden text-[10px] uppercase tracking-[0.2em] text-[#C9A45C] md:inline">
            VASTA Atelier
          </span>
          <button
            type="button"
            onClick={() => setAnnouncementIdx((i) => i + 1)}
            className="mx-auto truncate uppercase hover:text-white"
          >
            {activeAnnouncement}
          </button>
          <div className="hidden items-center gap-3 text-[10px] uppercase tracking-widest md:flex">
            <Link to="/track-order" className="hover:text-white">
              Track Order
            </Link>
            <span>•</span>
            <Link to="/international-orders" className="hover:text-white">
              International
            </Link>
          </div>
        </div>
      </div>

      {/* Main Header Row */}
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-3.5 md:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-1.5 text-[#063D30] xl:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link to="/" aria-label="VASTA Home">
            <VastaLogo variant="dark" />
          </Link>
        </div>

        {/* Utility / Actions */}
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Country & Currency selector */}
          <div className="hidden items-center gap-1.5 border border-[#063D30]/15 bg-white px-2.5 py-1.5 text-xs text-[#10251E] sm:inline-flex">
            <Globe className="h-3.5 w-3.5 text-[#C9A45C]" />
            <label htmlFor="currency-select" className="sr-only">
              Country and Currency
            </label>
            <select
              id="currency-select"
              value={`${countryCode}:${currency}`}
              onChange={(e) => {
                const [cCode, curr] = e.target.value.split(':');
                setCountryCode(cCode);
                setCurrency(curr as CurrencyCode);
              }}
              className="bg-transparent text-[11px] font-medium focus:outline-none"
            >
              {COUNTRY_CURRENCIES.map((item) => (
                <option key={item.country} value={`${item.country}:${item.currency}`}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="inline-flex items-center gap-1.5 p-2 text-[#10251E] transition hover:text-[#063D30]"
            aria-label="Search jewellery catalogue"
          >
            <Search className="h-4.5 w-4.5" />
            <span className="hidden text-xs uppercase tracking-[0.15em] lg:inline">Search</span>
          </button>

          <Link
            to={user ? (user.roleName === 'customer' ? '/account' : '/admin') : '/login'}
            className="inline-flex items-center gap-1.5 p-2 text-[#10251E] transition hover:text-[#063D30]"
            aria-label="Customer account"
          >
            <User className="h-4.5 w-4.5" />
            <span className="hidden text-xs uppercase tracking-[0.15em] lg:inline">
              {user ? user.name.split(' ')[0] : 'Sign In'}
            </span>
          </Link>

          <Link
            to="/wishlist"
            className="relative p-2 text-[#10251E] transition hover:text-[#063D30]"
            aria-label="Wishlist"
          >
            <Heart className="h-4.5 w-4.5" />
            {wishlistCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#C9A45C] px-1 text-[10px] font-semibold text-[#10251E]">
                {wishlistCount}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setMiniCartOpen(true)}
            className="relative inline-flex items-center gap-1.5 border border-[#063D30]/20 bg-[#063D30] px-3 py-2 text-xs uppercase tracking-[0.16em] text-[#FAF7EF] transition hover:bg-[#10251E]"
            aria-label="Open shopping bag"
          >
            <ShoppingBag className="h-4 w-4 text-[#C9A45C]" />
            <span className="hidden sm:inline">Bag</span>
            <span className="ml-0.5 font-semibold text-[#E8D5AD]">({cartCount})</span>
          </button>
        </div>
      </div>

      {/* Desktop Category Navigation + Mega Menu */}
      <div
        className="relative hidden border-t border-[#063D30]/10 xl:block"
        onMouseLeave={() => setActiveMega(null)}
      >
        <nav
          aria-label="Primary Jewellery Navigation"
          className="mx-auto flex max-w-[1400px] items-center justify-center gap-5 px-6 py-2.5"
        >
          {NAV_LINKS.map((link) => (
            <div
              key={link.label}
              onMouseEnter={() => setActiveMega(link.mega ?? null)}
              className="relative"
            >
              <Link
                to={link.to}
                className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.16em] text-[#10251E]/85 transition hover:text-[#063D30]"
              >
                {link.label}
                {link.mega && <ChevronDown className="h-3 w-3 text-[#C9A45C]" />}
              </Link>
            </div>
          ))}
        </nav>

        {/* Mega Menu Dropdown */}
        {activeMega && MEGA_CONTENT[activeMega] && (
          <div className="absolute inset-x-0 top-full border-b border-[#C9A45C]/30 bg-white shadow-xl">
            <div className="mx-auto grid max-w-6xl grid-cols-12 gap-8 px-8 py-8">
              <div className="col-span-7">
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#C9A45C]">
                  Curated Department
                </p>
                <h3 className="mt-1 font-display text-2xl font-medium text-[#063D30]">
                  {MEGA_CONTENT[activeMega].title}
                </h3>
                <div className="mt-5 grid grid-cols-2 gap-x-8 gap-y-2.5">
                  {MEGA_CONTENT[activeMega].links.map((item) => (
                    <Link
                      key={item.label}
                      to={item.to}
                      onClick={() => setActiveMega(null)}
                      className="border-b border-transparent py-1 text-sm text-[#10251E]/80 transition hover:border-[#C9A45C] hover:text-[#063D30]"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
              <div className="col-span-5 flex items-center gap-5 border-l border-[#063D30]/10 pl-8">
                <img
                  src={MEGA_CONTENT[activeMega].image}
                  alt={MEGA_CONTENT[activeMega].title}
                  className="h-44 w-44 object-cover border border-[#C9A45C]/30"
                />
                <div>
                  <p className="font-display text-xl text-[#10251E]">
                    Timeless Elegance. Eternal Brilliance.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const target = MEGA_CONTENT[activeMega].ctaTo;
                      setActiveMega(null);
                      navigate(target);
                    }}
                    className="mt-4 inline-block bg-[#063D30] px-5 py-2.5 text-[11px] uppercase tracking-[0.18em] text-[#FAF7EF] hover:bg-[#10251E]"
                  >
                    {MEGA_CONTENT[activeMega].cta}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[70] flex xl:hidden">
          <div
            className="fixed inset-0 bg-[#10251E]/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col overflow-y-auto bg-[#FAF7EF] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#063D30]/15 pb-4">
              <VastaLogo variant="dark" compact />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-1 text-[#063D30]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 border-b border-[#063D30]/15 pb-4">
              <label className="block text-[10px] uppercase tracking-[0.2em] text-[#10251E]/60">
                Country & Currency
              </label>
              <select
                value={`${countryCode}:${currency}`}
                onChange={(e) => {
                  const [cCode, curr] = e.target.value.split(':');
                  setCountryCode(cCode);
                  setCurrency(curr as CurrencyCode);
                }}
                className="mt-1.5 w-full border border-[#063D30]/20 bg-white px-3 py-2 text-xs"
              >
                {COUNTRY_CURRENCIES.map((item) => (
                  <option key={item.country} value={`${item.country}:${item.currency}`}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <nav className="mt-4 flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.label}
                  to={link.to}
                  onClick={() => setMobileOpen(false)}
                  className="border-b border-[#063D30]/10 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[#10251E]"
                >
                  {link.label}
                </Link>
              ))}
              <Link
                to="/track-order"
                onClick={() => setMobileOpen(false)}
                className="border-b border-[#063D30]/10 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[#063D30]"
              >
                Track Order
              </Link>
              <Link
                to="/contact"
                onClick={() => setMobileOpen(false)}
                className="py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[#063D30]"
              >
                Contact Concierge
              </Link>
            </nav>
          </aside>
        </div>
      )}
    </header>
  );
}
