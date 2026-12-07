import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { api } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import type { Product } from '../types';
import { formatMoneyMinor } from '../utils/currency';

export function SearchOverlay() {
  const navigate = useNavigate();
  const open = useAppStore((s) => s.searchOpen);
  const setOpen = useAppStore((s) => s.setSearchOpen);
  const currency = useAppStore((s) => s.currency);
  const currencyRates = useAppStore((s) => s.currencyRates);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [popular, setPopular] = useState<string[]>([
    'Solitaire Ring',
    '22K Gold Necklace',
    'Diamond Earrings',
    'Mangalsutra',
    'Men Chain',
  ]);
  const [recent, setRecent] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('vasta_recent_searches') || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(async () => {
      try {
        const res = await api.get<{
          data: { results: Product[]; popularSearches: string[] };
        }>(`/search?q=${encodeURIComponent(query)}`);
        setResults(res.data.results || []);
        if (res.data.popularSearches?.length) setPopular(res.data.popularSearches);
      } catch {
        setResults([]);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [query, open]);

  if (!open) return null;

  const commitSearch = (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    const updated = [clean, ...recent.filter((r) => r !== clean)].slice(0, 5);
    setRecent(updated);
    localStorage.setItem('vasta_recent_searches', JSON.stringify(updated));
    setOpen(false);
    navigate(`/shop?search=${encodeURIComponent(clean)}`);
  };

  return (
    <div className="fixed inset-0 z-[85] flex flex-col bg-[#FAF7EF]/98 backdrop-blur-md">
      <div className="mx-auto w-full max-w-4xl px-6 py-8">
        <div className="flex items-center justify-between border-b border-[#063D30]/25 pb-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              commitSearch(query);
            }}
            className="flex flex-1 items-center gap-3"
          >
            <Search className="h-5 w-5 text-[#C9A45C]" />
            <input
              autoFocus
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search rings, 22K gold, diamonds, SKU, bridal..."
              className="w-full bg-transparent font-display text-2xl text-[#063D30] placeholder:text-[#10251E]/40 focus:outline-none"
            />
          </form>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close search"
            className="p-2 text-[#063D30]"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-4 space-y-6">
            {recent.length > 0 && (
              <div>
                <h4 className="text-[11px] uppercase tracking-[0.2em] text-[#C9A45C]">
                  Recent Searches
                </h4>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {recent.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => commitSearch(r)}
                      className="border border-[#063D30]/20 bg-white px-3 py-1 text-xs text-[#10251E] hover:border-[#C9A45C]"
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div>
              <h4 className="text-[11px] uppercase tracking-[0.2em] text-[#C9A45C]">
                Popular Searches
              </h4>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {popular.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => commitSearch(p)}
                    className="border border-[#063D30]/20 bg-white px-3 py-1 text-xs text-[#10251E] hover:border-[#C9A45C]"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="md:col-span-8">
            <h4 className="text-[11px] uppercase tracking-[0.2em] text-[#C9A45C]">
              {query.trim() ? `Matches (${results.length})` : 'Type to search VASTA'}
            </h4>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {results.slice(0, 6).map((item) => (
                <Link
                  key={item._id}
                  to={`/product/${item.slug}`}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 border border-[#063D30]/12 bg-white p-2.5 hover:border-[#C9A45C]"
                >
                  <img
                    src={item.images[0]?.url}
                    alt={item.name}
                    className="h-14 w-14 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-base font-medium text-[#10251E]">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#063D30]">
                      {formatMoneyMinor(item.basePriceMinor, currency, currencyRates)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
