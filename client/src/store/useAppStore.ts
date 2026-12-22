import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AppNotification,
  ComplaintItem,
  DiagnosisReport,
  EmergencyContact,
  HealthRecord,
  InsurancePolicy,
  LocalServiceRequest,
  MaintenanceReminder,
  PartOrder,
  RequestStatus,
  SparePart,
  UserRole,
  Vehicle,
  VehicleCategory,
} from '../types';

export const OFFLINE_HELPLINES = {
  region: 'India',
  unified: '112',
  ambulance: '108',
  highway_helpline: '1033',
  police: '100',
  fire: '101',
  note: 'Official public emergency services operate independently of RoadRescue AI dispatch.',
};

interface AppState {
  // Auth & workspace mode
  sessionUser: { id: string; email: string; fullName: string; role: UserRole } | null;
  demoMode: boolean;
  activePortal: UserRole;
  preferredLanguage: string;
  theme: 'light' | 'dark';
  motionPaused: boolean;
  onboardingComplete: boolean;
  setSessionUser: (user: AppState['sessionUser']) => void;
  setDemoMode: (val: boolean) => void;
  setActivePortal: (role: UserRole) => void;
  setPreferredLanguage: (lang: string) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  setMotionPaused: (val: boolean) => void;
  setOnboardingComplete: (val: boolean) => void;

  // Driver vehicles & active 3D showcase selection
  vehicles: Vehicle[];
  selectedVehicleId: string;
  addVehicle: (v: Omit<Vehicle, 'id'>) => Vehicle;
  updateVehicle: (id: string, patch: Partial<Vehicle>) => void;
  deleteVehicle: (id: string) => void;
  selectVehicle: (id: string) => void;
  loadSampleVehicles: () => void;
  activeCategory: VehicleCategory;
  setActiveCategory: (cat: VehicleCategory) => void;

  // Health & reminders (user-reported only — zero fake OBD-II)
  healthRecords: HealthRecord[];
  reminders: MaintenanceReminder[];
  addHealthRecord: (r: Omit<HealthRecord, 'id'>) => void;
  addReminder: (r: Omit<MaintenanceReminder, 'id'>) => void;
  toggleReminderStatus: (id: string) => void;

  // Insurance & Emergency contacts & Saved addresses
  insurancePolicies: InsurancePolicy[];
  emergencyContacts: EmergencyContact[];
  savedAddresses: Array<{ id: string; label: string; address: string }>;
  addInsurance: (p: Omit<InsurancePolicy, 'id'>) => void;
  addEmergencyContact: (c: Omit<EmergencyContact, 'id'>) => void;
  removeEmergencyContact: (id: string) => void;
  addSavedAddress: (a: { label: string; address: string }) => void;

  // Diagnoses
  diagnoses: DiagnosisReport[];
  addDiagnosis: (d: DiagnosisReport) => void;

  // Requests (end-to-end 22-state workflow)
  requests: LocalServiceRequest[];
  createRequest: (r: Omit<LocalServiceRequest, 'id' | 'request_code' | 'status' | 'created_at' | 'timeline' | 'provider_sharing_location'>) => LocalServiceRequest;
  transitionLocalRequest: (id: string, toStatus: RequestStatus, note: string, extra?: Partial<LocalServiceRequest>) => void;

  // Parts Orders & Merchant Inventory Overrides
  customParts: SparePart[];
  orders: PartOrder[];
  addCustomPart: (p: SparePart) => void;
  placePartOrder: (o: Omit<PartOrder, 'id' | 'order_code' | 'created_at' | 'delivery_status'>) => PartOrder;
  updateOrderStatus: (id: string, status: PartOrder['delivery_status']) => void;

