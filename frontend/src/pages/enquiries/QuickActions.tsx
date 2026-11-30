import { Mail, MessageCircle, Phone } from 'lucide-react';
import { phoneDigits, type Enquiry } from './constants';

const base = 'inline-flex items-center justify-center rounded-lg transition-colors';

/** Call / WhatsApp / Email shortcuts. Clicks never bubble to the row that contains them. */
export function QuickActions({ enquiry, size = 'sm' }: { enquiry: Enquiry; size?: 'sm' | 'lg' }) {
  const box = size === 'lg' ? 'h-10 px-4 gap-2 text-sm font-medium' : 'w-8 h-8';
  const icon = size === 'lg' ? 16 : 15;
  const stop = (e: React.MouseEvent) => e.stopPropagation();
  const digits = phoneDigits(enquiry.phone);

  return (
    <div className="flex items-center gap-1.5" onClick={stop}>
      <a href={`tel:${enquiry.phone}`} title="Call" aria-label="Call" className={`${base} ${box} bg-blue-50 text-blue-600 hover:bg-blue-100`}>
        <Phone size={icon} />
        {size === 'lg' && 'Call'}
      </a>
      {digits && (
        <a href={`https://wa.me/${digits}`} target="_blank" rel="noreferrer" title="WhatsApp" aria-label="WhatsApp" className={`${base} ${box} bg-emerald-50 text-emerald-600 hover:bg-emerald-100`}>
          <MessageCircle size={icon} />
          {size === 'lg' && 'WhatsApp'}
        </a>
      )}
      {enquiry.email && (
        <a href={`mailto:${enquiry.email}`} title="Email" aria-label="Email" className={`${base} ${box} bg-gray-100 text-gray-600 hover:bg-gray-200`}>
          <Mail size={icon} />
          {size === 'lg' && 'Email'}
        </a>
      )}
    </div>
  );
}
