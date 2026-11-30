import { CalendarClock } from 'lucide-react';
import { avatarClass, followUpState, initials, priorityMeta, statusMeta } from './constants';

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const dims = size === 'lg' ? 'w-14 h-14 text-lg' : size === 'sm' ? 'w-8 h-8 text-xs' : 'w-10 h-10 text-sm';
  return (
    <div className={`${dims} ${avatarClass(name)} rounded-full flex items-center justify-center font-semibold shrink-0`}>
      {initials(name)}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const m = statusMeta(status);
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ring-1 ring-inset ${m.badge}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
}

export function PriorityTag({ priority }: { priority: string }) {
  const m = priorityMeta(priority);
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${m.text}`}>
      <span className={`w-2 h-2 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
}

export function FollowUpChip({ date, status }: { date?: string | null; status: string }) {
  const f = followUpState(date, status);
  if (f.kind === 'none' && !date) return <span className="text-xs text-gray-300">—</span>;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md ${f.className}`}>
      <CalendarClock size={12} />
      {f.label}
    </span>
  );
}