  // Notifications & Complaints & Admin Matching Weights
  notifications: AppNotification[];
  pushNotification: (n: Omit<AppNotification, 'id' | 'is_read' | 'created_at'>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  complaints: ComplaintItem[];
  addComplaint: (c: Omit<ComplaintItem, 'id' | 'status' | 'created_at'>) => void;
  resolveComplaint: (id: string, status: ComplaintItem['status']) => void;

  matchWeights: { E: number; D: number; A: number; T: number; R: number };
  setMatchWeights: (w: AppState['matchWeights']) => void;
  providerAvailable: boolean;
  setProviderAvailable: (v: boolean) => void;
  hydrateUserData: (payload: {
    vehicles: Vehicle[];
    healthRecords: HealthRecord[];
    reminders: MaintenanceReminder[];
    insurancePolicies: InsurancePolicy[];
    emergencyContacts: EmergencyContact[];
    savedAddresses: Array<{ id: string; label: string; address: string }>;
    diagnoses: DiagnosisReport[];
  }) => void;
}

const uid = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 9)}`;

const INITIAL_VEHICLES: Vehicle[] = [
  {
    id: 'veh_demo_ev',
    category: 'ev',
    manufacturer: 'Tata',
    model: 'Nexon EV Empowered',
    year: 2025,
    registration_number: 'KA-01-EV-4821',
    fuel_type: 'electric',
    transmission: 'single_speed',
    mileage_km: 14200,
    ev_battery_kwh: 45,
    ev_connector_type: 'CCS2',
    tyre_brand: 'MRF Wanderer ECOTRED',
    tyre_replaced_date: '2025-02-10',
    battery_replaced_date: '2025-02-10',
    is_primary: true,
  },
  {
    id: 'veh_demo_bike',
    category: 'two_wheeler',
    manufacturer: 'Royal Enfield',
    model: 'Hunter 350',
    year: 2024,
    registration_number: 'KA-05-HN-1024',
    fuel_type: 'petrol',
    transmission: 'manual',
    mileage_km: 8450,
  },
];

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      sessionUser: null,
      demoMode: true,
      activePortal: 'driver',
      preferredLanguage: 'en',
      theme: 'light',
      motionPaused: false,
      onboardingComplete: false,

      setSessionUser: (sessionUser) => set({ sessionUser, demoMode: !sessionUser }),
      setDemoMode: (demoMode) => set({ demoMode }),
      setActivePortal: (activePortal) => set({ activePortal }),
      setPreferredLanguage: (preferredLanguage) => set({ preferredLanguage }),
      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((s) => ({ theme: s.theme === 'light' ? 'dark' : 'light' })),
      setMotionPaused: (motionPaused) => set({ motionPaused }),
      setOnboardingComplete: (onboardingComplete) => set({ onboardingComplete }),

      vehicles: [],
      selectedVehicleId: '',
      activeCategory: 'car',
      addVehicle: (v) => {
        const created: Vehicle = { ...v, id: uid('veh') };
        set((s) => ({ vehicles: [created, ...s.vehicles], selectedVehicleId: created.id, activeCategory: created.category }));
        return created;
      },
      updateVehicle: (id, patch) => set((s) => ({ vehicles: s.vehicles.map((v) => (v.id === id ? { ...v, ...patch } : v)) })),
      deleteVehicle: (id) => set((s) => {
        const next = s.vehicles.filter((v) => v.id !== id);
        return {
          vehicles: next,
          selectedVehicleId: next[0]?.id ?? '',
          activeCategory: next[0]?.category ?? 'car',
        };
      }),
      selectVehicle: (id) => {
        const v = get().vehicles.find((x) => x.id === id);
        set({ selectedVehicleId: id, activeCategory: v?.category ?? get().activeCategory });
      },
      loadSampleVehicles: () => set((s) => {
        if (s.vehicles.length > 0) return s;
        return {
          vehicles: INITIAL_VEHICLES,
          selectedVehicleId: INITIAL_VEHICLES[0]!.id,
          activeCategory: INITIAL_VEHICLES[0]!.category,
        };
      }),
      setActiveCategory: (activeCategory) => set({ activeCategory }),

      healthRecords: [],
      reminders: [],
      addHealthRecord: (r) => set((s) => ({ healthRecords: [{ ...r, id: uid('hlth') }, ...s.healthRecords] })),
      addReminder: (r) => set((s) => ({ reminders: [{ ...r, id: uid('rem') }, ...s.reminders] })),
      toggleReminderStatus: (id) => set((s) => ({
        reminders: s.reminders.map((r) => (r.id === id ? { ...r, status: r.status === 'completed' ? 'upcoming' : 'completed' } : r)),
      })),

      insurancePolicies: [],
      emergencyContacts: [
        { id: 'ec_1', name: 'Priya Sharma (sample)', phone: '+91-98000-00001', relationship: 'Family' },
      ],
      savedAddresses: [
        { id: 'addr_1', label: 'Home (sample)', address: 'Indiranagar 100ft Rd, Bengaluru' },
      ],
      addInsurance: (p) => set((s) => ({ insurancePolicies: [{ ...p, id: uid('ins') }, ...s.insurancePolicies] })),
      addEmergencyContact: (c) => set((s) => ({ emergencyContacts: [...s.emergencyContacts, { ...c, id: uid('ec') }] })),
      removeEmergencyContact: (id) => set((s) => ({ emergencyContacts: s.emergencyContacts.filter((x) => x.id !== id) })),
      addSavedAddress: (a) => set((s) => ({ savedAddresses: [...s.savedAddresses, { ...a, id: uid('addr') }] })),

      diagnoses: [],
      addDiagnosis: (d) => set((s) => ({ diagnoses: [d, ...s.diagnoses] })),

      requests: [],
      createRequest: (input) => {
        const code = `RR-2026-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        const now = new Date().toISOString();
        const created: LocalServiceRequest = {
          ...input,
          id: uid('req'),
          request_code: code,
          status: 'REQUESTED',
          provider_sharing_location: false,
          payment_status: 'unpaid',
          created_at: now,
          timeline: [{ status: 'REQUESTED', note: input.is_emergency ? 'Emergency SOS request queued' : 'Assistance request created', at: now }],
          is_demo_record: get().demoMode,
        };
        set((s) => ({
          requests: [created, ...s.requests],
          notifications: [
            {
              id: uid('notif'),
              category: input.is_emergency ? 'sos' : 'request',
              title: `${code} created`,
              body: `Status: REQUESTED — ${input.service_category} at ${input.pickup_address}.`,
              link_path: `/app/requests/${created.id}`,
              is_read: false,
              created_at: now,
            },
            ...s.notifications,
          ],
        }));
        return created;
      },
      transitionLocalRequest: (id, toStatus, note, extra) => set((s) => ({
        requests: s.requests.map((r) =>
          r.id === id
            ? {
                ...r,
                ...extra,
                status: toStatus,
                timeline: [...r.timeline, { status: toStatus, note, at: new Date().toISOString() }],
              }
            : r
        ),
        notifications: [
          {
            id: uid('notif'),
            category: 'request',
            title: `Status updated: ${toStatus.replace(/_/g, ' ')}`,
            body: note,
            link_path: `/app/requests/${id}`,
            is_read: false,
            created_at: new Date().toISOString(),
          },
          ...s.notifications,
        ],
      })),

      customParts: [],
      orders: [],
      addCustomPart: (p) => set((s) => ({ customParts: [p, ...s.customParts] })),
      placePartOrder: (o) => {
        const order: PartOrder = {
          ...o,
          id: uid('ord'),
          order_code: `ORD-2026-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
          delivery_status: 'pending',
          created_at: new Date().toISOString(),
        };
        set((s) => ({ orders: [order, ...s.orders] }));
        return order;
      },
      updateOrderStatus: (id, status) => set((s) => ({
        orders: s.orders.map((o) => (o.id === id ? { ...o, delivery_status: status } : o)),
      })),

      notifications: [
        {
          id: 'n_welcome',
          category: 'system',
          title: 'Demo workspace active',
          body: 'Live Supabase Auth & Postgres are connected. Unconfigured AI/payment keys run in labelled Sandbox Mode.',
          link_path: '/app/settings',
          is_read: false,
          created_at: new Date().toISOString(),
        },
      ],
      pushNotification: (n) => set((s) => ({
        notifications: [{ ...n, id: uid('notif'), is_read: false, created_at: new Date().toISOString() }, ...s.notifications],
      })),
      markNotificationRead: (id) => set((s) => ({
        notifications: s.notifications.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
      })),
      markAllNotificationsRead: () => set((s) => ({
        notifications: s.notifications.map((n) => ({ ...n, is_read: true })),
      })),

      complaints: [],
      addComplaint: (c) => set((s) => ({
        complaints: [{ ...c, id: uid('cmp'), status: 'open', created_at: new Date().toISOString() }, ...s.complaints],
      })),
      resolveComplaint: (id, status) => set((s) => ({
        complaints: s.complaints.map((c) => (c.id === id ? { ...c, status } : c)),
      })),

      matchWeights: { E: 0.30, D: 0.20, A: 0.20, T: 0.15, R: 0.15 },
      setMatchWeights: (matchWeights) => set({ matchWeights }),
      providerAvailable: true,
      setProviderAvailable: (providerAvailable) => set({ providerAvailable }),
      hydrateUserData: (payload) =>
        set((s) => ({
          vehicles: payload.vehicles.length ? payload.vehicles : s.vehicles,
          selectedVehicleId: payload.vehicles[0]?.id ?? s.selectedVehicleId,
          activeCategory: payload.vehicles[0]?.category ?? s.activeCategory,
          healthRecords: payload.healthRecords.length ? payload.healthRecords : s.healthRecords,
          reminders: payload.reminders.length ? payload.reminders : s.reminders,
          insurancePolicies: payload.insurancePolicies.length ? payload.insurancePolicies : s.insurancePolicies,
          emergencyContacts: payload.emergencyContacts.length ? payload.emergencyContacts : s.emergencyContacts,
          savedAddresses: payload.savedAddresses.length ? payload.savedAddresses : s.savedAddresses,
          diagnoses: payload.diagnoses.length ? payload.diagnoses : s.diagnoses,
        })),
    }),
    {
      name: 'roadrescue-ai-state-v1',
      version: 2,
      // Clear auto-seeded demo vehicles from v1 so users choose their own vehicle; preserve theme & real data
      migrate: (persisted: unknown, version: number) => {
        const state = (persisted ?? {}) as Partial<AppState>;
        if (version < 2) {
          const keptVehicles = (state.vehicles ?? []).filter((v) => !v.id.startsWith('veh_demo_'));
          const keptSelected = keptVehicles.some((v) => v.id === state.selectedVehicleId)
            ? state.selectedVehicleId ?? ''
            : keptVehicles[0]?.id ?? '';
          return {
            ...state,
            vehicles: keptVehicles,
            selectedVehicleId: keptSelected,
            healthRecords: (state.healthRecords ?? []).filter((r) => !r.vehicle_id.startsWith('veh_demo_')),
            reminders: (state.reminders ?? []).filter((r) => !r.vehicle_id.startsWith('veh_demo_')),
            insurancePolicies: (state.insurancePolicies ?? []).filter((p) => !p.vehicle_id.startsWith('veh_demo_')),
          };
        }
        return state;
      },
      // Never persist sessionUser / role in localStorage to prevent DevTools role spoofing
      partialize: (state) => ({
        onboardingComplete: state.onboardingComplete,
        preferredLanguage: state.preferredLanguage,
        theme: state.theme,
        motionPaused: state.motionPaused,
        vehicles: state.vehicles,
        selectedVehicleId: state.selectedVehicleId,
        activeCategory: state.activeCategory,
        healthRecords: state.healthRecords,
        reminders: state.reminders,
        insurancePolicies: state.insurancePolicies,
        emergencyContacts: state.emergencyContacts,
        savedAddresses: state.savedAddresses,
        diagnoses: state.diagnoses,
        requests: state.requests,
        customParts: state.customParts,
        orders: state.orders,
        notifications: state.notifications,
        complaints: state.complaints,
        matchWeights: state.matchWeights,
        providerAvailable: state.providerAvailable,
      }),
    }
  )
);
