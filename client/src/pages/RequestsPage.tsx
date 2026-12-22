import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { SquareCheck, Printer, ShieldAlert } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Field, inputCls } from '../components/ui/Common';
import { ServiceMap } from '../components/maps/ServiceMap';
import { dbSaveReview, dbSaveServiceRequest } from '../services/dbSync';
import { useAppStore } from '../store/useAppStore';
import type { LocalServiceRequest } from '../types';

export function RequestsListPage({ historyOnly = false }: { historyOnly?: boolean }) {
  const navigate = useNavigate();
  const { requests, vehicles, selectedVehicleId, createRequest } = useAppStore();
  const vehicle = vehicles.find((v) => v.id === selectedVehicleId) ?? vehicles[0];

  const [serviceCat, setServiceCat] = useState('mechanic');
  const [address, setAddress] = useState('');
  const [desc, setDesc] = useState('');

  const filtered = historyOnly
    ? requests.filter((r) => ['COMPLETED', 'PAYMENT_COMPLETED', 'CANCELLED', 'REFUNDED'].includes(r.status))
    : requests;

  const submitNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!address.trim() || !desc.trim()) return;
    const req = createRequest({
      vehicle_label: vehicle ? `${vehicle.manufacturer} ${vehicle.model}` : 'Selected vehicle',
      service_category: serviceCat,
      is_emergency: false,
      problem_description: desc.trim(),
      pickup_address: address.trim(),
      pickup_lat: 12.9716,
      pickup_lng: 77.5946,
    });
    setAddress('');
    setDesc('');
    void dbSaveServiceRequest(req, vehicle?.id);
    navigate(`/app/requests/${req.id}`);
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display m-0 text-[34px] font-medium leading-[1.12]">
          {historyOnly ? 'Service History & Invoices' : 'Assistance Requests'}
        </h1>
        <p className="m-0 mt-1 text-[14px] text-[var(--ink-secondary)]">
          Every booking follows our server-enforced 22-state workflow — drivers must approve quotations and confirm repair completion before payment.
        </p>
      </div>

      {!historyOnly && (
        <Card>
          <h2 className="m-0 mb-3 text-[16px] font-semibold">Create a new assistance request</h2>
          <form onSubmit={submitNew} className="grid gap-3 sm:grid-cols-3">
            <Field label="Service category">
              <select className={inputCls} value={serviceCat} onChange={(e) => setServiceCat(e.target.value)}>
                <option value="mechanic">Mechanic / General</option>
                <option value="ev_specialist">EV Specialist</option>
                <option value="towing">Flatbed Towing</option>
                <option value="tyre">Tyre / Puncture</option>
                <option value="battery">Battery / Jump-start</option>
              </select>
            </Field>
            <Field label="Pickup address / landmark">
              <input className={inputCls} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Koramangala 80ft Rd" required />
            </Field>
            <Field label="Problem description">
              <input className={inputCls} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Clicking noise when starting" required />
            </Field>
            <div className="sm:col-span-3">
              <Button type="submit" variant="primary">Create request</Button>
            </div>
          </form>
        </Card>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          title={historyOnly ? 'No completed services yet' : 'No assistance requests yet'}
          description={historyOnly ? 'Completed repairs, approved quotations, and sandbox invoices will appear here automatically.' : 'Create a request above or run AI symptom diagnosis first.'}
          actionLabel={historyOnly ? 'Go to Requests' : 'Open AI Diagnosis'}
          onAction={() => navigate(historyOnly ? '/app/requests' : '/app/diagnose')}
        />
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((r) => (
            <Link key={r.id} to={`/app/requests/${r.id}`} className="surface-card flex flex-wrap items-center justify-between gap-4 p-4 text-[var(--ink-primary)] no-underline hover:border-[var(--accent-border)]">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <span className="font-code text-[12px] text-[var(--accent-ink)]">{r.request_code}</span>
                  {r.is_emergency && <Badge tone="sos">Emergency SOS</Badge>}
                </div>
                <strong className="text-[15px]">{r.service_category} — {r.vehicle_label}</strong>
                <span className="text-[13px] text-[var(--ink-muted)]">{r.pickup_address}</span>
              </div>
              <div className="flex flex-col items-end gap-1">
                <Badge tone={r.status === 'PAYMENT_COMPLETED' || r.status === 'COMPLETED' ? 'safe' : r.status === 'CANCELLED' ? 'neutral' : 'amber'}>
                  {r.status.replace(/_/g, ' ')}
                </Badge>
                {r.invoice_number && <span className="font-code text-[11px] text-[var(--ink-muted)]">{r.invoice_number}</span>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function RequestDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { requests, transitionLocalRequest, addComplaint, sessionUser } = useAppStore();
  const req: LocalServiceRequest | undefined = requests.find((r) => r.id === id);

  const [rating, setRating] = useState(5);
  const [reviewSent, setReviewSent] = useState(false);

  if (!req) {
    return (
      <EmptyState
        title="Request not found"
        description="That request ID does not exist in your active workspace."
        actionLabel="Back to requests"
        onAction={() => navigate('/app/requests')}
      />
    );
  }

  const handleSandboxPay = (succeed: boolean) => {
    if (!succeed) {
      transitionLocalRequest(req.id, 'PAYMENT_FAILED', 'Sandbox payment failure simulated — retry or request support.', {
        payment_status: 'failed',
      });
      return;
    }
    const inv = `INV-RR-2026-${req.request_code.slice(-4)}`;
    transitionLocalRequest(req.id, 'PAYMENT_COMPLETED', `Sandbox payment verified (no real charge). Invoice ${inv} generated.`, {
      invoice_number: inv,
      payment_status: 'paid',
      payment_mode: 'sandbox_demo',
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="font-code text-[12px] text-[var(--accent-ink)]">{req.request_code}</span>
          <h1 className="font-display m-0 mt-1 text-[34px] font-medium leading-[1.12]">
            {req.service_category} — {req.vehicle_label}
          </h1>
          <p className="m-0 mt-1 text-[14px] text-[var(--ink-secondary)]">{req.problem_description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={req.is_emergency ? 'sos' : 'amber'}>{req.status.replace(/_/g, ' ')}</Badge>
          {req.is_demo_record && <Badge tone="neutral">Sandbox demo record</Badge>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-7">
          {/* Consent-based map — zero fake GPS */}
          <Card className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="m-0 text-[16px] font-semibold">Live assistance map</h2>
              <Badge tone={req.provider_sharing_location ? 'safe' : 'neutral'}>
                {req.provider_sharing_location ? 'Provider sharing live GPS' : 'No live GPS shared yet'}
              </Badge>
            </div>
            <ServiceMap
              center={[req.pickup_lat ?? 12.9716, req.pickup_lng ?? 77.5946]}
              zoom={13}
              markers={[
                { id: 'pickup', lat: req.pickup_lat ?? 12.9716, lng: req.pickup_lng ?? 77.5946, title: 'Your pickup pin', subtitle: req.pickup_address, kind: 'pickup' },
              ]}
              height={280}
            />
            <p className="m-0 text-[12px] text-[var(--ink-muted)]">
              RoadRescue AI never simulates moving GPS pins. A live responder pin appears only when the assigned provider explicitly enables location sharing in the Provider Portal.
            </p>
          </Card>

          {/* Quotation & Approval Step */}
          {req.quotation && (
            <Card className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="m-0 text-[16px] font-semibold">Inspection report & quotation</h2>
                {req.quotation.suspicious_price_flag && <Badge tone="sos">Flagged: above 2× median band</Badge>}
              </div>
              <p className="m-0 text-[13px] text-[var(--ink-secondary)]">{req.quotation.inspection_report}</p>
              <div className="surface-raised flex flex-col gap-1.5 p-3.5 text-[13px] tabular">
                {req.quotation.parts_items.map((item, i) => (
                  <div key={i} className="flex justify-between">
                    <span>{item.name} × {item.quantity} ({item.is_original ? 'OEM' : 'Aftermarket'})</span>
                    <span>₹{(item.quantity * item.unit_price).toLocaleString()}</span>
                  </div>
                ))}
                <div className="flex justify-between"><span>Labour charge</span><span>₹{req.quotation.labour_charge.toLocaleString()}</span></div>
                <div className="flex justify-between text-[var(--ink-muted)]"><span>GST (18%)</span><span>₹{req.quotation.tax_amount.toLocaleString()}</span></div>
                <div className="mt-1 flex justify-between border-t border-[var(--border-subtle)] pt-2 text-[15px] font-semibold">
                  <span>Total</span>
                  <span className="text-[var(--accent-ink)]">₹{req.quotation.total_amount.toLocaleString()}</span>
                </div>
              </div>
              {req.status === 'QUOTATION_PENDING' && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" onClick={() => transitionLocalRequest(req.id, 'APPROVED', 'Driver approved quotation. Repair authorized.')}>
                    Approve quotation
                  </Button>
                  <Button variant="secondary" onClick={() => transitionLocalRequest(req.id, 'QUOTATION_REJECTED', 'Driver rejected quotation — awaiting revised quote.')}>
                    Reject quotation
                  </Button>
                </div>
              )}
            </Card>
          )}

          {/* Completion confirmation + Sandbox payment + Invoice */}
          {req.status === 'COMPLETION_PENDING' && (
            <Card className="flex flex-col gap-3">
              <h2 className="m-0 text-[16px] font-semibold">Confirm repair completion</h2>
              <p className="m-0 text-[13px] text-[var(--ink-secondary)]">
                The provider marked work complete. Confirm below before payment is released, or open a dispute if anything is unresolved.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => transitionLocalRequest(req.id, 'COMPLETED', 'Driver confirmed completion.')}>Confirm completed</Button>
                <Button variant="secondary" onClick={() => {
                  transitionLocalRequest(req.id, 'DISPUTED', 'Driver opened dispute before payment.');
                  addComplaint({ kind: 'dispute', subject: `Dispute on ${req.request_code}`, description: 'Unresolved repair issue reported before payment.' });
                }}>Open dispute</Button>
              </div>
            </Card>
          )}

          {(req.status === 'COMPLETED' || req.status === 'PAYMENT_FAILED') && (
            <Card className="flex flex-col gap-3">
              <h2 className="m-0 text-[16px] font-semibold">Sandbox Checkout (no real money charged)</h2>
              <p className="m-0 text-[13px] text-[var(--ink-secondary)]">
                Live Razorpay checkout activates automatically once `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are configured in `server/.env`.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => handleSandboxPay(true)}>
                  Complete sandbox payment (₹{req.quotation?.total_amount.toLocaleString() ?? '1,180'})
                </Button>
                <Button variant="secondary" onClick={() => handleSandboxPay(false)}>
                  Simulate failure path
                </Button>
              </div>
            </Card>
          )}

          {req.status === 'PAYMENT_COMPLETED' && (
            <Card className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-[var(--success-ink)]">
                  <SquareCheck size={18} /> Payment verified (Sandbox)
                </span>
                <Button variant="secondary" size="sm" onClick={() => window.print()}>
                  <Printer size={14} aria-hidden="true" /> Print invoice
                </Button>
              </div>
              <div className="font-code text-[12px] text-[var(--ink-secondary)]">Invoice: {req.invoice_number}</div>
              {!reviewSent ? (
                <div className="border-t border-[var(--border-subtle)] pt-3">
                  <span className="mb-2 block text-[13px] font-medium">Rate verified service</span>
                  <div className="flex items-center gap-2">
                    <select className={inputCls} value={rating} onChange={(e) => setRating(Number(e.target.value))}>
                      {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} / 5 stars</option>)}
                    </select>
                    <Button variant="primary" size="sm" onClick={() => {
                      setReviewSent(true);
                      void dbSaveReview({ requestId: req.id, providerId: req.provider_id, rating });
                    }}>Submit review</Button>
                  </div>
                </div>
              ) : (
                <span className="text-[13px] text-[var(--success-ink)]">Thank you — review recorded for provider reliability score.</span>
              )}
            </Card>
          )}
        </div>

        {/* Right column: Lifecycle timeline & workflow controls */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          <Card className="flex flex-col gap-3">
            <h2 className="m-0 text-[16px] font-semibold">Request timeline</h2>
            <div className="flex flex-col gap-3 border-l border-[var(--border-strong)] pl-4">
              {req.timeline.map((step, i) => (
                <div key={i} className="flex flex-col gap-0.5">
                  <strong className="text-[13px] text-[var(--accent-ink)]">{step.status.replace(/_/g, ' ')}</strong>
                  <span className="text-[13px] text-[var(--ink-secondary)]">{step.note}</span>
                  <span className="text-[11px] text-[var(--ink-muted)] tabular">{new Date(step.at).toLocaleTimeString()}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Driver actions: Cancel / Escalate / Advance in Provider Portal note */}
          <Card className="flex flex-col gap-2.5">
            <h3 className="m-0 text-[14px] font-semibold">Actions</h3>
            {sessionUser && (sessionUser.role === 'provider' || sessionUser.role === 'admin') ? (
              <Link to="/provider" className="inline-flex min-h-[40px] items-center justify-center rounded-[9px] border border-[var(--border-strong)] bg-[var(--bg-raised)] px-3 text-[13px] font-medium text-[var(--ink-primary)] no-underline hover:bg-[var(--bg-hover)]">
                Open Provider Portal
              </Link>
            ) : (
              <span className="text-[12px] text-[var(--ink-muted)]">
                Verified providers submit acceptance, inspections, and quotations through the role-protected Provider Portal.
              </span>
            )}
            {!['COMPLETED', 'PAYMENT_COMPLETED', 'CANCELLED', 'REFUNDED'].includes(req.status) && (
              <>
                <Button variant="secondary" size="sm" onClick={() => transitionLocalRequest(req.id, 'ESCALATED', 'Escalated for backup dispatch.')}>
                  <ShieldAlert size={14} /> Escalate request
                </Button>
                <Button variant="ghost" size="sm" onClick={() => transitionLocalRequest(req.id, 'CANCELLED', 'Cancelled by driver.')}>
                  Cancel request
                </Button>
              </>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
