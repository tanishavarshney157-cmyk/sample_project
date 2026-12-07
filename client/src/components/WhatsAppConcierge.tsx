import { MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';

export function WhatsAppConcierge({ whatsappNumber }: { whatsappNumber?: string }) {
  const cleaned = (whatsappNumber || import.meta.env.VITE_WHATSAPP_NUMBER || '').replace(/[^0-9]/g, '');

  if (cleaned) {
    return (
      <a
        href={`https://wa.me/${cleaned}?text=${encodeURIComponent('Hello VASTA Concierge, I would like assistance with your jewellery collection.')}`}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-2 border border-[#C9A45C]/60 bg-[#063D30] px-4 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[#FAF7EF] shadow-lg transition hover:bg-[#10251E]"
        aria-label="Chat with VASTA Concierge on WhatsApp"
      >
        <MessageCircle className="h-4 w-4 text-[#C9A45C]" />
        <span className="hidden sm:inline">Concierge</span>
      </a>
    );
  }

  return (
    <Link
      to="/contact?type=custom_jewellery"
      className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-2 border border-[#C9A45C]/60 bg-[#063D30] px-4 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[#FAF7EF] shadow-lg transition hover:bg-[#10251E]"
      aria-label="Contact VASTA Jewellery Concierge"
    >
      <MessageCircle className="h-4 w-4 text-[#C9A45C]" />
      <span className="hidden sm:inline">Concierge Enquiry</span>
    </Link>
  );
}
