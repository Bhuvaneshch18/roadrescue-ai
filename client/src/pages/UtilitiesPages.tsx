import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCheck, Trash2 } from 'lucide-react';
import { Badge, Button, Card, Field, inputCls } from '../components/ui/Common';
import { supabase } from '../services/supabase';
import {
  dbDeleteEmergencyContact,
  dbRequestAccountDeletion,
  dbSaveAddress,
  dbSaveEmergencyContact,
  dbSaveInsurance,
} from '../services/dbSync';
import { useAppStore } from '../store/useAppStore';

export function NotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useAppStore();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display m-0 text-[34px] font-medium leading-[1.12]">Notifications</h1>
          <p className="m-0 mt-1 text-[14px] text-[var(--ink-secondary)]">Acceptance updates, quotations, repair status, payments, and maintenance reminders.</p>
        </div>
        <Button variant="secondary" size="sm" onClick={markAllNotificationsRead}>
          <CheckCheck size={15} /> Mark all read
        </Button>
      </div>

      <div className="flex flex-col gap-2.5">
        {notifications.map((n) => (
          <div key={n.id} className={`surface-card flex flex-wrap items-center justify-between gap-3 p-4 ${n.is_read ? 'opacity-70' : 'border-[var(--accent-border)]'}`}>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <Badge tone={n.category === 'sos' ? 'sos' : 'amber'}>{n.category}</Badge>
                <strong className="text-[14px]">{n.title}</strong>
              </div>
              <span className="text-[13px] text-[var(--ink-secondary)]">{n.body}</span>
            </div>
            <div className="flex items-center gap-2">
              {n.link_path && <Link to={n.link_path} className="text-[13px] text-[var(--accent-ink)] no-underline">Open</Link>}
              {!n.is_read && <Button variant="ghost" size="sm" onClick={() => markNotificationRead(n.id)}>Mark read</Button>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function InsurancePage() {
  const { insurancePolicies, vehicles, selectedVehicleId, addInsurance } = useAppStore();
  const [insurer, setInsurer] = useState('');
  const [policyNo, setPolicyNo] = useState('');
  const [validUntil, setValidUntil] = useState('2027-12-31');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!insurer.trim() || !policyNo.trim()) return;
    const payload = {
      vehicle_id: selectedVehicleId || vehicles[0]?.id || '',
      insurer_name: insurer.trim(),
      policy_number: policyNo.trim(),
      coverage_type: 'Comprehensive',
      valid_from: new Date().toISOString().slice(0, 10),
      valid_until: validUntil,
    };
    const dbSaved = await dbSaveInsurance(payload).catch(() => null);
    if (dbSaved) {
      useAppStore.setState((s) => ({ insurancePolicies: [dbSaved, ...s.insurancePolicies] }));
    } else {
      addInsurance(payload);
    }
    setInsurer('');
    setPolicyNo('');
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display m-0 text-[34px] font-medium leading-[1.12]">Insurance Assistance</h1>
        <p className="m-0 mt-1 text-[14px] text-[var(--ink-secondary)]">
          Store policy records and review claim preparation steps. RoadRescue AI does not promise automatic approval or guaranteed claim settlement.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-7">
          <Card>
            <h2 className="m-0 mb-3 text-[16px] font-semibold">Add policy record</h2>
            <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
              <Field label="Insurer"><input className={inputCls} value={insurer} onChange={(e) => setInsurer(e.target.value)} placeholder="Insurer name" required /></Field>
              <Field label="Policy number"><input className={inputCls} value={policyNo} onChange={(e) => setPolicyNo(e.target.value)} placeholder="POL-123456" required /></Field>
              <Field label="Valid until"><input className={inputCls} type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} /></Field>
              <div className="sm:col-span-3"><Button type="submit" variant="primary">Save policy</Button></div>
            </form>
          </Card>

          {insurancePolicies.map((p) => (
            <Card key={p.id} className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong className="text-[15px]">{p.insurer_name}</strong>
                <div className="font-code text-[12px] text-[var(--accent-ink)]">{p.policy_number}</div>
                <span className="text-[12px] text-[var(--ink-muted)]">{p.coverage_type} / Valid until {p.valid_until}</span>
              </div>
              <Badge tone="safe">Stored</Badge>
            </Card>
          ))}
        </div>

        <Card className="lg:col-span-5">
          <h2 className="m-0 mb-3 text-[16px] font-semibold">Accident documentation checklist</h2>
          <ul className="m-0 flex flex-col gap-2 pl-4 text-[14px] text-[var(--ink-secondary)]">
            <li>Confirm everyone is safe; dial 112 for injuries or traffic risk.</li>
            <li>Capture clear wide-angle and close-up photos before moving vehicles if lawful and safe.</li>
            <li>Record registration numbers, time, road marker, and contact details of involved parties.</li>
            <li>Keep towing receipts, inspection report, and itemized repair quotations.</li>
            <li>File FIR / e-FIR when required by your insurer for third-party or major claims.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const navigate = useNavigate();
  const {
    sessionUser,
    setSessionUser,
    emergencyContacts,
    addEmergencyContact,
    removeEmergencyContact,
    savedAddresses,
    addSavedAddress,
    preferredLanguage,
    setPreferredLanguage,
    theme,
    setTheme,
    pushNotification,
  } = useAppStore();

  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [aLabel, setALabel] = useState('');
  const [aText, setAText] = useState('');
  const [deleteRequested, setDeleteRequested] = useState(false);

  const logout = async () => {
    if (supabase) await supabase.auth.signOut();
    setSessionUser(null);
    navigate('/auth');
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display m-0 text-[34px] font-medium leading-[1.12]">Profile & Settings</h1>
        <p className="m-0 mt-1 text-[14px] text-[var(--ink-secondary)]">
          {sessionUser ? `Signed in as ${sessionUser.email} (${sessionUser.role})` : 'Demo workspace profile (sign in with Supabase Auth to sync across devices).'}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <h2 className="m-0 text-[16px] font-semibold">Emergency contacts</h2>
          <form onSubmit={async (e) => {
            e.preventDefault();
            if (!cName || !cPhone) return;
            const payload = { name: cName, phone: cPhone, relationship: 'Contact' };
            const saved = await dbSaveEmergencyContact(payload).catch(() => null);
            if (saved) useAppStore.setState((s) => ({ emergencyContacts: [...s.emergencyContacts, saved] }));
            else addEmergencyContact(payload);
            setCName(''); setCPhone('');
          }} className="grid gap-2 sm:grid-cols-3">
            <input className={inputCls} value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Name" required />
            <input className={inputCls} value={cPhone} onChange={(e) => setCPhone(e.target.value)} placeholder="+91-..." required />
            <Button type="submit" variant="secondary">Add contact</Button>
          </form>
          {emergencyContacts.map((c) => (
            <div key={c.id} className="surface-raised flex items-center justify-between p-3 text-[13px]">
              <span><strong>{c.name}</strong> — {c.phone}</span>
              <button type="button" onClick={() => { removeEmergencyContact(c.id); void dbDeleteEmergencyContact(c.id); }} aria-label={`Delete ${c.name}`} className="text-[var(--ink-muted)] hover:text-[var(--danger-ink)]"><Trash2 size={15} /></button>
            </div>
          ))}
        </Card>

        <Card className="flex flex-col gap-3">
          <h2 className="m-0 text-[16px] font-semibold">Saved addresses</h2>
          <form onSubmit={async (e) => {
            e.preventDefault();
            if (!aLabel || !aText) return;
            const saved = await dbSaveAddress({ label: aLabel, address: aText }).catch(() => null);
            if (saved) useAppStore.setState((s) => ({ savedAddresses: [...s.savedAddresses, saved] }));
            else addSavedAddress({ label: aLabel, address: aText });
            setALabel(''); setAText('');
          }} className="grid gap-2 sm:grid-cols-3">
            <input className={inputCls} value={aLabel} onChange={(e) => setALabel(e.target.value)} placeholder="Label (Work)" required />
            <input className={inputCls} value={aText} onChange={(e) => setAText(e.target.value)} placeholder="Address" required />
            <Button type="submit" variant="secondary">Save</Button>
          </form>
          {savedAddresses.map((a) => (
            <div key={a.id} className="surface-raised p-3 text-[13px]"><strong>{a.label}:</strong> {a.address}</div>
          ))}
        </Card>

        <Card className="flex flex-col gap-3">
          <h2 className="m-0 text-[16px] font-semibold">Language & privacy preferences</h2>
          <Field label="Appearance">
            <div className="flex gap-2" role="group" aria-label="Color theme">
              <Button
                type="button"
                variant={theme === 'light' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setTheme('light')}
              >
                Daylight Atlas
              </Button>
              <Button
                type="button"
                variant={theme === 'dark' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setTheme('dark')}
              >
                Warm Asphalt (Night)
              </Button>
            </div>
          </Field>
          <Field label="Language" hint="Additional regional translations are not yet bundled.">
            <select className={inputCls} value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value)}>
              <option value="en">English</option>
            </select>
          </Field>
          <p className="m-0 text-[12px] text-[var(--ink-muted)]">Location privacy: unaccepted providers only see your coarse area; full pickup address reveals after acceptance.</p>
        </Card>

        <Card className="flex flex-col gap-3">
          <h2 className="m-0 text-[16px] font-semibold">Session & account controls</h2>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={logout}>{sessionUser ? 'Log out' : 'Sign in with Supabase'}</Button>
            <Button
              variant="ghost"
              onClick={async () => {
                const persisted = await dbRequestAccountDeletion();
                setDeleteRequested(true);
                pushNotification({
                  category: 'system',
                  title: 'Account deletion request logged',
                  body: persisted
                    ? 'Recorded on your Supabase profile for admin review under retention policy.'
                    : 'Recorded locally in this session (sign in to submit server-side).',
                });
              }}
            >
              Request account deletion
            </Button>
          </div>
          {deleteRequested && <span className="text-[12px] text-[var(--accent-ink)]">Deletion request recorded.</span>}
        </Card>
      </div>
    </div>
  );
}
