import React, { useState } from 'react';
import { Badge, Button, Card, Field, inputCls } from '../components/ui/Common';
import { useAppStore } from '../store/useAppStore';
import type { SparePart } from '../types';

export function ProviderPortalPage() {
  const {
    requests,
    providerAvailable,
    setProviderAvailable,
    transitionLocalRequest,
  } = useAppStore();

  const [inspectionText, setInspectionText] = useState('Confirmed brake pad wear and low DOT 4 reservoir; rotor intact.');
  const [labour, setLabour] = useState('900');
  const [partCost, setPartCost] = useState('1200');
  const [sharingGps, setSharingGps] = useState<Record<string, boolean>>({});

  const submitQuote = (reqId: string) => {
    const partsTotal = Number(partCost) || 0;
    const labourCharge = Number(labour) || 0;
    const tax = Math.round((partsTotal + labourCharge) * 0.18);
    const total = partsTotal + labourCharge + tax;
    transitionLocalRequest(reqId, 'QUOTATION_PENDING', `Inspection report & itemized quotation submitted (₹${total.toLocaleString()} incl. GST).`, {
      quotation: {
        id: `qt_${Date.now()}`,
        inspection_report: inspectionText,
        repair_description: 'Replace worn component, bleed/test, safety road check.',
        parts_items: [{ name: 'Service kit / replacement part', quantity: 1, unit_price: partsTotal, is_original: true }],
        parts_total: partsTotal,
        labour_charge: labourCharge,
        tax_amount: tax,
        total_amount: total,
        status: 'pending',
        suspicious_price_flag: total > 7000,
      },
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display m-0 text-[34px] font-medium leading-[1.12]">Provider Operations Portal</h1>
          <p className="m-0 mt-1 text-[14px] text-[var(--ink-secondary)]">
            Accept authorized requests, submit transparent inspection reports and quotations, and toggle live location sharing explicitly.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={providerAvailable ? 'safe' : 'neutral'}>{providerAvailable ? 'Accepting jobs' : 'Offline'}</Badge>
          <Button variant="secondary" size="sm" onClick={() => setProviderAvailable(!providerAvailable)}>
            Set {providerAvailable ? 'offline' : 'available'}
          </Button>
        </div>
      </div>

      {requests.length === 0 ? (
        <Card>
          <strong className="block text-[15px]">No incoming assistance requests</strong>
          <p className="m-0 mt-1 text-[13px] text-[var(--ink-secondary)]">Create a request in the Driver portal or SOS page to walk through the complete provider dispatch lifecycle.</p>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {requests.map((r) => {
            const accepted = r.status !== 'REQUESTED';
            return (
              <Card key={r.id} className="flex flex-col gap-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="font-code text-[12px] text-[var(--accent-ink)]">{r.request_code}</span>
                    <h2 className="m-0 text-[18px] font-semibold">{r.service_category} — {r.vehicle_label}</h2>
                    <p className="m-0 mt-1 text-[13px] text-[var(--ink-secondary)]">
                      Location: {accepted ? r.pickup_address : 'Coarse area redacted until you accept this request'}
                    </p>
                  </div>
                  <Badge tone="amber">{r.status.replace(/_/g, ' ')}</Badge>
                </div>

                {r.status === 'REQUESTED' && (
                  <div className="flex flex-wrap gap-2">
                    <Button variant="primary" size="sm" onClick={() => transitionLocalRequest(r.id, 'PROVIDER_ACCEPTED', 'Provider accepted request. Exact pickup address revealed.', { eta_minutes: 22 })}>Accept request</Button>
                    <Button variant="ghost" size="sm" onClick={() => transitionLocalRequest(r.id, 'PROVIDER_REJECTED', 'Rejected by provider — eligible for reassignment.')}>Reject</Button>
                  </div>
                )}

                {r.status === 'PROVIDER_ACCEPTED' && (
                  <div className="flex flex-wrap gap-2">
                    <Button variant="primary" size="sm" onClick={() => transitionLocalRequest(r.id, 'PROVIDER_ON_THE_WAY', 'Provider en route.')}>En route</Button>
                    <Button variant="secondary" size="sm" onClick={() => {
                      const next = !sharingGps[r.id];
                      setSharingGps((p) => ({ ...p, [r.id]: next }));
                      transitionLocalRequest(r.id, 'PROVIDER_ON_THE_WAY', next ? 'Provider explicitly enabled consent-based location sharing.' : 'Location sharing turned off.', { provider_sharing_location: next });
                    }}>
                      {sharingGps[r.id] ? 'Stop sharing location' : 'Share location (consent)'}
                    </Button>
                  </div>
                )}

                {(r.status === 'PROVIDER_ON_THE_WAY' || r.status === 'ARRIVED') && (
                  <div className="flex flex-wrap gap-2">
                    {r.status === 'PROVIDER_ON_THE_WAY' && (
                      <Button variant="primary" size="sm" onClick={() => transitionLocalRequest(r.id, 'ARRIVED', 'Provider arrived at pickup.')}>Mark arrived</Button>
                    )}
                    <Button variant="secondary" size="sm" onClick={() => transitionLocalRequest(r.id, 'INSPECTION', 'Vehicle inspection underway.')}>Start inspection</Button>
                  </div>
                )}

                {(r.status === 'INSPECTION' || r.status === 'QUOTATION_REJECTED') && (
                  <div className="surface-raised grid gap-3 p-4 sm:grid-cols-3">
                    <div className="sm:col-span-3">
                      <Field label="Inspection report"><input className={inputCls} value={inspectionText} onChange={(e) => setInspectionText(e.target.value)} /></Field>
                    </div>
                    <Field label="Parts total (INR)"><input className={inputCls} type="number" min={0} value={partCost} onChange={(e) => setPartCost(e.target.value)} /></Field>
                    <Field label="Labour charge (INR)"><input className={inputCls} type="number" min={0} value={labour} onChange={(e) => setLabour(e.target.value)} /></Field>
                    <div className="flex items-end">
                      <Button variant="primary" className="w-full" onClick={() => submitQuote(r.id)}>Submit quotation</Button>
                    </div>
                  </div>
                )}

                {r.status === 'APPROVED' && (
                  <Button variant="primary" size="sm" className="self-start" onClick={() => transitionLocalRequest(r.id, 'REPAIR_IN_PROGRESS', 'Approved repair work started.')}>
                    Start approved repair
                  </Button>
                )}

                {r.status === 'REPAIR_IN_PROGRESS' && (
                  <Button variant="primary" size="sm" className="self-start" onClick={() => transitionLocalRequest(r.id, 'COMPLETION_PENDING', 'Provider uploaded completion details; awaiting driver confirmation.')}>
                    Mark complete (await confirmation)
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function PartsPortalPage() {
  const { customParts, addCustomPart, orders, updateOrderStatus } = useAppStore();
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [price, setPrice] = useState('1200');
  const [stock, setStock] = useState('8');
  const [isOriginal, setIsOriginal] = useState(true);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !sku.trim()) return;
    const part: SparePart = {
      id: `part_${Date.now()}`,
      sku: sku.trim().toUpperCase(),
      part_name: name.trim(),
      category: 'General',
      brand: 'Merchant Direct',
      is_original: isOriginal,
      compatible_categories: ['car', 'ev'],
      compatible_makes: ['All'],
      price: Number(price) || 0,
      stock_qty: Number(stock) || 0,
      business_name: 'Your Verified Parts Shop',
      last_inventory_updated_at: new Date().toISOString(),
    };
    addCustomPart(part);
    setName('');
    setSku('');
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display m-0 text-[34px] font-medium leading-[1.12]">Spare Parts Business Portal</h1>
        <p className="m-0 mt-1 text-[14px] text-[var(--ink-secondary)]">
          Publish OEM and aftermarket SKUs with honest stock timestamps and manage reservation & delivery status.
        </p>
      </div>

      <Card>
        <h2 className="m-0 mb-3 text-[16px] font-semibold">Add inventory SKU</h2>
        <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-5 sm:items-end">
          <Field label="Part name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ceramic Brake Pads" required /></Field>
          <Field label="SKU"><input className={inputCls} value={sku} onChange={(e) => setSku(e.target.value)} placeholder="CBP-2026" required /></Field>
          <Field label="Price (INR)"><input className={inputCls} type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
          <Field label="Stock qty"><input className={inputCls} type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} /></Field>
          <Button type="submit" variant="primary">Publish SKU</Button>
          <label className="inline-flex items-center gap-2 text-[13px] text-[var(--ink-secondary)] sm:col-span-5">
            <input type="checkbox" checked={isOriginal} onChange={(e) => setIsOriginal(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
            Original (OEM) part
          </label>
        </form>
      </Card>

      {customParts.length > 0 && (
        <Card>
          <h2 className="m-0 mb-3 text-[16px] font-semibold">Your published SKUs ({customParts.length})</h2>
          <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
            {customParts.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13px]">
                <span><strong>{p.part_name}</strong> ({p.sku}) — {p.stock_qty} in stock</span>
                <strong className="tabular text-[var(--accent-ink)]">₹{p.price}</strong>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card>
        <h2 className="m-0 mb-3 text-[16px] font-semibold">Incoming orders & reservations ({orders.length})</h2>
        {orders.length === 0 ? (
          <span className="text-[13px] text-[var(--ink-muted)]">No orders yet — reserve or order a part in the Driver Spare Parts Marketplace to test fulfillment.</span>
        ) : (
          <div className="flex flex-col gap-2">
            {orders.map((o) => (
              <div key={o.id} className="surface-raised flex flex-wrap items-center justify-between gap-3 p-3 text-[13px]">
                <div><span className="font-code text-[var(--accent-ink)]">{o.order_code}</span> — {o.part_name} (₹{o.total_amount})</div>
                <select className="min-h-[36px] rounded-[7px] border border-[var(--border-strong)] bg-[var(--bg-sunken)] px-2 text-[12px] text-[var(--ink-primary)]" value={o.delivery_status} onChange={(e) => updateOrderStatus(o.id, e.target.value as typeof o.delivery_status)}>
                  <option value="pending">pending</option>
                  <option value="confirmed">confirmed</option>
                  <option value="packed">packed</option>
                  <option value="shipped">shipped</option>
                  <option value="delivered">delivered</option>
                  <option value="cancelled">cancelled</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

export function AdminPortalPage() {
  const { requests, complaints, resolveComplaint, matchWeights, setMatchWeights, vehicles } = useAppStore();
  const [weightsDraft, setWeightsDraft] = useState(matchWeights);
  const emergencyCount = requests.filter((r) => r.is_emergency).length;
  const suspiciousCount = requests.filter((r) => r.quotation?.suspicious_price_flag).length;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display m-0 text-[34px] font-medium leading-[1.12]">Administrator Control Portal</h1>
        <p className="m-0 mt-1 text-[14px] text-[var(--ink-secondary)]">
          Oversight for SOS monitoring, suspicious quotation flags, duplicate provider checks, complaint resolution, and matching formula weights.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Card><span className="text-[12px] text-[var(--ink-muted)]">Active requests</span><strong className="mt-1 block text-[26px] tabular">{requests.length}</strong></Card>
        <Card><span className="text-[12px] text-[var(--ink-muted)]">Emergency SOS</span><strong className="mt-1 block text-[26px] text-[var(--danger-ink)] tabular">{emergencyCount}</strong></Card>
        <Card><span className="text-[12px] text-[var(--ink-muted)]">Suspicious quotes</span><strong className="mt-1 block text-[26px] text-[var(--accent-ink)] tabular">{suspiciousCount}</strong></Card>
        <Card><span className="text-[12px] text-[var(--ink-muted)]">Registered vehicles (demo)</span><strong className="mt-1 block text-[26px] tabular">{vehicles.length}</strong></Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <h2 className="m-0 text-[16px] font-semibold">Configurable matching weights (E/D/A/T/R)</h2>
          <div className="grid grid-cols-5 gap-2">
            {(['E', 'D', 'A', 'T', 'R'] as const).map((k) => (
              <Field key={k} label={k}>
                <input
                  className={inputCls}
                  type="number"
                  step="0.05"
                  min="0"
                  max="1"
                  value={weightsDraft[k]}
                  onChange={(e) => setWeightsDraft((prev) => ({ ...prev, [k]: Number(e.target.value) }))}
                />
              </Field>
            ))}
          </div>
          <Button variant="primary" size="sm" className="self-start" onClick={() => setMatchWeights(weightsDraft)}>
            Save weights (sum {(weightsDraft.E + weightsDraft.D + weightsDraft.A + weightsDraft.T + weightsDraft.R).toFixed(2)})
          </Button>
        </Card>

        <Card className="flex flex-col gap-3">
          <h2 className="m-0 text-[16px] font-semibold">Complaints & disputes queue ({complaints.length})</h2>
          {complaints.length === 0 ? (
            <span className="text-[13px] text-[var(--ink-muted)]">No open complaints or disputes in this session.</span>
          ) : (
            complaints.map((c) => (
              <div key={c.id} className="surface-raised flex flex-wrap items-center justify-between gap-2 p-3 text-[13px]">
                <div>
                  <strong>{c.subject}</strong>
                  <div className="text-[12px] text-[var(--ink-muted)]">{c.kind} — {c.status}</div>
                </div>
                {c.status === 'open' && (
                  <Button variant="secondary" size="sm" onClick={() => resolveComplaint(c.id, 'resolved')}>Resolve</Button>
                )}
              </div>
            ))
          )}
        </Card>
      </div>
    </div>
  );
}
