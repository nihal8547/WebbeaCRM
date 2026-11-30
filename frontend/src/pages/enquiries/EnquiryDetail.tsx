import { format, formatDistanceToNow } from 'date-fns';
import { Building2, Pencil, Trash2, UserCheck, UserPlus } from 'lucide-react';
import SlidePanel from '../../components/SlidePanel';
import { Avatar, FollowUpChip, PriorityTag, StatusBadge } from './Badges';
import { QuickActions } from './QuickActions';
import { STATUSES, sourceLabel, type Enquiry, type EnquiryStatus } from './constants';

interface Props {
  enquiry: Enquiry | null;
  onClose: () => void;
  onEdit: (e: Enquiry) => void;
  onDelete: (e: Enquiry) => void;
  onConvert: (e: Enquiry) => void;
  onStatus: (e: Enquiry, s: EnquiryStatus) => void;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-gray-400 uppercase tracking-wide">{label}</dt>
      <dd className="mt-1 text-sm text-gray-800">{children}</dd>
    </div>
  );
}

/** Read-only summary opened by clicking a row/card: everything about the lead plus the next action. */
export default function EnquiryDetail({ enquiry: e, onClose, onEdit, onDelete, onConvert, onStatus }: Props) {
  return (
    <SlidePanel open={!!e} onClose={onClose} title="Enquiry details" subtitle={e ? `#${e.id} · ${sourceLabel(e.source)}` : undefined} width="max-w-xl">
      {e && (
        <div className="flex flex-col h-full">
          <div className="p-6 space-y-6 flex-1">
            <div className="flex items-start gap-4">
              <Avatar name={e.name} size="lg" />
              <div className="min-w-0 flex-1">
                <h3 className="text-xl font-bold text-gray-900 truncate">{e.name}</h3>
                <p className="text-sm text-gray-500 mt-0.5">{e.subject}</p>
                <div className="flex items-center gap-3 mt-2">
                  <StatusBadge status={e.status} />
                  <PriorityTag priority={e.priority} />
                </div>
              </div>
            </div>

            <QuickActions enquiry={e} size="lg" />

            {/* Stage selector */}
            <div>
              <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-2">Stage</p>
              <div className="flex flex-wrap gap-1.5">
                {STATUSES.map((s) => {
                  const current = s.key === e.status;
                  return (
                    <button
                      key={s.key}
                      onClick={() => (s.key === 'converted' ? onConvert(e) : onStatus(e, s.key))}
                      disabled={current}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ring-1 ring-inset transition-colors ${
                        current ? s.badge : 'bg-white text-gray-500 ring-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-5 p-4 bg-gray-50 rounded-xl">
              <Field label="Phone">{e.phone}</Field>
              <Field label="Email">{e.email || <span className="text-gray-300">—</span>}</Field>
              <Field label="Follow-up"><FollowUpChip date={e.followUpDate} status={e.status} /></Field>
              <Field label="Received">
                <span title={format(new Date(e.createdAt), 'PPpp')}>{formatDistanceToNow(new Date(e.createdAt), { addSuffix: true })}</span>
              </Field>
              <Field label="Source">{sourceLabel(e.source)}</Field>
              <Field label="Client">
                {e.client ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                    <Building2 size={14} /> {e.client.name}
                  </span>
                ) : (
                  <span className="text-gray-400">Not a client yet</span>
                )}
              </Field>
            </dl>

            <div>
              <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-2">Message</p>
              <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                {e.description || <span className="text-gray-300">No description added.</span>}
              </p>
            </div>
          </div>

          <div className="p-4 border-t border-gray-100 bg-white flex items-center gap-2 shrink-0">
            {e.status === 'converted' ? (
              <span className="flex-1 inline-flex items-center gap-2 text-sm text-emerald-700 font-medium">
                <UserCheck size={16} /> Converted to client
              </span>
            ) : (
              <button onClick={() => onConvert(e)} className="btn-primary flex-1 py-2.5 flex items-center justify-center gap-2">
                <UserPlus size={16} /> Convert to client
              </button>
            )}
            <button onClick={() => onEdit(e)} className="btn-secondary py-2.5 flex items-center gap-2"><Pencil size={15} /> Edit</button>
            <button onClick={() => onDelete(e)} aria-label="Delete" className="btn-danger py-2.5"><Trash2 size={16} /></button>
          </div>
        </div>
      )}
    </SlidePanel>
  );
}
