import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Mic, MicOff, Upload, AlertOctagon, Wrench } from 'lucide-react';
import { Badge, Button, Card, ErrorBanner, Field, inputCls } from '../components/ui/Common';
import { apiFetch } from '../services/api';
import { runClientSafetyTriage } from '../services/liveServices';
import { dbSaveDiagnosis, dbSaveServiceRequest } from '../services/dbSync';
import { useAppStore } from '../store/useAppStore';
import type { DiagnosisReport } from '../types';

export function DiagnosisPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { vehicles, selectedVehicleId, diagnoses, addDiagnosis, createRequest } = useAppStore();
  const vehicle = vehicles.find((v) => v.id === selectedVehicleId) ?? vehicles[0];

  const [symptomText, setSymptomText] = useState(params.get('q') ?? '');
  const [inputMode, setInputMode] = useState<'text' | 'voice' | 'warning_light_image' | 'problem_photo' | 'mixed'>('text');
  const [imagePreview, setImagePreview] = useState<{ base64: string; mime: string; name: string } | null>(null);
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<DiagnosisReport | null>(diagnoses[0] ?? null);

  const toggleVoice = () => {
    const w = window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any };
    const Rec = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Rec) {
      setError('Voice recognition is not supported in this browser. Type your symptom description instead.');
      return;
    }
    if (listening) {
      setListening(false);
      return;
    }
    try {
      const rec = new Rec();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? '';
        setSymptomText((prev) => (prev ? `${prev} ${transcript}` : transcript));
        setInputMode('voice');
        setListening(false);
      };
      rec.onerror = () => {
        setError('Microphone permission denied or unavailable. Please enter symptoms by text.');
        setListening(false);
      };
      rec.onend = () => setListening(false);
      setListening(true);
      rec.start();
    } catch {
      setError('Unable to start microphone input.');
      setListening(false);
    }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>, mode: 'warning_light_image' | 'problem_photo') => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Only JPEG, PNG, or WebP images are supported.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be 5 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const base64 = dataUrl.split(',')[1] ?? '';
      setImagePreview({ base64, mime: file.type, name: file.name });
      setInputMode(symptomText.trim() ? 'mixed' : mode);
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const runDiagnosis = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (symptomText.trim().length < 3 && !imagePreview) {
      setError('Describe the symptom or attach a dashboard warning-light photo.');
      return;
    }
    setLoading(true);
    try {
      const payload = {
        vehicle_category: vehicle?.category ?? 'car',
        vehicle_label: vehicle ? `${vehicle.year} ${vehicle.manufacturer} ${vehicle.model}` : 'Vehicle',
        input_mode: inputMode,
        symptom_text: symptomText.trim() || `Attached photo: ${imagePreview?.name ?? 'warning indicator'}`,
        ...(imagePreview ? { image_base64: imagePreview.base64, image_mime_type: imagePreview.mime } : {}),
      };
      let sourceEngine: 'gemini' | 'rule_based_fallback' = 'rule_based_fallback';
      let result: Omit<DiagnosisReport, 'id' | 'created_at' | 'input_mode' | 'symptom_text' | 'source_engine'>;

      const apiBase = (import.meta.env.VITE_API_URL as string | undefined) ?? '';
      const isHttpsRemoteApi = apiBase.startsWith('https://');
      const isLocalHost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

      if (isHttpsRemoteApi || isLocalHost) {
        try {
          const res = await apiFetch<{ source_engine: 'gemini' | 'rule_based_fallback'; report: typeof result }>('/api/diagnosis/preview', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          sourceEngine = res.source_engine;
          result = res.report;
        } catch {
          result = runClientSafetyTriage(payload.symptom_text, payload.vehicle_category);
          sourceEngine = 'rule_based_fallback';
        }
      } else {
        result = runClientSafetyTriage(payload.symptom_text, payload.vehicle_category);
        sourceEngine = 'rule_based_fallback';
      }

      const report: DiagnosisReport = {
        id: `diag_${Date.now()}`,
        created_at: new Date().toISOString(),
        vehicle_id: vehicle?.id ?? null,
        input_mode: inputMode,
        symptom_text: payload.symptom_text,
        source_engine: sourceEngine,
        ...result,
      };
      addDiagnosis(report);
      setActiveReport(report);
      void dbSaveDiagnosis(report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not analyze symptom.');
    } finally {
      setLoading(false);
    }
  };

  const createRequestFromReport = (report: DiagnosisReport) => {
    const req = createRequest({
      vehicle_label: vehicle ? `${vehicle.manufacturer} ${vehicle.model}` : 'Selected vehicle',
      service_category: report.recommended_service_category,
      is_emergency: report.do_not_drive,
      emergency_type: report.do_not_drive ? 'breakdown' : null,
      problem_description: report.symptom_text,
      pickup_address: 'Pending location confirmation',
      pickup_lat: 12.9716,
      pickup_lng: 77.5946,
    });
    void dbSaveServiceRequest(req, vehicle?.id);
    navigate(`/app/requests/${req.id}`);
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display m-0 text-[34px] font-medium leading-[1.12]">AI Vehicle Diagnosis</h1>
        <p className="m-0 mt-1 text-[14px] text-[var(--ink-secondary)]">
          Submit text, voice transcription, or warning-light photos for structured triage. Powered by Gemini on the backend when configured (falls back transparently to rule-based safety triage).
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <form onSubmit={runDiagnosis} className="flex flex-col gap-4">
            <Field label="Selected vehicle">
              <div className="surface-raised px-3 py-2.5 text-[14px]">
                {vehicle ? `${vehicle.year} ${vehicle.manufacturer} ${vehicle.model} (${vehicle.category})` : 'No vehicle registered'}
              </div>
            </Field>

            <Field label="Symptoms, noises, or warning lights">
              <textarea
                rows={4}
                className={inputCls}
                value={symptomText}
                onChange={(e) => setSymptomText(e.target.value)}
                placeholder="Example: Red brake warning light stayed on and pedal feels soft after going down a hill."
              />
            </Field>

            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={toggleVoice}>
                {listening ? <MicOff size={15} className="text-[var(--danger-ink)]" /> : <Mic size={15} />}
                {listening ? 'Stop voice' : 'Voice input'}
              </Button>
              <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-[9px] border border-[var(--border-strong)] bg-[var(--bg-raised)] px-3 text-[13px] font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]">
                <Upload size={15} aria-hidden="true" />
                Warning light photo
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => handleFile(e, 'warning_light_image')} />
              </label>
              <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-[9px] border border-[var(--border-strong)] bg-[var(--bg-raised)] px-3 text-[13px] font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]">
                <Upload size={15} aria-hidden="true" />
                Problem photo
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => handleFile(e, 'problem_photo')} />
              </label>
            </div>

            {imagePreview && (
              <div className="surface-raised flex items-center justify-between gap-2 px-3 py-2 text-[12px] text-[var(--ink-secondary)]">
                <span>Attached: {imagePreview.name}</span>
                <button type="button" className="text-[var(--accent-ink)]" onClick={() => setImagePreview(null)}>Remove</button>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 text-[12px]">
              {['Red brake light and soft pedal', 'White smoke from hood', 'Car clicks, battery dead', 'Flat rear tyre puncture', 'EV CCS2 charging stopped'].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setSymptomText(sample)}
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sunken)] px-2.5 py-1 text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--ink-primary)]"
                >
                  {sample}
                </button>
              ))}
            </div>

            {error && <ErrorBanner title="Could not complete diagnosis" message={error} />}

            <Button type="submit" variant="primary" size="lg" disabled={loading}>
              {loading ? 'Analyzing safely…' : 'Analyze symptoms'}
            </Button>
          </form>
        </Card>

        <div className="flex flex-col gap-5 lg:col-span-7">
          {!activeReport ? (
            <Card className="flex flex-col gap-2">
              <h2 className="font-display m-0 text-[24px] font-medium">Diagnosis report appears here</h2>
              <p className="m-0 text-[14px] text-[var(--ink-secondary)]">
                Each report returns possible causes, severity rating, safety precautions, recommended service category, potential spare parts, and a strict non-diagnosis disclaimer.
              </p>
            </Card>
          ) : (
            <Card className="flex flex-col gap-5">
              {activeReport.do_not_drive && (
                <div role="alert" className="flex items-start gap-3 rounded-[10px] border border-[var(--danger-border)] bg-[var(--danger-soft)] p-4">
                  <AlertOctagon size={20} className="mt-0.5 shrink-0 text-[var(--danger-ink)]" aria-hidden="true" />
                  <div>
                    <strong className="block text-[15px] text-[var(--ink-primary)]">Safety warning: do not continue driving</strong>
                    <span className="text-[13px] text-[var(--ink-secondary)]">
                      Stop safely out of traffic, turn on hazard lights, and request flatbed towing or call 112 if immediate danger exists.
                    </span>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={activeReport.severity === 'critical' ? 'sos' : activeReport.severity === 'high' ? 'amber' : 'safe'}>
                  Severity: {activeReport.severity}
                </Badge>
                <Badge tone={activeReport.source_engine === 'gemini' ? 'ev' : 'neutral'}>
                  {activeReport.source_engine === 'gemini' ? 'Live Gemini AI' : 'Rule-based fallback mode'}
                </Badge>
                {activeReport.inspection_recommended && <Badge tone="amber">Inspection recommended</Badge>}
              </div>

              <div>
                <h2 className="font-display m-0 text-[26px] font-medium">Diagnosis Report</h2>
                <p className="m-0 mt-1 text-[13px] text-[var(--ink-muted)]">Reported: “{activeReport.symptom_text}”</p>
                <p className="m-0 mt-3 text-[14px] leading-[1.6] text-[var(--ink-secondary)]">{activeReport.explanation}</p>
              </div>

              <div>
                <h3 className="m-0 mb-2 text-[14px] font-semibold">Possible causes</h3>
                <div className="flex flex-col gap-2">
                  {activeReport.possible_causes.map((c) => (
                    <div key={c.title} className="surface-raised flex flex-col gap-0.5 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-[14px]">{c.title}</strong>
                        <span className="text-[12px] text-[var(--accent-ink)]">{c.likelihood_band.replace('_', ' ')}</span>
                      </div>
                      <span className="text-[13px] text-[var(--ink-secondary)]">{c.notes}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="m-0 mb-2 text-[14px] font-semibold">Safety precautions</h3>
                  <ul className="m-0 flex flex-col gap-1.5 pl-4 text-[13px] text-[var(--ink-secondary)]">
                    {activeReport.safety_precautions.map((s) => <li key={s}>{s}</li>)}
                  </ul>
                </div>
                <div>
                  <h3 className="m-0 mb-2 text-[14px] font-semibold">Potential spare parts</h3>
                  <ul className="m-0 flex flex-col gap-1.5 pl-4 text-[13px] text-[var(--ink-secondary)]">
                    {activeReport.potential_spare_parts.map((p) => <li key={p}>{p}</li>)}
                  </ul>
                  <p className="m-0 mt-3 text-[13px] text-[var(--accent-ink)]">
                    Recommended category: <strong>{activeReport.recommended_service_category}</strong>
                  </p>
                </div>
              </div>

              <div className="rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-sunken)] p-3 text-[12px] text-[var(--ink-muted)]">
                {activeReport.disclaimer}
              </div>

              <div className="flex flex-wrap gap-3">
                <Button variant={activeReport.do_not_drive ? 'sos' : 'primary'} onClick={() => createRequestFromReport(activeReport)}>
                  <Wrench size={15} aria-hidden="true" />
                  Create {activeReport.do_not_drive ? 'Emergency Towing / Help Request' : 'Service Request'}
                </Button>
                <Button variant="secondary" onClick={() => navigate(`/app/services?service=${activeReport.recommended_service_category}`)}>
                  View matched providers
                </Button>
              </div>
            </Card>
          )}

          {diagnoses.length > 1 && (
            <Card>
              <h3 className="m-0 mb-3 text-[14px] font-semibold">Previous reports</h3>
              <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
                {diagnoses.slice(0, 5).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setActiveReport(d)}
                    className="flex items-center justify-between gap-2 py-2.5 text-left text-[13px] text-[var(--ink-secondary)] hover:text-[var(--accent-ink)]"
                  >
                    <span className="truncate">{d.symptom_text}</span>
                    <Badge tone={d.severity === 'critical' ? 'sos' : 'amber'}>{d.severity}</Badge>
                  </button>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
