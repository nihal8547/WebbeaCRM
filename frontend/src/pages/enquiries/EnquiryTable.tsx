import { formatDistanceToNow } from 'date-fns';
import { Pencil, Trash2, UserCheck, UserPlus } from 'lucide-react';
import { Avatar, FollowUpChip, PriorityTag, StatusBadge } from './Badges';
import { QuickActions } from './QuickActions';
import { STATUSES, sourceLabel, type Enquiry, type EnquiryStatus } from './constants';

interface Props {
  rows: Enquiry[];
  onOpen: (e: Enquiry) => void;
  onEdit: (e: Enquiry) => void;
  onDelete: (e: Enquiry) => void;
  onConvert: (e: Enquiry) => void;
  onStatus: (e: Enquiry, s: EnquiryStatus) => void;
}

const stop = (e: React.SyntheticEvent) => e.stopPropagation();

function RowActions({ e, onEdit, onDelete, onConvert }: Pick<Props, 'onEdit' | 'onDelete' | 'onConvert'> & { e: Enquiry }) {
  return (
    <div className="flex items-center justify-end gap-1" onClick={stop}>
      {e.status === 'converted' ? (
        <span className="inline-flex items-center gap-1 text-xs text-emerald-600 px-2" title="Already a client">
          <UserCheck size={14} /> Client
        </span>
      ) : (
        <button onClick={() => onConvert(e)} title="Convert to client" aria-label="Convert to client" className="w-8 h-8 rounded-lg text-emerald-600 hover:bg-emerald-50 flex items-center justify-center">
          <UserPlus size={15} />
        </button>
      )}
      <button onClick={() => onEdit(e)} title="Edit" aria-label="Edit" className="w-8 h-8 rounded-lg text-gray-500 hover:bg-gray-100 flex items-center justify-center">
        <Pencil size={15} />
      </button>
      <button onClick={() => onDelete(e)} title="Delete" aria-label="Delete" className="w-8 h-8 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center">
        <Trash2 size={15} />
      </button>
    </div>
  );
}

export default function EnquiryTable({ rows, onOpen, onEdit, onDelete, onConvert, onStatus }: Props) {
  return (
    <>
      {/* Desktop table */}
      <div className="card p-0 overflow-hidden hidden md:block">
        <table className="w-full">
          <thead>
            <tr>
              <th className="table-header">Lead</th>
              <th className="table-header">Contact</th>
              <th className="table-header">Source</th>
              <th className="table-header">Priority</th>
              <th className="table-header">Follow-up</th>
              <th className="table-header">Status</th>
              <th className="table-header text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id} onClick={() => onOpen(e)} className="hover:bg-blue-50/40 cursor-pointer group">
                <td className="table-cell">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={e.name} />
                    <div className="min-w-0">
                      <p className="font-medium text-gray-900 truncate">{e.name}</p>
                      <p className="text-xs text-gray-500 truncate max-w-56">{e.subject}</p>
                      <p className="text-[11px] text-gray-400 mt-0.5">{formatDistanceToNow(new Date(e.createdAt), { addSuffix: true })}</p>
                    </div>
                  </div>
                </td>
                <td className="table-cell">
                  <p className="text-sm text-gray-700">{e.phone}</p>
                  {e.email && <p className="text-xs text-gray-400 truncate max-w-44">{e.email}</p>}
                  <div className="mt-1.5"><QuickActions enquiry={e} /></div>
                </td>
                <td className="table-cell text-sm text-gray-600">{sourceLabel(e.source)}</td>
                <td className="table-cell"><PriorityTag priority={e.priority} /></td>
                <td className="table-cell"><FollowUpChip date={e.followUpDate} status={e.status} /></td>
                <td className="table-cell" onClick={stop}>
                  <StatusSelect enquiry={e} onStatus={onStatus} />
                </td>
                <td className="table-cell"><RowActions e={e} onEdit={onEdit} onDelete={onDelete} onConvert={onConvert} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden space-y-3">
        {rows.map((e) => (
          <div key={e.id} onClick={() => onOpen(e)} className="card p-4 space-y-3 active:bg-gray-50">
            <div className="flex items-start gap-3">
              <Avatar name={e.name} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-gray-900 truncate">{e.name}</p>
                <p className="text-sm text-gray-500 truncate">{e.subject}</p>
              </div>
              <StatusBadge status={e.status} />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <PriorityTag priority={e.priority} />
              <FollowUpChip date={e.followUpDate} status={e.status} />
              <span className="text-xs text-gray-400">{sourceLabel(e.source)}</span>
            </div>
            <div className="flex items-center justify-between">
              <QuickActions enquiry={e} />
              <RowActions e={e} onEdit={onEdit} onDelete={onDelete} onConvert={onConvert} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/** A select that looks like the status badge, so changing status is one click. */
function StatusSelect({ enquiry, onStatus }: { enquiry: Enquiry; onStatus: Props['onStatus'] }) {
  const meta = STATUSES.find((s) => s.key === enquiry.status) ?? STATUSES[0];
  return (
    <select
      value={enquiry.status}
      aria-label={`Status for ${enquiry.name}`}
      onChange={(ev) => onStatus(enquiry, ev.target.value as EnquiryStatus)}
      className={`text-xs font-medium pl-2.5 pr-6 py-1 rounded-full ring-1 ring-inset cursor-pointer focus:outline-none focus:ring-2 ${meta.badge}`}
    >
      {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
    </select>
  );
}
