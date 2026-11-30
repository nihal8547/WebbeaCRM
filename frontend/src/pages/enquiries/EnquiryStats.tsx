import { AlertCircle, Inbox, Percent, Users } from 'lucide-react';
import { OPEN_STATUSES, followUpState, type Enquiry } from './constants';

interface Props {
  enquiries: Enquiry[];
  dueOnly: boolean;
  onToggleDue: () => void;
}

export default function EnquiryStats({ enquiries, dueOnly, onToggleDue }: Props) {
  const open = enquiries.filter((e) => OPEN_STATUSES.includes(e.status)).length;
  const due = enquiries.filter((e) => ['overdue', 'today'].includes(followUpState(e.followUpDate, e.status).kind)).length;
  const converted = enquiries.filter((e) => e.status === 'converted').length;
  const rate = enquiries.length ? Math.round((converted / enquiries.length) * 100) : 0;

  const cards = [
    { label: 'Total enquiries', value: enquiries.length, icon: Inbox, tone: 'bg-slate-100 text-slate-600' },
    { label: 'Open leads', value: open, icon: Users, tone: 'bg-blue-50 text-blue-600' },
    { label: 'Converted', value: `${converted}`, sub: `${rate}% of all`, icon: Percent, tone: 'bg-emerald-50 text-emerald-600' },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map((c) => (
        <div key={c.label} className="card p-4 flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${c.tone}`}>
            <c.icon size={18} />
          </div>
          <div className="min-w-0">
            <p className="text-xl font-bold text-gray-900 leading-none">
              {c.value}
              {c.sub && <span className="ml-1.5 text-xs font-medium text-gray-400">{c.sub}</span>}
            </p>
            <p className="text-xs text-gray-500 mt-1">{c.label}</p>
          </div>
        </div>
      ))}

      {/* Follow-ups due is the action card: click to filter the list to what needs attention today */}
      <button
        onClick={onToggleDue}
        aria-pressed={dueOnly}
        className={`card p-4 flex items-center gap-3 text-left transition-colors ${
          dueOnly ? 'border-amber-300 bg-amber-50' : due > 0 ? 'hover:border-amber-200' : ''
        }`}
      >
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${due > 0 ? 'bg-amber-100 text-amber-600' : 'bg-gray-100 text-gray-400'}`}>
          <AlertCircle size={18} />
        </div>
        <div>
          <p className="text-xl font-bold text-gray-900 leading-none">{due}</p>
          <p className="text-xs text-gray-500 mt-1">{dueOnly ? 'Showing follow-ups due' : 'Follow-ups due'}</p>
        </div>
      </button>
    </div>
  );
}
