import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Avatar, FollowUpChip } from './Badges';
import { QuickActions } from './QuickActions';
import { STATUSES, priorityMeta, sourceLabel, type Enquiry, type EnquiryStatus } from './constants';

interface Props {
  rows: Enquiry[];
  onOpen: (e: Enquiry) => void;
  onMove: (e: Enquiry, to: EnquiryStatus) => void;
  onAdd: () => void;
}

/** Kanban board. Drag a card to another column to change its status (mobile: use the "Move to" select). */
export default function EnquiryBoard({ rows, onOpen, onMove, onAdd }: Props) {
  const [dragId, setDragId] = useState<number | null>(null);
  const [overCol, setOverCol] = useState<EnquiryStatus | null>(null);

  const drop = (to: EnquiryStatus) => {
    const e = rows.find((r) => r.id === dragId);
    setDragId(null);
    setOverCol(null);
    if (e && e.status !== to) onMove(e, to);
  };

  return (
    <div className="overflow-x-auto pb-4 -mx-1 px-1">
      <div className="flex gap-4 min-w-max">
        {STATUSES.map((col) => {
          const items = rows.filter((r) => r.status === col.key);
          const isOver = overCol === col.key && dragId !== null;
          return (
            <section
              key={col.key}
              aria-label={`${col.label} column`}
              onDragOver={(ev) => { ev.preventDefault(); setOverCol(col.key); }}
              onDragLeave={() => setOverCol((c) => (c === col.key ? null : c))}
              onDrop={() => drop(col.key)}
              className={`w-72 shrink-0 rounded-2xl p-2.5 transition-colors ${col.column} ${isOver ? 'ring-2 ring-blue-400' : ''}`}
            >
              <header className="flex items-center justify-between px-2 py-2">
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${col.dot}`} />
                  <h3 className="font-semibold text-sm text-gray-800">{col.label}</h3>
                  <span className="text-xs font-semibold text-gray-500 bg-white/80 px-2 py-0.5 rounded-full">{items.length}</span>
                </div>
                {col.key === 'new' && (
                  <button onClick={onAdd} aria-label="Add enquiry" className="w-6 h-6 rounded-md text-gray-500 hover:bg-white flex items-center justify-center">
                    <Plus size={15} />
                  </button>
                )}
              </header>

              <div className="space-y-2.5 min-h-24">
                {items.length === 0 && (
                  <p className="text-center text-xs text-gray-400 border border-dashed border-gray-300 rounded-xl py-8">
                    {isOver ? 'Drop here' : col.hint}
                  </p>
                )}
                {items.map((e) => (
                  <article
                    key={e.id}
                    draggable
                    onDragStart={() => setDragId(e.id)}
                    onDragEnd={() => { setDragId(null); setOverCol(null); }}
                    onClick={() => onOpen(e)}
                    className={`bg-white rounded-xl border border-gray-100 p-3 shadow-sm hover:shadow-md cursor-grab active:cursor-grabbing transition ${dragId === e.id ? 'opacity-40' : ''}`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Avatar name={e.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm text-gray-900 truncate">{e.name}</p>
                        <p className="text-xs text-gray-500 line-clamp-2">{e.subject}</p>
                      </div>
                      <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${priorityMeta(e.priority).dot}`} title={`${priorityMeta(e.priority).label} priority`} />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mt-3">
                      <FollowUpChip date={e.followUpDate} status={e.status} />
                      {e.source && <span className="text-[11px] text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md">{sourceLabel(e.source)}</span>}
                    </div>

                    <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-gray-50">
                      <QuickActions enquiry={e} />
                      <select
                        className="md:hidden text-xs border border-gray-200 rounded-md px-1.5 py-1 bg-gray-50"
                        value={e.status}
                        aria-label="Move to"
                        onClick={(ev) => ev.stopPropagation()}
                        onChange={(ev) => onMove(e, ev.target.value as EnquiryStatus)}
                      >
                        {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                      </select>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
