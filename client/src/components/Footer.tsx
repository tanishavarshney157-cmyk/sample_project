import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import { VastaLogo } from './VastaLogo';

export function Footer({ brandInfo }: { brandInfo?: Record<string, unknown> }) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const addToast = useAppStore((s) => s.addToast);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    try {
      await api.post('/newsletter/subscribe', { email: email.trim(), source: 'footer' });
      addToast('Thank you for joining the VASTA Private Preview List.', 'success');
      setEmail('');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Unable to subscribe right now.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const supportEmail = String(brandInfo?.supportEmail || 'concierge@vasta-demo.example');
  const address = String(
    brandInfo?.address || 'Configurable Showroom Address — Update in Admin CMS before Production'
  );

  return (
    <footer className="border-t border-[#C9A45C]/30 bg-[#10251E] text-[#FAF7EF]">
      <div className="mx-auto max-w-[1400px] px-6 py-16 md:px-10">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Brand & Newsletter */}
          <div className="lg:col-span-4">
            <VastaLogo variant="light" />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#E8D5AD]/80">
              Timeless Elegance. Eternal Brilliance. Luxury gold and diamond jewellery crafted for
              modern heirlooms across India and international destinations.
            </p>
            <form onSubmit={handleSubscribe} className="mt-6">
              <label
                htmlFor="footer-newsletter"
                className="block text-[11px] uppercase tracking-[0.2em] text-[#C9A45C]"
              >
                Private Atelier Previews
              </label>
              <div className="mt-2.5 flex border border-[#C9A45C]/40 bg-[#063D30]/40">
                <input
                  id="footer-newsletter"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="w-full bg-transparent px-4 py-2.5 text-xs text-white placeholder:text-[#E8D5AD]/50 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="shrink-0 bg-[#C9A45C] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#10251E] transition hover:bg-[#E8D5AD] disabled:opacity-60"
                >
                  {loading ? '...' : 'Join'}
                </button>
              </div>
            </form>
          </div>

          {/* Jewellery */}
          <div className="lg:col-span-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C9A45C]">
              Collections
            </h4>
            <ul className="mt-4 space-y-2.5 text-xs text-[#FAF7EF]/80">
              <li><Link to="/shop?category=gold" className="hover:text-[#E8D5AD]">Gold Jewellery</Link></li>
              <li><Link to="/shop?category=diamond" className="hover:text-[#E8D5AD]">Diamond Jewellery</Link></li>
              <li><Link to="/shop?collection=bridal-collection" className="hover:text-[#E8D5AD]">Bridal Vivaha</Link></li>
              <li><Link to="/shop?category=mens" className="hover:text-[#E8D5AD]">Men&apos;s Sovereign</Link></li>
              <li><Link to="/shop?category=mangalsutra" className="hover:text-[#E8D5AD]">Mangalsutra</Link></li>
              <li><Link to="/shop?newArrival=true" className="hover:text-[#E8D5AD]">New Arrivals</Link></li>
            </ul>
          </div>

          {/* Education & Guides */}
          <div className="lg:col-span-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C9A45C]">
              Atelier &amp; Guides
            </h4>
            <ul className="mt-4 space-y-2.5 text-xs text-[#FAF7EF]/80">
              <li><Link to="/about" className="hover:text-[#E8D5AD]">About VASTA &amp; Our Story</Link></li>
              <li><Link to="/craftsmanship" className="hover:text-[#E8D5AD]">Craftsmanship &amp; Quality</Link></li>
              <li><Link to="/certification" className="hover:text-[#E8D5AD]">Certification &amp; Hallmarking</Link></li>
              <li><Link to="/guides/ring-size" className="hover:text-[#E8D5AD]">Ring Size Guide</Link></li>
              <li><Link to="/guides/diamond-buying" className="hover:text-[#E8D5AD]">Diamond Buying Guide</Link></li>
              <li><Link to="/guides/gold-purity" className="hover:text-[#E8D5AD]">Gold Purity Guide</Link></li>
              <li><Link to="/guides/jewellery-care" className="hover:text-[#E8D5AD]">Jewellery Care Guide</Link></li>
              <li><Link to="/blog" className="hover:text-[#E8D5AD]">The VASTA Journal</Link></li>
            </ul>
          </div>

          {/* Client Care & Policies */}
          <div className="lg:col-span-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C9A45C]">
              Concierge &amp; Policies
            </h4>
            <ul className="mt-4 space-y-2.5 text-xs text-[#FAF7EF]/80">
              <li><Link to="/track-order" className="hover:text-[#E8D5AD]">Track Your Order</Link></li>
              <li><Link to="/international-orders" className="hover:text-[#E8D5AD]">International Orders</Link></li>
              <li><Link to="/contact" className="hover:text-[#E8D5AD]">Contact Concierge</Link></li>
              <li><Link to="/faq" className="hover:text-[#E8D5AD]">Frequently Asked Questions</Link></li>
              <li><Link to="/policies/shipping" className="hover:text-[#E8D5AD]">Shipping Policy (Draft)</Link></li>
              <li><Link to="/policies/returns" className="hover:text-[#E8D5AD]">Return &amp; Exchange (Draft)</Link></li>
              <li><Link to="/policies/cancellation" className="hover:text-[#E8D5AD]">Cancellation Policy (Draft)</Link></li>
              <li><Link to="/policies/privacy" className="hover:text-[#E8D5AD]">Privacy &amp; Terms (Draft)</Link></li>
            </ul>
            <p className="mt-4 text-[11px] text-[#E8D5AD]/65">{supportEmail}</p>
            <p className="mt-1 text-[11px] text-[#E8D5AD]/55">{address}</p>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[#C9A45C]/20 pt-8 text-[11px] text-[#E8D5AD]/70 md:flex-row md:items-center">
          <p>
            © {new Date().getFullYear()} VASTA Luxury Jewellery. Demonstration &amp; Staging Build —
            Sample product listings, rates, and draft policies shown pending business verification.
          </p>
          <div className="flex items-center gap-4">
            <Link to="/admin" className="text-[#C9A45C] hover:underline">
              Admin Portal
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
