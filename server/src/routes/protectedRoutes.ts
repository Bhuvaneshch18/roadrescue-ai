import { Router, type Request } from 'express';
import crypto from 'node:crypto';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { env } from '../config/env.js';
import { createScopedClient, supabaseAdmin } from '../config/supabase.js';
import { analyzeVehicleSymptoms } from '../services/aiDiagnosis.js';
import { assertValidTransition, type ActorRole, type RequestStatus } from '../services/stateMachine.js';
import { computeRoute, fetchWeather, assessJourneyReadiness } from '../services/journeyService.js';
import { computeQuotationTotals, createGatewayOrder, verifyRazorpayPaymentSignature, verifyRazorpayWebhookSignature } from '../services/paymentService.js';
import {
  createVehicleSchema,
  updateProfileSchema,
  diagnosisRequestSchema,
  createJourneySchema,
  registerProviderSchema,
  createServiceRequestSchema,
  quotationSchema,
  partSchema,
  complaintSchema,
  reviewSchema,
} from '../validators/schemas.js';

export const protectedRouter = Router();

const dbFor = (req: Request) => supabaseAdmin ?? createScopedClient(req.user!.accessToken)!;
const paramId = (val: string | string[] | undefined): string => (Array.isArray(val) ? val[0] : val) ?? '';

async function writeAudit(req: Request, action: string, entityType: string, entityId: string, metadata: Record<string, unknown> = {}) {
  if (!supabaseAdmin) return;
  await supabaseAdmin.from('audit_logs').insert({
    actor_id: req.user?.id ?? null,
    actor_role: req.user?.role ?? 'system',
    action,
    entity_type: entityType,
    entity_id: entityId,
    metadata,
  });
}

// Webhook endpoint (publicly reachable, HMAC-SHA256 verified!)
export const webhookRouter = Router();
webhookRouter.post('/razorpay', async (req, res, next) => {
  try {
    const signature = String(req.headers['x-razorpay-signature'] ?? '');
    const rawBody = (req as Request & { rawBody?: string }).rawBody ?? JSON.stringify(req.body);
    const valid = verifyRazorpayWebhookSignature({ rawBody, signature });
    if (!valid) {
      res.status(400).json({ error: 'Invalid webhook signature', code: 'INVALID_SIGNATURE' });
      return;
    }
    const event = req.body as { event?: string; payload?: { payment?: { entity?: { order_id?: string; id?: string } } } };
    const orderId = event.payload?.payment?.entity?.order_id;
    const paymentId = event.payload?.payment?.entity?.id;
    if (supabaseAdmin && orderId && event.event === 'payment.captured') {
      await supabaseAdmin
        .from('transactions')
        .update({ status: 'paid', gateway_payment_id: paymentId, webhook_verified: true })
        .eq('gateway_order_id', orderId);
    }
    res.json({ received: true });
  } catch (err) {
    next(err);
  }
});

protectedRouter.use(requireAuth);

// --- Users / Profile ---
protectedRouter.get('/users/me', async (req, res, next) => {
  try {
    const db = dbFor(req);
    const { data, error } = await db.from('profiles').select('*').eq('id', req.user!.id).single();
    if (error) throw error;
    res.json({ profile: data });
  } catch (err) {
    next(err);
  }
});

protectedRouter.put('/users/me', async (req, res, next) => {
  try {
    const payload = updateProfileSchema.parse(req.body);
    // Server controls deletion timestamp — ignore arbitrary client-supplied dates
    const safePayload = {
      ...payload,
      ...(payload.account_deletion_requested_at !== undefined
        ? { account_deletion_requested_at: payload.account_deletion_requested_at ? new Date().toISOString() : null }
        : {}),
    };
    const db = dbFor(req);
    const { data, error } = await db.from('profiles').update(safePayload).eq('id', req.user!.id).select('*').single();
    if (error) throw error;
    res.json({ profile: data });
  } catch (err) {
    next(err);
  }
});

