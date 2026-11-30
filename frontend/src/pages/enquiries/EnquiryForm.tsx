import { useState } from 'react';
import SlidePanel from '../../components/SlidePanel';
import { PRIORITIES, SOURCES, STATUSES, type Enquiry } from './constants';

interface ClientOption { id: number; name: string; company?: string | null }

interface Props {
  open: boolean;
  editing: Enquiry | null;
  clients: ClientOption[];
  saving: boolean;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => void;
}

interface FormState {
  name: string; phone: string; email: string; subject: string; description: string;
  source: string; priority: string; status: string; followUpDate: string; clientId: string;
}

const blank: FormState = {
  name: '', phone: '', email: '', subject: '', description: '',
  source: '', priority: 'medium', status: 'new', followUpDate: '', clientId: '',
};

const fromEnquiry = (e: Enquiry): FormState => ({
  name: e.name, phone: e.phone, email: e.email ?? '', subject: e.subject, description: e.description ?? '',
  source: e.source ?? '', priority: e.priority, status: e.status,
  followUpDate: e.followUpDate?.split('T')[0] ?? '', clientId: e.clientId ? String(e.clientId) : '',
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">{title}</legend>
      <div className="grid grid-cols-2 gap-4">{children}</div>
    </fieldset>
  );
}

function Field({ label, required, wide, children }: { label: string; required?: boolean; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={wide ? 'col-span-2' : 'col-span-2 sm:col-span-1'}>
      <span className="form-label">{label}{required && <span className="text-rose-500"> *</span>}</span>
      {children}
    </label>
  );
}

/** Inner form is keyed by the enquiry id so its state resets cleanly each time the panel opens. */
function FormBody({ editing, clients, saving, onClose, onSubmit }: Omit<Props, 'open'>) {
  const [f, setF] = useState<FormState>(editing ? fromEnquiry(editing) : blank);
  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    onSubmit({
      ...f,
      name: f.name.trim(), phone: f.phone.trim(), subject: f.subject.trim(),
      email: f.email.trim(), source: f.source, clientId: f.clientId || null, followUpDate: f.followUpDate || null,
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col h-full">
      <div className="p-6 space-y-8 flex-1">
        <Section title="Who">
          <Field label="Full name" required wide><input className="form-input" value={f.name} onChange={set('name')} required autoFocus /></Field>
          <Field label="Phone / WhatsApp" required><input className="form-input" value={f.phone} onChange={set('phone')} placeholder="+974 …" required /></Field>
          <Field label="Email"><input type="email" className="form-input" value={f.email} onChange={set('email')} /></Field>
        </Section>

        <Section title="What they need">
          <Field label="Subject" required wide><input className="form-input" value={f.subject} onChange={set('subject')} placeholder="e.g. Website redesign, Instagram marketing" required /></Field>
          <Field label="Details" wide><textarea className="form-input" rows={4} value={f.description} onChange={set('description')} /></Field>
          <Field label="Source">
            <select className="form-input" value={f.source} onChange={set('source')}>
              <option value="">Select source</option>
              {SOURCES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </Field>
          <Field label="Priority">
            <select className="form-input" value={f.priority} onChange={set('priority')}>
              {PRIORITIES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
            </select>
          </Field>
        </Section>

        <Section title="Pipeline">
          <Field label="Status">
            <select className="form-input" value={f.status} onChange={set('status')}>
              {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </Field>
          <Field label="Follow-up date"><input type="date" className="form-input" value={f.followUpDate} onChange={set('followUpDate')} /></Field>
          <Field label="Link to existing client" wide>
            <select className="form-input" value={f.clientId} onChange={set('clientId')}>
              <option value="">Not linked — convert to a client later</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}{c.company ? ` · ${c.company}` : ''}</option>)}
            </select>
          </Field>
        </Section>
      </div>

      <div className="p-4 border-t border-gray-100 bg-white flex gap-3 shrink-0">
        <button type="submit" disabled={saving} className="btn-primary flex-1 py-2.5 disabled:opacity-60">
          {saving ? 'Saving…' : editing ? 'Save changes' : 'Add enquiry'}
        </button>
        <button type="button" onClick={onClose} className="btn-secondary flex-1 py-2.5">Cancel</button>
      </div>
    </form>
  );
}

export default function EnquiryForm({ open, ...rest }: Props) {
  return (
    <SlidePanel
      open={open}
      onClose={rest.onClose}
      title={rest.editing ? 'Edit enquiry' : 'New enquiry'}
      subtitle={rest.editing ? rest.editing.name : 'Capture a new lead'}
      width="max-w-xl"
    >
      <FormBody key={rest.editing?.id ?? 'new'} {...rest} />
    </SlidePanel>
  );
}
