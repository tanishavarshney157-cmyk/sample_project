import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-[#10251E]/65">
      <Link to="/" className="hover:text-[#063D30]">
        Home
      </Link>
      {items.map((item, idx) => (
        <span key={idx} className="inline-flex items-center gap-1.5">
          <ChevronRight className="h-3 w-3 text-[#C9A45C]" />
          {item.to ? (
            <Link to={item.to} className="hover:text-[#063D30]">
              {item.label}
            </Link>
          ) : (
            <span className="font-medium text-[#063D30]">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
