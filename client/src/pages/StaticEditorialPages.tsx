import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ShieldAlert } from 'lucide-react';
import { api } from '../services/api';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { PageMeta } from '../components/PageMeta';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-6 py-12 md:px-10">
      <PageMeta title="About VASTA & Our Story | VASTA" canonicalPath="/about" />
      <Breadcrumbs items={[{ label: 'About VASTA' }]} />
      <p className="text-[11px] uppercase tracking-[0.26em] text-[#C9A45C]">The House of VASTA</p>
      <h1 className="mt-2 font-display text-5xl text-[#063D30]">
        Timeless Elegance. Eternal Brilliance.
      </h1>
      <p className="mt-6 text-base leading-relaxed text-[#10251E]/85">
        VASTA is conceived as a modern luxury gold and diamond house bridging royal Indian heritage
        with contemporary international proportions. Every creation is engineered for balanced
        wearability, luminous stone placement, and transparent price disclosure.
      </p>
      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="border border-[#063D30]/15 bg-white p-7">
          <h2 className="font-display text-2xl text-[#063D30]">Our Story</h2>
          <p className="mt-3 text-sm leading-relaxed text-[#10251E]/75">
            Born from a vision to make heirloom-grade 22K gold and precision-cut 18K diamond
            jewellery transparent and interactive online, VASTA pairs real-time 3D inspection with
            itemized material pricing.
          </p>
        </div>
        <div className="border border-[#063D30]/15 bg-white p-7">
          <h2 className="font-display text-2xl text-[#063D30]">Our Craftsmanship</h2>
          <p className="mt-3 text-sm leading-relaxed text-[#10251E]/75">
            From sculptural temple chokers to cathedral solitaire rings, each silhouette undergoes
            multi-stage metallurgical finishing and prong tension checks.{' '}
            <Link to="/craftsmanship" className="text-[#063D30] underline">
              Explore Craftsmanship →
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export function CraftsmanshipPage() {
  return (
    <div className="mx-auto max-w-5xl px-6 py-12 md:px-10">
      <PageMeta title="Our Craftsmanship | VASTA" canonicalPath="/craftsmanship" />
      <Breadcrumbs items={[{ label: 'Our Craftsmanship' }]} />
      <h1 className="font-display text-5xl text-[#063D30]">Atelier Craftsmanship</h1>
      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
        {[
          { title: 'Alloy Purity & Balance', body: '22K (91.6%) gold for rich warm ceremonial pieces and 18K (75%) alloys engineered for secure diamond settings.' },
          { title: 'Optical Diamond Proportions', body: 'Facet geometry chosen for crisp light return, symmetry, and balanced pavilion depth.' },
          { title: 'Interactive 3D Review', body: 'Digital CAD and WebGL inspection allow patrons to examine proportions before ordering.' },
        ].map((c) => (
          <div key={c.title} className="border border-[#063D30]/15 bg-white p-6">
            <h2 className="font-display text-2xl text-[#063D30]">{c.title}</h2>
            <p className="mt-2 text-xs leading-relaxed text-[#10251E]/75">{c.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CertificationPage() {
  return (
    <div className="mx-auto max-w-4xl px-6 py-12 md:px-10">
      <PageMeta title="Certification & Hallmarking | VASTA" canonicalPath="/certification" />
      <Breadcrumbs items={[{ label: 'Certification & Hallmarking' }]} />
      <h1 className="font-display text-5xl text-[#063D30]">Certification &amp; Authenticity</h1>
      <div className="mt-6 flex items-start gap-3 border border-[#C9A45C] bg-white p-6 text-sm">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#C9A45C]" />
        <div>
          <p className="font-semibold text-[#063D30]">Transparency Commitment</p>
          <p className="mt-1 text-xs leading-relaxed text-[#10251E]/80">
            VASTA never publishes fabricated hallmark HUID codes or invented gemological report
            numbers. On this demonstration platform, sample items carry a clear demonstration
            notice until verified commercial inventory is connected by the business owner.
          </p>
        </div>
      </div>
    </div>
  );
}

export function GuidePage({ kind }: { kind: 'ring-size' | 'diamond-buying' | 'gold-purity' | 'jewellery-care' }) {
  const titles: Record<typeof kind, string> = {
    'ring-size': 'Ring Size & Bangle Sizing Guide',
    'diamond-buying': 'Diamond Buying Guide',
    'gold-purity': 'Gold Purity Guide (14K, 18K, 22K & 24K)',
    'jewellery-care': 'Jewellery Care & Preservation Guide',
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-12 md:px-10">
      <PageMeta title={`${titles[kind]} | VASTA`} />
      <Breadcrumbs items={[{ label: titles[kind] }]} />
      <h1 className="font-display text-5xl text-[#063D30]">{titles[kind]}</h1>

      {kind === 'ring-size' && (
        <div className="mt-6 border border-[#063D30]/15 bg-white p-6 text-xs">
          <p className="mb-4 text-sm text-[#10251E]/80">
            Measure the inner diameter of a well-fitting ring in millimetres to find your VASTA
            Indian ring size:
          </p>
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#063D30]/20 text-[#063D30]">
                <th className="py-2">Indian Size</th>
                <th className="py-2">Inner Diameter (mm)</th>
                <th className="py-2">Circumference (mm)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#063D30]/10">
              {[
                ['10', '15.9 mm', '50.0 mm'],
                ['12', '16.5 mm', '51.9 mm'],
                ['14', '17.2 mm', '54.0 mm'],
                ['16', '17.8 mm', '55.9 mm'],
                ['18', '18.5 mm', '58.1 mm'],
                ['20', '19.1 mm', '60.0 mm'],
              ].map((r) => (
                <tr key={r[0]}>
                  <td className="py-2 font-medium">{r[0]}</td>
                  <td className="py-2">{r[1]}</td>
                  <td className="py-2">{r[2]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {kind === 'gold-purity' && (
        <div className="mt-6 space-y-4 border border-[#063D30]/15 bg-white p-6 text-sm text-[#10251E]/80">
          <p><strong>24K (99.9%):</strong> Pure gold, ideal for commemorative coins and bullion.</p>
          <p><strong>22K (91.6%):</strong> Traditional royal warmth suited for necklaces, bangles, chains, and mangalsutras.</p>
          <p><strong>18K (75.0%):</strong> Optimal strength and durability for solitaire and fine diamond settings.</p>
          <p><strong>14K (58.5%):</strong> Lightweight everyday diamond jewellery with high scratch resistance.</p>
        </div>
      )}

      {kind === 'diamond-buying' && (
        <div className="mt-6 space-y-4 border border-[#063D30]/15 bg-white p-6 text-sm text-[#10251E]/80">
          <p><strong>Cut:</strong> Governs fire and brilliance — Ideal and Excellent cuts maximize light return.</p>
          <p><strong>Color:</strong> Graded D (colourless) through Z; VASTA selects D–GH grades for crisp brilliance.</p>
          <p><strong>Clarity:</strong> IF, VVS1, VVS2, and VS1 indicate minimal to microscopic natural inclusions.</p>
          <p><strong>Carat:</strong> Measures weight (1.00 ct = 0.20 grams).</p>
        </div>
      )}

      {kind === 'jewellery-care' && (
        <div className="mt-6 space-y-3 border border-[#063D30]/15 bg-white p-6 text-sm text-[#10251E]/80">
          <p>• Put jewellery on last after perfumes, hairsprays, and skincare.</p>
          <p>• Store pieces individually in soft velvet compartments to avoid metal-on-stone scratches.</p>
          <p>• Clean gently using lukewarm water, mild neutral soap, and a soft lint-free cloth.</p>
        </div>
      )}
    </div>
  );
}

export function PolicyPage({ policyKey }: { policyKey: 'shippingPolicy' | 'returnPolicy' | 'cancellationPolicy' | 'privacyPolicy' | 'termsConditions' }) {
  const { data } = useQuery({
    queryKey: ['site-content'],
    queryFn: () =>
      api.get<{
        data: { settings: { policies_draft?: Record<string, string> } };
      }>('/content/site'),
  });

  const titles: Record<typeof policyKey, string> = {
    shippingPolicy: 'Shipping & Delivery Policy',
    returnPolicy: 'Return & Exchange Policy',
    cancellationPolicy: 'Cancellation Policy',
    privacyPolicy: 'Privacy Policy',
    termsConditions: 'Terms & Conditions',
  };

  const policies = data?.data?.settings?.policies_draft;

  return (
    <div className="mx-auto max-w-4xl px-6 py-12 md:px-10">
      <PageMeta title={`${titles[policyKey]} | VASTA`} />
      <Breadcrumbs items={[{ label: titles[policyKey] }]} />
      <h1 className="font-display text-4xl text-[#063D30]">{titles[policyKey]}</h1>
      <div className="mt-4 border border-amber-400/50 bg-amber-50 p-4 text-xs text-amber-900">
        {policies?.notice ||
          'DRAFT POLICY CONTENT — Requires legal and business-owner review & approval prior to commercial launch.'}
      </div>
      <div className="mt-6 border border-[#063D30]/15 bg-white p-8 text-sm leading-relaxed text-[#10251E]/85">
        {policies?.[policyKey] || 'Configurable policy draft available in Admin CMS.'}
      </div>
    </div>
  );
}

export function FaqPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const faqs = [
    {
      q: 'What payment methods are accepted on VASTA?',
      a: 'VASTA currently supports Cash on Delivery (COD) for explicitly configured serviceable zones and eligible order values.',
    },
    {
      q: 'Are international orders supported?',
      a: 'International patrons can browse in INR, USD, GBP, EUR, or AED. Direct COD checkout is limited to explicitly enabled zones (e.g., UAE up to regional thresholds); all other international destinations can submit an International Concierge Enquiry.',
    },
    {
      q: 'How are gold and diamond prices calculated?',
      a: 'For calculated-price pieces, the backend computes final pricing from active metal rates per gram, net weight, stone value, making charges, applicable discounts, and statutory GST.',
    },
    {
      q: 'Can I inspect jewellery in 3D before ordering?',
      a: 'Yes. Supported pieces include an interactive 3D Viewer allowing 360-degree rotation, zoom, and metal colour switching.',
    },
  ];

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <PageMeta title="Frequently Asked Questions | VASTA" canonicalPath="/faq" />
      <Breadcrumbs items={[{ label: 'FAQ' }]} />
      <h1 className="font-display text-4xl text-[#063D30]">Frequently Asked Questions</h1>
      <div className="mt-8 space-y-3">
        {faqs.map((item, idx) => (
          <div key={idx} className="border border-[#063D30]/15 bg-white">
            <button
              type="button"
              onClick={() => setOpenIdx(openIdx === idx ? null : idx)}
              className="flex w-full items-center justify-between p-5 text-left font-display text-xl text-[#063D30]"
            >
              <span>{item.q}</span>
              <ChevronDown className={`h-4 w-4 transition ${openIdx === idx ? 'rotate-180' : ''}`} />
            </button>
            {openIdx === idx && (
              <div className="border-t border-[#063D30]/10 px-5 py-4 text-xs leading-relaxed text-[#10251E]/80">
                {item.a}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function BlogListPage() {
  const { data } = useQuery({
    queryKey: ['blogs'],
    queryFn: () =>
      api.get<{
        data: { _id: string; title: string; slug: string; excerpt: string; coverImage: string; category: string; readTimeMinutes: number }[];
      }>('/content/blogs'),
  });

  return (
    <div className="mx-auto max-w-[1300px] px-6 py-12 md:px-10">
      <PageMeta title="The VASTA Journal | VASTA" canonicalPath="/blog" />
      <Breadcrumbs items={[{ label: 'Journal' }]} />
      <h1 className="font-display text-5xl text-[#063D30]">The VASTA Journal</h1>
      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
        {(data?.data || []).map((post) => (
          <Link key={post._id} to={`/blog/${post.slug}`} className="border border-[#063D30]/15 bg-white">
            <img src={post.coverImage} alt={post.title} className="aspect-[16/10] w-full object-cover" />
            <div className="p-6">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#C9A45C]">
                {post.category} • {post.readTimeMinutes} min read
              </p>
              <h2 className="mt-2 font-display text-2xl text-[#063D30]">{post.title}</h2>
              <p className="mt-2 text-xs text-[#10251E]/75">{post.excerpt}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function BlogDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data } = useQuery({
    queryKey: ['blog', slug],
    queryFn: () =>
      api.get<{
        data: { title: string; category: string; content: string; coverImage: string; authorName: string; readTimeMinutes: number };
      }>(`/content/blogs/${slug}`),
  });
  const post = data?.data;
  if (!post) return <div className="p-16 text-center text-sm">Loading article...</div>;

  return (
    <article className="mx-auto max-w-3xl px-6 py-12">
      <PageMeta title={`${post.title} | VASTA Journal`} />
      <Breadcrumbs items={[{ label: 'Journal', to: '/blog' }, { label: post.title }]} />
      <p className="text-[11px] uppercase tracking-[0.22em] text-[#C9A45C]">
        {post.category} • {post.readTimeMinutes} min read
      </p>
      <h1 className="mt-2 font-display text-4xl text-[#063D30] sm:text-5xl">{post.title}</h1>
      <p className="mt-2 text-xs text-[#10251E]/60">By {post.authorName}</p>
      <img src={post.coverImage} alt={post.title} className="my-8 max-h-96 w-full object-cover" />
      <div className="space-y-4 text-base leading-relaxed text-[#10251E]/85">{post.content}</div>
    </article>
  );
}

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <PageMeta title="404 — Page Not Found | VASTA" noIndex />
      <p className="text-xs uppercase tracking-[0.26em] text-[#C9A45C]">404</p>
      <h1 className="mt-2 font-display text-5xl text-[#063D30]">Page Not Found</h1>
      <p className="mt-3 text-sm text-[#10251E]/70">
        The atelier page you requested could not be located.
      </p>
      <Link
        to="/"
        className="mt-7 inline-block bg-[#063D30] px-7 py-3 text-xs uppercase tracking-[0.2em] text-white"
      >
        Return Home
      </Link>
    </div>
  );
}

export function MaintenancePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#063D30] px-6 text-center text-[#FAF7EF]">
      <p className="text-xs uppercase tracking-[0.28em] text-[#C9A45C]">VASTA Atelier</p>
      <h1 className="mt-3 font-display text-5xl text-white">Scheduled Maintenance</h1>
      <p className="mt-4 max-w-md text-sm text-[#E8D5AD]/85">
        Our online showroom is undergoing curation and metallurgical updates. We will return
        shortly.
      </p>
    </div>
  );
}
