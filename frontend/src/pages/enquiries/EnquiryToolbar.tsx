import { Columns, LayoutList, Search, X } from 'lucide-react';
import { PRIORITIES, SOURCES, STATUSES, DEFAULT_FILTERS, type Enquiry, type Filters } from './constants';

interface Props {
  filters: Filters;
  onChange: (f: Filters) => void;
  enquiries: Enquiry[];
  view: 'list' | 'board';
  onView: (v: 'list' | 'board') => void;
  dueOnly: boolean;
  onClearDue: () => void;
}

export default function EnquiryToolbar({ filters, onChange, enquiries, view, onView, dueOnly, onClearDue }: Props) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const count = (status: string) => (status ? enquiries.filter((e) => e.status === status).length : enquiries.length);
  const active = filters.search || filters.source || filters.priority || dueOnly;

  return (
    <div className="space-y-3">
      {/* Status tabs (list view only — the board already shows every status as a column) */}
      {view === 'list' && (
        <div className="flex gap-1 overflow-x-auto border-b border-gray-200 -mb-px" role="tablist">
          {[{ key: '', label: 'All', dot: '' }, ...STATUSES].map((s) => {
            const selected = filters.status === s.key;
            return (
              <button
                key={s.key || 'all'}
                role="tab"
                aria-selected={selected}
                onClick={() => set({ status: s.key })}
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  selected ? 'border-blue-600 text-blue-700' : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                {s.dot && <span className={`w-2 h-2 rounded-full ${s.dot}`} />}
                {s.label}
                <span className={`text-xs px-1.5 py-0.5 rounded-full ${selected ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>
                  {count(s.key)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-52">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="form-input pl-9"
            placeholder="Search name, phone, subject…"
            value={filters.search}
            onChange={(e) => set({ search: e.target.value })}
          />
        </div>

        <select className="form-input w-auto" value={filters.source} onChange={(e) => set({ source: e.target.value })} aria-label="Filter by source">
          <option value="">All sources</option>
          {SOURCES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>

        <select className="form-input w-auto" value={filters.priority} onChange={(e) => set({ priority: e.target.value })} aria-label="Filter by priority">
          <option value="">Any priority</option>
          {PRIORITIES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
        </select>

        {view === 'list' && (
          <select className="form-input w-auto" value={filters.sort} onChange={(e) => set({ sort: e.target.value })} aria-label="Sort">
            <option value="createdAt_desc">Newest first</option>
            <option value="createdAt_asc">Oldest first</option>
            <option value="followUp_asc">Follow-up date</option>
            <option value="priority_desc">Priority</option>
            <option value="name_asc">Name A–Z</option>
          </select>
        )}

        {active && (
          <button
            onClick={() => { onChange({ ...DEFAULT_FILTERS, status: filters.status, sort: filters.sort }); onClearDue(); }}
            className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 px-2 py-2"
          >
            <X size={14} /> Clear
          </button>
        )}

        <div className="flex rounded-lg border border-gray-200 overflow-hidden ml-auto bg-white">
          {([['list', LayoutList, 'List'], ['board', Columns, 'Board']] as const).map(([key, Icon, label]) => (
            <button
              key={key}
              onClick={() => onView(key)}
              aria-pressed={view === key}
              className={`px-3 py-2 text-sm flex items-center gap-1.5 transition-colors ${
                view === key ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
