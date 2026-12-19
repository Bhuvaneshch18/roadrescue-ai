export const REQUEST_STATUSES = [
  'REQUESTED',
  'PROVIDER_ACCEPTED',
  'PROVIDER_ON_THE_WAY',
  'ARRIVED',
  'INSPECTION',
  'QUOTATION_PENDING',
  'QUOTATION_REJECTED',
  'APPROVED',
  'REPAIR_IN_PROGRESS',
  'PARTIALLY_COMPLETED',
  'COMPLETION_PENDING',
  'COMPLETED',
  'PAYMENT_COMPLETED',
  'CANCELLED',
  'PROVIDER_REJECTED',
  'EXPIRED',
  'ESCALATED',
  'NO_PROVIDER_FOUND',
  'PAYMENT_FAILED',
  'REFUND_PENDING',
  'REFUNDED',
  'DISPUTED',
] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export type ActorRole = 'driver' | 'provider' | 'parts_business' | 'admin' | 'system';

interface EdgeRule {
  to: RequestStatus;
  roles: ActorRole[];
}

export const TRANSITION_MAP: Record<RequestStatus, EdgeRule[]> = {
  REQUESTED: [
    { to: 'PROVIDER_ACCEPTED', roles: ['provider', 'admin'] },
    { to: 'PROVIDER_REJECTED', roles: ['provider', 'system'] },
    { to: 'EXPIRED', roles: ['system', 'admin'] },
    { to: 'ESCALATED', roles: ['driver', 'system', 'admin'] },
    { to: 'NO_PROVIDER_FOUND', roles: ['system', 'admin'] },
    { to: 'CANCELLED', roles: ['driver', 'admin'] },
  ],
  PROVIDER_REJECTED: [
    { to: 'REQUESTED', roles: ['system', 'driver', 'admin'] },
    { to: 'ESCALATED', roles: ['driver', 'system', 'admin'] },
    { to: 'NO_PROVIDER_FOUND', roles: ['system', 'admin'] },
    { to: 'CANCELLED', roles: ['driver', 'admin'] },
  ],
  EXPIRED: [
    { to: 'REQUESTED', roles: ['system', 'driver', 'admin'] },
    { to: 'ESCALATED', roles: ['driver', 'system', 'admin'] },
    { to: 'NO_PROVIDER_FOUND', roles: ['system', 'admin'] },
    { to: 'CANCELLED', roles: ['driver', 'admin'] },
  ],
  ESCALATED: [
    { to: 'REQUESTED', roles: ['admin', 'system'] },
    { to: 'PROVIDER_ACCEPTED', roles: ['provider', 'admin'] },
    { to: 'NO_PROVIDER_FOUND', roles: ['admin', 'system'] },
    { to: 'CANCELLED', roles: ['driver', 'admin'] },
  ],
  NO_PROVIDER_FOUND: [
    { to: 'REQUESTED', roles: ['driver', 'admin'] },
    { to: 'ESCALATED', roles: ['driver', 'admin'] },
    { to: 'CANCELLED', roles: ['driver', 'admin'] },
  ],
  PROVIDER_ACCEPTED: [
    { to: 'PROVIDER_ON_THE_WAY', roles: ['provider', 'admin'] },
    { to: 'ARRIVED', roles: ['provider', 'admin'] },
    { to: 'ESCALATED', roles: ['driver', 'admin'] },
    { to: 'CANCELLED', roles: ['driver', 'admin'] },
  ],
  PROVIDER_ON_THE_WAY: [
    { to: 'ARRIVED', roles: ['provider', 'admin'] },
    { to: 'ESCALATED', roles: ['driver', 'admin'] },
    { to: 'CANCELLED', roles: ['driver', 'admin'] },
  ],
  ARRIVED: [
    { to: 'INSPECTION', roles: ['provider', 'admin'] },
    { to: 'DISPUTED', roles: ['driver', 'provider', 'admin'] },
    { to: 'CANCELLED', roles: ['driver', 'admin'] },
  ],
  INSPECTION: [
    { to: 'QUOTATION_PENDING', roles: ['provider', 'admin'] },
    { to: 'DISPUTED', roles: ['driver', 'provider', 'admin'] },
    { to: 'CANCELLED', roles: ['driver', 'admin'] },
  ],
  QUOTATION_PENDING: [
    { to: 'APPROVED', roles: ['driver', 'admin'] },
    { to: 'QUOTATION_REJECTED', roles: ['driver', 'admin'] },
    { to: 'DISPUTED', roles: ['driver', 'provider', 'admin'] },
    { to: 'CANCELLED', roles: ['driver', 'admin'] },
  ],
  QUOTATION_REJECTED: [
    { to: 'QUOTATION_PENDING', roles: ['provider', 'admin'] },
    { to: 'ESCALATED', roles: ['driver', 'admin'] },
    { to: 'CANCELLED', roles: ['driver', 'admin'] },
  ],
  APPROVED: [
    { to: 'REPAIR_IN_PROGRESS', roles: ['provider', 'admin'] },
    { to: 'DISPUTED', roles: ['driver', 'provider', 'admin'] },
    { to: 'CANCELLED', roles: ['driver', 'admin'] },
  ],
  REPAIR_IN_PROGRESS: [
    { to: 'PARTIALLY_COMPLETED', roles: ['provider', 'admin'] },
    { to: 'COMPLETION_PENDING', roles: ['provider', 'admin'] },
    { to: 'DISPUTED', roles: ['driver', 'provider', 'admin'] },
  ],
  PARTIALLY_COMPLETED: [
    { to: 'COMPLETION_PENDING', roles: ['provider', 'admin'] },
    { to: 'DISPUTED', roles: ['driver', 'provider', 'admin'] },
  ],
  COMPLETION_PENDING: [
    { to: 'COMPLETED', roles: ['driver', 'admin'] },
    { to: 'DISPUTED', roles: ['driver', 'provider', 'admin'] },
  ],
  COMPLETED: [
    { to: 'PAYMENT_COMPLETED', roles: ['system', 'driver', 'admin'] },
    { to: 'PAYMENT_FAILED', roles: ['system', 'admin'] },
    { to: 'DISPUTED', roles: ['driver', 'provider', 'admin'] },
  ],
  PAYMENT_FAILED: [
    { to: 'PAYMENT_COMPLETED', roles: ['system', 'driver', 'admin'] },
    { to: 'DISPUTED', roles: ['driver', 'admin'] },
    { to: 'CANCELLED', roles: ['admin'] },
  ],
  PAYMENT_COMPLETED: [
    { to: 'REFUND_PENDING', roles: ['driver', 'admin'] },
    { to: 'DISPUTED', roles: ['driver', 'provider', 'admin'] },
  ],
  REFUND_PENDING: [
    { to: 'REFUNDED', roles: ['admin', 'system'] },
    { to: 'DISPUTED', roles: ['driver', 'admin'] },
  ],
  DISPUTED: [
    { to: 'APPROVED', roles: ['admin'] },
    { to: 'COMPLETED', roles: ['admin'] },
    { to: 'REFUND_PENDING', roles: ['admin'] },
    { to: 'CANCELLED', roles: ['admin'] },
  ],
  REFUNDED: [],
  CANCELLED: [],
};

export function assertValidTransition(from: RequestStatus, to: RequestStatus, role: ActorRole): void {
  const allowed = TRANSITION_MAP[from] ?? [];
  const edge = allowed.find((e) => e.to === to);
  if (!edge) {
    throw new Error(`Invalid status transition from ${from} to ${to}`);
  }
  if (!edge.roles.includes(role)) {
    throw new Error(`Role "${role}" is not permitted to transition request from ${from} to ${to}`);
  }
}

export function canTransition(from: RequestStatus, to: RequestStatus, role: ActorRole): boolean {
  try {
    assertValidTransition(from, to, role);
    return true;
  } catch {
    return false;
  }
}
