import { differenceInCalendarDays, format } from 'date-fns';

export type EnquiryStatus = 'new' | 'contacted' | 'qualified' | 'converted' | 'lost';
export type Priority = 'low' | 'medium' | 'high';

export interface Enquiry {
  id: number;
  clientId: number | null;
  client?: { id: number; name: string; company?: string | null } | null;
  name: string;
  email?: string | null;
  phone: string;
  subject: string;
  description?: string | null;
  source?: string | null;
  status: EnquiryStatus;
  priority: Priority;
  followUpDate?: string | null;
  createdAt: string;
  updatedAt: string;
}

export const STATUSES: {
  key: EnquiryStatus;
  label: string;
  dot: string;
  badge: string;
  column: string;
  hint: string;
}[] = [
  { key: 'new', label: 'New', dot: 'bg-violet-500', badge: 'bg-violet-50 text-violet-700 ring-violet-200', column: 'bg-violet-50/60', hint: 'Fresh leads to respond to' },
  { key: 'contacted', label: 'Contacted', dot: 'bg-blue-500', badge: 'bg-blue-50 text-blue-700 ring-blue-200', column: 'bg-blue-50/60', hint: 'We have reached out' },
  { key: 'qualified', label: 'Qualified', dot: 'bg-cyan-500', badge: 'bg-cyan-50 text-cyan-700 ring-cyan-200', column: 'bg-cyan-50/60', hint: 'Real need and budget' },
  { key: 'converted', label: 'Converted', dot: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200', column: 'bg-emerald-50/60', hint: 'Became a client' },
  { key: 'lost', label: 'Lost', dot: 'bg-rose-400', badge: 'bg-rose-50 text-rose-700 ring-rose-200', column: 'bg-rose-50/60', hint: 'Did not go ahead' },
];

export const OPEN_STATUSES: EnquiryStatus[] = ['new', 'contacted', 'qualified'];

export const statusMeta = (s: string) => STATUSES.find((x) => x.key === s) ?? STATUSES[0];

export const PRIORITIES: { key: Priority; label: string; dot: string; text: string }[] = [
  { key: 'high', label: 'High', dot: 'bg-rose-500', text: 'text-rose-600' },
  { key: 'medium', label: 'Medium', dot: 'bg-amber-400', text: 'text-amber-600' },
  { key: 'low', label: 'Low', dot: 'bg-slate-300', text: 'text-slate-500' },
];

export const priorityMeta = (p: string) => PRIORITIES.find((x) => x.key === p) ?? PRIORITIES[1];

export const SOURCES: { value: string; label: string }[] = [
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'phone', label: 'Phone call' },
  { value: 'website', label: 'Website' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'twitter', label: 'Twitter / X' },
  { value: 'google_ads', label: 'Google Ads' },
  { value: 'email', label: 'Email' },
  { value: 'referral', label: 'Referral' },
  { value: 'walk_in', label: 'Walk in' },
  { value: 'n8n', label: 'Automation (n8n)' },
];

export const sourceLabel = (v?: string | null) =>
  !v ? '—' : SOURCES.find((s) => s.value === v)?.label ?? v.replace(/_/g, ' ');

export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || '?';

/** Palette is picked from the name so the same lead always gets the same avatar colour. */
const AVATARS = ['bg-blue-100 text-blue-700', 'bg-violet-100 text-violet-700', 'bg-emerald-100 text-emerald-700', 'bg-amber-100 text-amber-700', 'bg-rose-100 text-rose-700', 'bg-cyan-100 text-cyan-700'];
export const avatarClass = (name: string) => AVATARS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATARS.length];

export const phoneDigits = (phone: string) => phone.replace(/[^0-9]/g, '');

export type FollowUpKind = 'none' | 'overdue' | 'today' | 'soon' | 'later';

export interface FollowUpState {
  kind: FollowUpKind;
  label: string;
  className: string;
}

/** Follow-ups only matter while a lead is still open. */
export function followUpState(date: string | null | undefined, status: string): FollowUpState {
  if (!date) return { kind: 'none', label: 'Not set', className: 'text-gray-400' };
  const d = new Date(date);
  const nice = format(d, 'd MMM');
  if (!OPEN_STATUSES.includes(status as EnquiryStatus)) {
    return { kind: 'none', label: nice, className: 'text-gray-400' };
  }
  const diff = differenceInCalendarDays(d, new Date());
  if (diff < 0) return { kind: 'overdue', label: `${nice} · ${-diff}d overdue`, className: 'text-rose-600 bg-rose-50' };
  if (diff === 0) return { kind: 'today', label: 'Today', className: 'text-amber-700 bg-amber-50' };
  if (diff <= 3) return { kind: 'soon', label: `${nice} · in ${diff}d`, className: 'text-blue-700 bg-blue-50' };
  return { kind: 'later', label: nice, className: 'text-gray-600 bg-gray-50' };
}

export interface Filters {
  search: string;
  status: string; // '' = all
  source: string;
  priority: string;
  sort: string;
}

export const DEFAULT_FILTERS: Filters = { search: '', status: '', source: '', priority: '', sort: 'createdAt_desc' };