// --- Vehicles ---
protectedRouter.get('/vehicles', async (req, res, next) => {
  try {
    const db = dbFor(req);
    const { data, error } = await db.from('vehicles').select('*').eq('owner_id', req.user!.id).order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ vehicles: data });
  } catch (err) {
    next(err);
  }
});

protectedRouter.post('/vehicles', async (req, res, next) => {
  try {
    const payload = createVehicleSchema.parse(req.body);
    const db = dbFor(req);
    const { data, error } = await db.from('vehicles').insert({ ...payload, owner_id: req.user!.id }).select('*').single();
    if (error) throw error;
    res.status(201).json({ vehicle: data });
  } catch (err) {
    next(err);
  }
});

protectedRouter.put('/vehicles/:id', async (req, res, next) => {
  try {
    const payload = createVehicleSchema.partial().parse(req.body);
    const db = dbFor(req);
    const { data, error } = await db.from('vehicles').update(payload).eq('id', req.params.id).eq('owner_id', req.user!.id).select('*').single();
    if (error) throw error;
    res.json({ vehicle: data });
  } catch (err) {
    next(err);
  }
});

protectedRouter.delete('/vehicles/:id', async (req, res, next) => {
  try {
    const db = dbFor(req);
    const { error } = await db.from('vehicles').delete().eq('id', req.params.id).eq('owner_id', req.user!.id);
    if (error) throw error;
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// --- Diagnosis ---
protectedRouter.post('/diagnosis', async (req, res, next) => {
  try {
    const payload = diagnosisRequestSchema.parse(req.body);
    const { result, sourceEngine } = await analyzeVehicleSymptoms({
      symptomText: payload.symptom_text,
      vehicleCategory: payload.vehicle_category,
      vehicleLabel: payload.vehicle_label,
      imageBase64: payload.image_base64,
      imageMimeType: payload.image_mime_type,
    });
    const db = dbFor(req);
    const { data, error } = await db.from('diagnosis_reports').insert({
      user_id: req.user!.id,
      vehicle_id: payload.vehicle_id ?? null,
      input_mode: payload.input_mode,
      symptom_text: payload.symptom_text,
      attachment_paths: payload.attachment_paths ?? [],
      source_engine: sourceEngine,
      ...result,
    }).select('*').single();
    if (error) throw error;
    res.status(201).json({ report: data, source_engine: sourceEngine });
  } catch (err) {
    next(err);
  }
});

protectedRouter.get('/diagnosis/:id', async (req, res, next) => {
  try {
    const db = dbFor(req);
    const { data, error } = await db.from('diagnosis_reports').select('*').eq('id', req.params.id).eq('user_id', req.user!.id).single();
    if (error) throw error;
    res.json({ report: data });
  } catch (err) {
    next(err);
  }
});

// --- Journeys ---
protectedRouter.post('/journeys', async (req, res, next) => {
  try {
    const payload = createJourneySchema.parse(req.body);
    const [route, weather] = await Promise.all([
      computeRoute(payload.origin_lat, payload.origin_lng, payload.destination_lat, payload.destination_lng),
      fetchWeather(payload.origin_lat, payload.origin_lng),
    ]);
    const db = dbFor(req);
    const { data: journey, error } = await db.from('journeys').insert({
      user_id: req.user!.id,
      vehicle_id: payload.vehicle_id ?? null,
      origin_name: payload.origin_name,
      origin_lat: payload.origin_lat,
      origin_lng: payload.origin_lng,
      destination_name: payload.destination_name,
      destination_lat: payload.destination_lat,
      destination_lng: payload.destination_lng,
      travel_date: payload.travel_date,
      preferences: payload.preferences ?? {},
      route_geometry: route.geometry,
      distance_km: route.distanceKm,
      estimated_duration_min: route.estimatedDurationMin,
      weather_summary: weather,
      data_source: route.dataSource,
    }).select('*').single();
    if (error) throw error;
    res.status(201).json({ journey });
  } catch (err) {
    next(err);
  }
});

protectedRouter.post('/journeys/:id/assessment', async (req, res, next) => {
  try {
    const db = dbFor(req);
    const { data: journey, error } = await db.from('journeys').select('*').eq('id', req.params.id).eq('user_id', req.user!.id).single();
    if (error) throw error;
    let vehicleCategory = 'car';
    let evBatteryKwh: number | null = null;
    let mileageKm: number | null = null;
    let openIssues = 0;
    if (journey.vehicle_id) {
      const [{ data: v }, { count }] = await Promise.all([
        db.from('vehicles').select('category, ev_battery_kwh, mileage_km').eq('id', journey.vehicle_id).maybeSingle(),
        db.from('maintenance_reminders').select('id', { count: 'exact', head: true }).eq('vehicle_id', journey.vehicle_id).eq('status', 'overdue'),
      ]);
      if (v) {
        vehicleCategory = v.category;
        evBatteryKwh = v.ev_battery_kwh ? Number(v.ev_battery_kwh) : null;
        mileageKm = v.mileage_km;
      }
      openIssues = count ?? 0;
    }
    const { data: pois } = await db.from('service_directory_pois').select('*').eq('category', vehicleCategory === 'ev' ? 'ev_charging' : 'fuel').limit(6);
    const weather = (journey.weather_summary as { temperatureC: number | null; precipitationMm: number | null; windSpeedKmh: number | null; condition: string; source: 'open_meteo_live' | 'unavailable' }) ?? {
      temperatureC: null, precipitationMm: null, windSpeedKmh: null, condition: 'Unavailable', source: 'unavailable',
    };
    const assessment = assessJourneyReadiness({
      distanceKm: Number(journey.distance_km ?? 0),
      vehicleCategory,
      evBatteryKwh,
      mileageKm,
      openIssuesCount: openIssues,
      weather,
      nearbyStopsCount: pois?.length ?? 0,
    });
    const { data: saved } = await db.from('journey_risks').insert({
      journey_id: journey.id,
      user_id: req.user!.id,
      ...assessment,
      suggested_stops: pois ?? [],
    }).select('*').single();
    res.json({ risk: saved });
  } catch (err) {
    next(err);
  }
});

// --- Provider Registration & Availability ---
protectedRouter.post('/providers/register', async (req, res, next) => {
  try {
    const payload = registerProviderSchema.parse(req.body);
    const db = dbFor(req);
    const { data, error } = await db.from('providers').insert({
      ...payload,
      owner_id: req.user!.id,
      verification_status: 'pending',
    }).select('*').single();
    if (error) throw error;
    await writeAudit(req, 'PROVIDER_REGISTERED', 'provider', data.id);
    res.status(201).json({ provider: data });
  } catch (err) {
    next(err);
  }
});

protectedRouter.put('/providers/availability', async (req, res, next) => {
  try {
    const isAvailable = Boolean(req.body?.is_available);
    const db = dbFor(req);
    const { data, error } = await db.from('providers').update({ is_available: isAvailable }).eq('owner_id', req.user!.id).select('*').single();
    if (error) throw error;
    res.json({ provider: data });
  } catch (err) {
    next(err);
  }
});

// --- Service Requests (idempotent creation + controlled 22-state transitions) ---
protectedRouter.post('/requests', async (req, res, next) => {
  try {
    const payload = createServiceRequestSchema.parse(req.body);
    const idempotencyKey = (req.headers['idempotency-key'] as string) || null;
    const db = dbFor(req);

    if (idempotencyKey) {
      const { data: existing } = await db.from('service_requests').select('*').eq('idempotency_key', idempotencyKey).eq('driver_id', req.user!.id).maybeSingle();
      if (existing) {
        res.status(200).json({ request: existing, idempotent_replay: true });
        return;
      }
    }

    const requestCode = `RR-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const { data: created, error } = await db.from('service_requests').insert({
      request_code: requestCode,
      idempotency_key: idempotencyKey,
      driver_id: req.user!.id,
      vehicle_id: payload.vehicle_id ?? null,
      diagnosis_report_id: payload.diagnosis_report_id ?? null,
      assigned_provider_id: payload.assigned_provider_id ?? null,
      is_emergency: payload.is_emergency,
      emergency_type: payload.emergency_type ?? null,
      service_category: payload.service_category,
      problem_description: payload.problem_description,
      attachment_paths: payload.attachment_paths ?? [],
      pickup_lat: payload.pickup_lat ?? null,
      pickup_lng: payload.pickup_lng ?? null,
      pickup_address: payload.pickup_address,
      location_consent: payload.location_consent,
      contact_preference: payload.contact_preference,
      status: 'REQUESTED',
    }).select('*').single();
    if (error) throw error;

    if (supabaseAdmin) {
      await supabaseAdmin.from('request_status_history').insert({
        request_id: created.id,
        from_status: null,
        to_status: 'REQUESTED',
        changed_by: req.user!.id,
        actor_role: req.user!.role,
        reason: payload.is_emergency ? 'Emergency SOS request created' : 'Assistance request created',
      });
      if (payload.multi_provider_roles?.length) {
        await supabaseAdmin.from('linked_service_tasks').insert(
          payload.multi_provider_roles.map((role) => ({
            parent_request_id: created.id,
            task_role: role,
            status: 'pending',
          }))
        );
      }
    }

    await writeAudit(req, 'REQUEST_CREATED', 'service_request', created.id, { emergency: payload.is_emergency });
    res.status(201).json({ request: created });
  } catch (err) {
    next(err);
  }
});

protectedRouter.get('/requests', async (req, res, next) => {
  try {
    const db = dbFor(req);
    const { data, error } = await db.from('service_requests').select('*').order('created_at', { ascending: false }).limit(50);
    if (error) throw error;
    res.json({ requests: data });
  } catch (err) {
    next(err);
  }
});

protectedRouter.get('/requests/:id', async (req, res, next) => {
  try {
    const db = dbFor(req);
    const { data, error } = await db.from('service_requests').select('*').eq('id', paramId(req.params.id)).single();
    if (error) throw error;
    const isOwner = data.driver_id === req.user!.id;
    const isAdmin = req.user!.role === 'admin';
    const redactLocation = !isOwner && !isAdmin && ['REQUESTED', 'PROVIDER_REJECTED', 'EXPIRED', 'ESCALATED', 'NO_PROVIDER_FOUND'].includes(data.status);
    const safeRequest = redactLocation
      ? { ...data, pickup_lat: null, pickup_lng: null, pickup_address: 'Coarse area redacted until request is accepted' }
      : data;

    const [{ data: history }, { data: quotations }, { data: tasks }] = await Promise.all([
      db.from('request_status_history').select('*').eq('request_id', paramId(req.params.id)).order('created_at'),
      db.from('quotations').select('*').eq('request_id', paramId(req.params.id)).order('created_at', { ascending: false }),
      db.from('linked_service_tasks').select('*').eq('parent_request_id', paramId(req.params.id)),
    ]);
    res.json({ request: safeRequest, history: history ?? [], quotations: quotations ?? [], linked_tasks: tasks ?? [] });
  } catch (err) {
    next(err);
  }
});

async function resolveCallerProvider(userId: string) {
  if (!supabaseAdmin) return null;
  const { data } = await supabaseAdmin
    .from('providers')
    .select('id, verification_status')
    .eq('owner_id', userId)
    .maybeSingle();
  return data;
}

async function transitionRequest(
  req: Request,
  requestId: string,
  toStatus: RequestStatus,
  actorRole: ActorRole,
  extra: Record<string, unknown> = {},
  reason?: string,
  opts: { allowUnassignedProvider?: boolean } = {}
) {
  if (!supabaseAdmin) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY required for server-authoritative state transitions');
  }
  const { data: current, error: fetchErr } = await supabaseAdmin.from('service_requests').select('*').eq('id', requestId).single();
  if (fetchErr || !current) throw new Error('Request not found');

  // Strict ownership / IDOR enforcement before state transition
  if (actorRole === 'driver' && current.driver_id !== req.user!.id) {
    throw new Error('Unauthorized: you do not own this assistance request');
  }
  if (actorRole === 'provider') {
    const prov = await resolveCallerProvider(req.user!.id);
    if (!prov || prov.verification_status !== 'verified') {
      throw new Error('Unauthorized: verified provider profile required');
    }
    const assigned = current.assigned_provider_id;
    if (!opts.allowUnassignedProvider && assigned !== prov.id) {
      throw new Error('Unauthorized: request is not assigned to your provider account');
    }
    if (opts.allowUnassignedProvider && assigned && assigned !== prov.id) {
      throw new Error('Unauthorized: request is already assigned to another provider');
    }
  }

  assertValidTransition(current.status as RequestStatus, toStatus, actorRole);

  const { data: updated, error: updErr } = await supabaseAdmin
    .from('service_requests')
    .update({ status: toStatus, version: Number(current.version) + 1, ...extra })
    .eq('id', requestId)
    .eq('version', current.version)
    .select('*')
    .single();
  if (updErr || !updated) throw new Error('Concurrent update conflict — please retry');

  await supabaseAdmin.from('request_status_history').insert({
    request_id: requestId,
    from_status: current.status,
    to_status: toStatus,
    changed_by: req.user!.id,
    actor_role: actorRole,
    reason: reason ?? null,
  });
  return updated;
}

protectedRouter.post('/requests/:id/cancel', async (req, res, next) => {
  try {
    const updated = await transitionRequest(req, paramId(req.params.id), 'CANCELLED', req.user!.role, {}, String(req.body?.reason ?? 'Cancelled by user'));
    res.json({ request: updated });
  } catch (err) { next(err); }
});

protectedRouter.post('/requests/:id/escalate', async (req, res, next) => {
  try {
    const updated = await transitionRequest(req, paramId(req.params.id), 'ESCALATED', req.user!.role, { escalation_reason: String(req.body?.reason ?? 'Manual escalation') }, 'Escalated');
    res.json({ request: updated });
  } catch (err) { next(err); }
});

protectedRouter.post('/requests/:id/accept', requireRole('provider', 'admin'), async (req, res, next) => {
  try {
    const prov = req.user!.role === 'provider' ? await resolveCallerProvider(req.user!.id) : null;
    const rawEta = req.body?.eta_minutes;
    const eta = rawEta === undefined || rawEta === null ? null : Math.max(1, Math.min(300, Math.round(Number(rawEta))));
    if (eta !== null && !Number.isFinite(eta)) {
      res.status(400).json({ error: 'Invalid eta_minutes value' });
      return;
    }
    const extra: Record<string, unknown> = { eta_minutes: eta };
    if (prov?.id) extra.assigned_provider_id = prov.id;
    const updated = await transitionRequest(req, paramId(req.params.id), 'PROVIDER_ACCEPTED', req.user!.role, extra, 'Provider accepted request', { allowUnassignedProvider: true });
    res.json({ request: updated });
  } catch (err) { next(err); }
});

protectedRouter.post('/requests/:id/reject', requireRole('provider', 'admin'), async (req, res, next) => {
  try {
    const updated = await transitionRequest(req, paramId(req.params.id), 'PROVIDER_REJECTED', req.user!.role, {}, String(req.body?.reason ?? 'Rejected by provider'));
    res.json({ request: updated });
  } catch (err) { next(err); }
});

protectedRouter.post('/requests/:id/arrived', requireRole('provider', 'admin'), async (req, res, next) => {
  try {
    const updated = await transitionRequest(req, paramId(req.params.id), 'ARRIVED', req.user!.role, {}, 'Provider arrived');
    res.json({ request: updated });
  } catch (err) { next(err); }
});

protectedRouter.post('/requests/:id/inspection', requireRole('provider', 'admin'), async (req, res, next) => {
  try {
    const updated = await transitionRequest(req, paramId(req.params.id), 'INSPECTION', req.user!.role, {}, 'Inspection started');
    res.json({ request: updated });
  } catch (err) { next(err); }
});

protectedRouter.post('/requests/:id/quotation', requireRole('provider', 'admin'), async (req, res, next) => {
  try {
    const payload = quotationSchema.parse(req.body);
    if (!supabaseAdmin) throw new Error('SUPABASE_SERVICE_ROLE_KEY required');
    const requestId = paramId(req.params.id);
    const prov = await resolveCallerProvider(req.user!.id);
    if (!prov && req.user!.role !== 'admin') throw new Error('Unauthorized: provider profile not found');

    // Verify ownership & valid pre-quote state BEFORE inserting quotation
    const updated = await transitionRequest(req, requestId, 'QUOTATION_PENDING', req.user!.role, {}, 'Quotation submitted');
    const totals = computeQuotationTotals({
      partsItems: payload.parts_items,
      labourCharge: payload.labour_charge,
      regionalMedianTotal: 3500,
    });
    const { data: quote, error } = await supabaseAdmin.from('quotations').insert({
      request_id: requestId,
      provider_id: prov?.id ?? updated.assigned_provider_id,
      inspection_report: payload.inspection_report,
      repair_description: payload.repair_description,
      parts_items: payload.parts_items,
      estimated_completion_hours: payload.estimated_completion_hours ?? null,
      ...totals,
      status: 'pending',
    }).select('*').single();
    if (error) throw error;
    res.status(201).json({ quotation: quote, request: updated });
  } catch (err) { next(err); }
});

protectedRouter.post('/requests/:id/quotation/respond', async (req, res, next) => {
  try {
    const requestId = paramId(req.params.id);
    const approved = Boolean(req.body?.approved);
    if (!supabaseAdmin) throw new Error('SUPABASE_SERVICE_ROLE_KEY required');
    const nextState: RequestStatus = approved ? 'APPROVED' : 'QUOTATION_REJECTED';
    const updated = await transitionRequest(req, requestId, nextState, req.user!.role, {}, String(req.body?.note ?? ''));
    if (req.body?.quotation_id) {
      await supabaseAdmin.from('quotations').update({
        status: approved ? 'approved' : 'rejected',
        driver_response_note: String(req.body?.note ?? ''),
        responded_at: new Date().toISOString(),
      }).eq('id', req.body.quotation_id).eq('request_id', requestId);
    }
    res.json({ request: updated });
  } catch (err) { next(err); }
});

protectedRouter.post('/requests/:id/complete', requireRole('provider', 'admin'), async (req, res, next) => {
  try {
    const updated = await transitionRequest(req, paramId(req.params.id), 'COMPLETION_PENDING', req.user!.role, {
      completion_notes: String(req.body?.notes ?? ''),
    }, 'Provider marked repair complete; awaiting driver confirmation');
    res.json({ request: updated });
  } catch (err) { next(err); }
});

protectedRouter.post('/requests/:id/confirm-completion', async (req, res, next) => {
  try {
    const updated = await transitionRequest(req, paramId(req.params.id), 'COMPLETED', req.user!.role, {}, 'Driver confirmed repair completion');
    res.json({ request: updated });
  } catch (err) { next(err); }
});

// --- Payments (amount ALWAYS derived server-side from approved quotation — never client-supplied!) ---
protectedRouter.post('/payments/create', async (req, res, next) => {
  try {
    if (!supabaseAdmin) throw new Error('SUPABASE_SERVICE_ROLE_KEY required');
    const requestId = typeof req.body?.request_id === 'string' ? req.body.request_id : '';
    const quotationId = typeof req.body?.quotation_id === 'string' ? req.body.quotation_id : '';
    if (!requestId || !quotationId) {
      res.status(400).json({ error: 'request_id and approved quotation_id are required' });
      return;
    }

    const { data: sr } = await supabaseAdmin.from('service_requests').select('id, driver_id, assigned_provider_id, status').eq('id', requestId).single();
    if (!sr || (sr.driver_id !== req.user!.id && req.user!.role !== 'admin')) {
      res.status(403).json({ error: 'Unauthorized: request does not belong to you' });
      return;
    }
    if (!['COMPLETED', 'PAYMENT_FAILED'].includes(sr.status)) {
      res.status(400).json({ error: 'Payment can only be initiated after driver confirms repair completion' });
      return;
    }

    const { data: qt } = await supabaseAdmin
      .from('quotations')
      .select('id, total_amount, status, request_id')
      .eq('id', quotationId)
      .eq('request_id', requestId)
      .eq('status', 'approved')
      .single();
    if (!qt) {
      res.status(400).json({ error: 'Approved quotation not found for this request' });
      return;
    }

    const authoritativeAmount = Number(qt.total_amount);
    if (!Number.isFinite(authoritativeAmount) || authoritativeAmount <= 0) {
      res.status(400).json({ error: 'Invalid quotation amount' });
      return;
    }

    const invoiceNumber = `INV-RR-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const order = await createGatewayOrder({ amountInr: authoritativeAmount, receipt: invoiceNumber });
    const { data, error } = await supabaseAdmin.from('transactions').insert({
      request_id: requestId,
      quotation_id: quotationId,
      payer_id: req.user!.id,
      provider_id: sr.assigned_provider_id,
      amount: authoritativeAmount,
      payment_gateway: order.gateway,
      gateway_order_id: order.gatewayOrderId,
      invoice_number: invoiceNumber,
      idempotency_key: (req.headers['idempotency-key'] as string) || null,
      status: 'pending',
    }).select('*').single();
    if (error) throw error;
    res.status(201).json({ transaction: data, sandbox_mode: order.gateway === 'sandbox_demo' });
  } catch (err) { next(err); }
});

protectedRouter.post('/payments/verify', async (req, res, next) => {
  try {
    if (!supabaseAdmin) throw new Error('SUPABASE_SERVICE_ROLE_KEY required');
    const { transaction_id, gateway_order_id, gateway_payment_id, gateway_signature } = req.body ?? {};
    const { data: tx } = await supabaseAdmin.from('transactions').select('*').eq('id', transaction_id).eq('payer_id', req.user!.id).single();
    if (!tx) { res.status(404).json({ error: 'Transaction not found' }); return; }

    let verified = false;
    if (tx.payment_gateway === 'sandbox_demo') {
      if (env.NODE_ENV === 'production') {
        res.status(403).json({ error: 'Sandbox payments are disabled in production' });
        return;
      }
      verified = true;
    } else {
      verified = verifyRazorpayPaymentSignature({
        orderId: String(gateway_order_id ?? tx.gateway_order_id),
        paymentId: String(gateway_payment_id ?? ''),
        signature: String(gateway_signature ?? ''),
      });
    }
    if (!verified) {
      await supabaseAdmin.from('transactions').update({ status: 'failed' }).eq('id', tx.id);
      res.status(400).json({ error: 'Payment signature verification failed' });
      return;
    }
    const { data: updated } = await supabaseAdmin.from('transactions').update({
      status: 'paid',
      gateway_payment_id: gateway_payment_id ?? `sandbox_pay_${crypto.randomBytes(4).toString('hex')}`,
    }).eq('id', tx.id).select('*').single();
    if (tx.request_id) {
      await transitionRequest(req, tx.request_id, 'PAYMENT_COMPLETED', 'system', {}, 'Payment verified');
    }
    res.json({ transaction: updated, sandbox_notice: tx.payment_gateway === 'sandbox_demo' ? 'Sandbox demo payment — no real money charged.' : undefined });
  } catch (err) { next(err); }
});

// --- Spare Parts Management ---
protectedRouter.post('/parts', requireRole('parts_business', 'admin'), async (req, res, next) => {
  try {
    const payload = partSchema.parse(req.body);
    const db = dbFor(req);
    const { data: biz } = await db.from('parts_businesses').select('id').eq('owner_id', req.user!.id).single();
    if (!biz && req.user!.role !== 'admin') throw new Error('Parts business profile not found');
    const { data, error } = await db.from('inventory_parts').insert({
      ...payload,
      business_id: biz?.id ?? req.body.business_id,
      last_inventory_updated_at: new Date().toISOString(),
    }).select('*').single();
    if (error) throw error;
    res.status(201).json({ part: data });
  } catch (err) { next(err); }
});

// --- Reviews & Complaints ---
protectedRouter.post('/reviews', async (req, res, next) => {
  try {
    const payload = reviewSchema.parse(req.body);
    const db = dbFor(req);
    const { data: sr } = await db.from('service_requests').select('assigned_provider_id').eq('id', payload.request_id).eq('driver_id', req.user!.id).single();
    if (!sr?.assigned_provider_id) throw new Error('Request not found or has no assigned provider');
    const { data, error } = await db.from('reviews').insert({
      request_id: payload.request_id,
      driver_id: req.user!.id,
      provider_id: sr.assigned_provider_id,
      rating: payload.rating,
      comment: payload.comment,
    }).select('*').single();
    if (error) throw error;
    res.status(201).json({ review: data });
  } catch (err) { next(err); }
});

protectedRouter.post('/complaints', async (req, res, next) => {
  try {
    const payload = complaintSchema.parse(req.body);
    const db = dbFor(req);
    const { data, error } = await db.from('complaints_disputes').insert({
      ...payload,
      reporter_id: req.user!.id,
    }).select('*').single();
    if (error) throw error;
    res.status(201).json({ complaint: data });
  } catch (err) { next(err); }
});

// --- Admin Controls ---
protectedRouter.get('/admin/overview', requireRole('admin'), async (req, res, next) => {
  try {
    const db = dbFor(req);
    const [users, providers, requests, complaints, logs] = await Promise.all([
      db.from('profiles').select('id, role, created_at', { count: 'exact' }).limit(20),
      db.from('providers').select('*').order('created_at', { ascending: false }).limit(50),
      db.from('service_requests').select('*').order('created_at', { ascending: false }).limit(50),
      db.from('complaints_disputes').select('*').order('created_at', { ascending: false }).limit(50),
      db.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(50),
    ]);
    res.json({
      usersCount: users.count ?? 0,
      providers: providers.data ?? [],
      requests: requests.data ?? [],
      complaints: complaints.data ?? [],
      audit_logs: logs.data ?? [],
    });
  } catch (err) { next(err); }
});

protectedRouter.put('/admin/providers/:id/verify', requireRole('admin'), async (req, res, next) => {
  try {
    const status = req.body?.verification_status;
    if (!['verified', 'rejected', 'suspended'].includes(status)) {
      res.status(400).json({ error: 'Invalid verification status' });
      return;
    }
    const db = dbFor(req);
    const { data, error } = await db.from('providers').update({ verification_status: status }).eq('id', req.params.id).select('*').single();
    if (error) throw error;
    await writeAudit(req, `PROVIDER_${status.toUpperCase()}`, 'provider', data.id);
    res.json({ provider: data });
  } catch (err) { next(err); }
});
