import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Inbox, Plus, SearchX } from 'lucide-react';
import api from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import EnquiryStats from './enquiries/EnquiryStats';
import EnquiryToolbar from './enquiries/EnquiryToolbar';
import EnquiryTable from './enquiries/EnquiryTable';
import EnquiryBoard from './enquiries/EnquiryBoard';
import EnquiryDetail from './enquiries/EnquiryDetail';
import EnquiryForm from './enquiries/EnquiryForm';
import { DEFAULT_FILTERS, followUpState, type Enquiry, type EnquiryStatus, type Filters } from './enquiries/constants';

const KEY = ['enquiries'];
const PRIORITY_RANK: Record<string, number> = { high: 0, medium: 1, low: 2 };

function readView(): 'list' | 'board' {
  try { return localStorage.getItem('enquiries.view') === 'board' ? 'board' : 'list'; } catch { return 'list'; }
}

const errMsg = (e: any, fallback: string) => e?.response?.data?.message || fallback;

export default function Enquiries() {
  const qc = useQueryClient();
  const { can } = useAuth();
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [dueOnly, setDueOnly] = useState(false);
  const [view, setViewState] = useState<'list' | 'board'>(readView);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Enquiry | null>(null);

  const setView = (v: 'list' | 'board') => {
    setViewState(v);
    try { localStorage.setItem('enquiries.view', v); } catch { /* storage unavailable */ }
  };

  const { data: enquiries = [], isLoading, isError, refetch } = useQuery<Enquiry[]>({
    queryKey: KEY,
    queryFn: () => api.get('/enquiries').then((r) => r.data),
  });

  // Clients are only a convenience for the "link to client" dropdown
  const { data: clients = [] } = useQuery<any[]>({
    queryKey: ['clients'],
    queryFn: () => api.get('/clients').then((r) => r.data),
    enabled: can('clients:view'),
  });

  const selected = useMemo(() => enquiries.find((e) => e.id === selectedId) ?? null, [enquiries, selectedId]);

  const closeForm = () => { setFormOpen(false); setEditing(null); };

  const save = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      editing ? api.put(`/enquiries/${editing.id}`, payload) : api.post('/enquiries', payload),
    onSuccess: () => { qc.invalidateQueries({ queryKey: KEY }); toast.success(editing ? 'Enquiry updated' : 'Enquiry added'); closeForm(); },
    onError: (e) => toast.error(errMsg(e, 'Failed to save enquiry')),
  });

  const del = useMutation({
    mutationFn: (id: number) => api.delete(`/enquiries/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: KEY }); setSelectedId(null); toast.success('Enquiry deleted'); },
    onError: (e) => toast.error(errMsg(e, 'Failed to delete')),
  });

  const convert = useMutation({
    mutationFn: (id: number) => api.post(`/enquiries/${id}/convert`).then((r) => r.data as Enquiry),
    onSuccess: (enq) => {
      qc.invalidateQueries({ queryKey: KEY });
      qc.invalidateQueries({ queryKey: ['clients'] });
      toast.success(`${enq.client?.name ?? 'Lead'} is now a client`);
    },
    onError: (e) => toast.error(errMsg(e, 'Failed to convert')),
  });

  // Optimistic: the card/row moves instantly and rolls back if the server refuses
  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: number; status: EnquiryStatus }) => api.put(`/enquiries/${id}`, { status }),
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: KEY });
      const prev = qc.getQueryData<Enquiry[]>(KEY);
      qc.setQueryData<Enquiry[]>(KEY, (old = []) => old.map((e) => (e.id === id ? { ...e, status } : e)));
      return { prev };
    },
    onError: (e, _v, ctx) => { if (ctx?.prev) qc.setQueryData(KEY, ctx.prev); toast.error(errMsg(e, 'Failed to update status')); },
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });

  const askConvert = (e: Enquiry) => { if (confirm(`Convert "${e.name}" into a client?`)) convert.mutate(e.id); };
  const askDelete = (e: Enquiry) => { if (confirm(`Delete the enquiry from "${e.name}"? This cannot be undone.`)) del.mutate(e.id); };
  // "Converted" must create the client record, so it goes through the convert endpoint rather than a plain status change
  const changeStatus = (e: Enquiry, status: EnquiryStatus) => (status === 'converted' ? askConvert(e) : updateStatus.mutate({ id: e.id, status }));
  const openAdd = () => { setEditing(null); setFormOpen(true); };
  const openEdit = (e: Enquiry) => { setEditing(e); setFormOpen(true); };

  const rows = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return enquiries
      .filter((e) => {
        if (view === 'list' && filters.status && e.status !== filters.status) return false;
        if (filters.source && e.source !== filters.source) return false;
        if (filters.priority && e.priority !== filters.priority) return false;
        if (dueOnly && !['overdue', 'today'].includes(followUpState(e.followUpDate, e.status).kind)) return false;
        if (!q) return true;
        return [e.name, e.phone, e.subject, e.email ?? ''].some((v) => v.toLowerCase().includes(q));
      })
      .sort((a, b) => {
        switch (filters.sort) {
          case 'name_asc': return a.name.localeCompare(b.name);
          case 'createdAt_asc': return a.createdAt.localeCompare(b.createdAt);
          case 'followUp_asc': return (a.followUpDate ?? '9999').localeCompare(b.followUpDate ?? '9999');
          case 'priority_desc': return (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1);
          default: return b.createdAt.localeCompare(a.createdAt);
        }
      });
  }, [enquiries, filters, dueOnly, view]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Enquiries</h1>
          <p className="text-gray-500 text-sm">Capture leads, follow up on time, and turn them into clients.</p>
        </div>
        {can('enquiries:create') && (
          <button onClick={openAdd} className="btn-primary flex items-center gap-2"><Plus size={16} /> Add enquiry</button>
        )}
      </div>

      <EnquiryStats enquiries={enquiries} dueOnly={dueOnly} onToggleDue={() => setDueOnly((v) => !v)} />

      <EnquiryToolbar
        filters={filters}
        onChange={setFilters}
        enquiries={enquiries}
        view={view}
        onView={setView}
        dueOnly={dueOnly}
        onClearDue={() => setDueOnly(false)}
      />

      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-20 rounded-xl bg-gray-100 animate-pulse" />)}
        </div>
      ) : isError ? (
        <div className="card text-center py-12">
          <p className="text-gray-600 mb-3">Could not load enquiries.</p>
          <button onClick={() => refetch()} className="btn-secondary">Try again</button>
        </div>
      ) : enquiries.length === 0 ? (
        <div className="card text-center py-16">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-blue-50 text-blue-500 flex items-center justify-center"><Inbox size={26} /></div>
          <h3 className="font-semibold text-gray-900">No enquiries yet</h3>
          <p className="text-sm text-gray-500 mt-1 mb-5">New leads from calls, WhatsApp, your website or n8n will show up here.</p>
          {can('enquiries:create') && <button onClick={openAdd} className="btn-primary">Add your first enquiry</button>}
        </div>
      ) : rows.length === 0 ? (
        <div className="card text-center py-14">
          <SearchX size={28} className="mx-auto text-gray-300 mb-3" />
          <p className="text-gray-600">No enquiries match these filters.</p>
          <button onClick={() => { setFilters(DEFAULT_FILTERS); setDueOnly(false); }} className="btn-secondary mt-4">Clear filters</button>
        </div>
      ) : view === 'list' ? (
        <EnquiryTable
          rows={rows}
          onOpen={(e) => setSelectedId(e.id)}
          onEdit={openEdit}
          onDelete={askDelete}
          onConvert={askConvert}
          onStatus={changeStatus}
        />
      ) : (
        <EnquiryBoard rows={rows} onOpen={(e) => setSelectedId(e.id)} onMove={changeStatus} onAdd={openAdd} />
      )}

      <EnquiryDetail
        enquiry={selected}
        onClose={() => setSelectedId(null)}
        onEdit={(e) => { setSelectedId(null); openEdit(e); }}
        onDelete={askDelete}
        onConvert={askConvert}
        onStatus={changeStatus}
      />

      <EnquiryForm
        open={formOpen}
        editing={editing}
        clients={clients}
        saving={save.isPending}
        onClose={closeForm}
        onSubmit={(p) => save.mutate(p)}
      />
    </div>
  );
}
