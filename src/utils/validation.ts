import {
  AppSettings,
  ConsumptionDay,
  InventoryRule,
  MedicineBatch,
  MedSupplyState,
  ProcurementOrder,
  TransferRecord,
  UserProfile,
} from '../types/supply';
import { getTodayISO, isValidISODate, pairKey } from './dateUtils';

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;

export function sanitizeText(value: unknown, maxLength = 120): string {
  if (typeof value !== 'string') return '';
  return value.replace(CONTROL_CHARS_RE, '').trim().slice(0, maxLength);
}

export function toFiniteNonNegative(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return num;
}

export function toBoundedInt(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

export interface BatchInputValidation {
  valid: boolean;
  error?: string;
  cleanBatchNumber: string;
  cleanQuantity: number;
}

export function validateBatchInput(input: {
  facilityId: string;
  medicineId: string;
  batchNumber: string;
  quantity: unknown;
  expiryDate: string;
  validFacilityIds: Set<string>;
  validMedicineIds: Set<string>;
}): BatchInputValidation {
  const cleanBatchNumber = sanitizeText(input.batchNumber, 40).toUpperCase();
  const numQty = Number(input.quantity);

  if (!input.validFacilityIds.has(input.facilityId)) {
    return {
      valid: false,
      error: 'Please select a valid healthcare facility.',
      cleanBatchNumber,
      cleanQuantity: 0,
    };
  }
  if (!input.validMedicineIds.has(input.medicineId)) {
    return {
      valid: false,
      error: 'Please select a valid medicine.',
      cleanBatchNumber,
      cleanQuantity: 0,
    };
  }
  if (cleanBatchNumber.length < 2) {
    return {
      valid: false,
      error: 'Batch number must be at least 2 characters.',
      cleanBatchNumber,
      cleanQuantity: 0,
    };
  }
  if (!Number.isFinite(numQty) || numQty < 1 || numQty > 100000) {
    return {
      valid: false,
      error: 'Quantity must be between 1 and 100,000 units.',
      cleanBatchNumber,
      cleanQuantity: 0,
    };
  }
  if (!isValidISODate(input.expiryDate)) {
    return {
      valid: false,
      error: 'Please enter a valid expiry date.',
      cleanBatchNumber,
      cleanQuantity: 0,
    };
  }

  return {
    valid: true,
    cleanBatchNumber,
    cleanQuantity: Math.round(numQty),
  };
}

export function sanitizeStoredState(
  raw: unknown,
  fallbackSeed: MedSupplyState
): MedSupplyState | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<MedSupplyState>;

  if (
    !Array.isArray(candidate.facilities) ||
    !Array.isArray(candidate.medicines) ||
    !Array.isArray(candidate.batches)
  ) {
    return null;
  }

  const facilityIds = new Set(fallbackSeed.facilities.map((f) => f.id));
  const medicineIds = new Set(fallbackSeed.medicines.map((m) => m.id));

  // Ensure canonical facilities & medicines remain structurally valid
  const facilities =
    candidate.facilities.length > 0 &&
    candidate.facilities.every(
      (f) => f && typeof f.id === 'string' && typeof f.name === 'string' && f.transitHoursTo
    )
      ? candidate.facilities
      : fallbackSeed.facilities;

  const medicines =
    candidate.medicines.length > 0 &&
    candidate.medicines.every(
      (m) =>
        m &&
        typeof m.id === 'string' &&
        typeof m.name === 'string' &&
        typeof m.unit === 'string' &&
        Number.isFinite(m.supplierLeadDays)
    )
      ? candidate.medicines
      : fallbackSeed.medicines;

  const validFacilityIds = new Set(facilities.map((f) => f.id));
  const validMedicineIds = new Set(medicines.map((m) => m.id));

  const batches: MedicineBatch[] = [];
  for (const b of candidate.batches) {
    if (!b || typeof b !== 'object') continue;
    if (!validFacilityIds.has(b.facilityId) || !validMedicineIds.has(b.medicineId)) continue;
    if (!isValidISODate(b.expiryDate)) continue;
    const qty = toFiniteNonNegative(b.quantity, -1);
    if (qty < 0) continue;
    batches.push({
      id: sanitizeText(b.id, 60) || `batch-${batches.length + 1}`,
      batchNumber: sanitizeText(b.batchNumber, 40) || 'UNKNOWN',
      facilityId: b.facilityId,
      medicineId: b.medicineId,
      quantity: Math.round(qty),
      expiryDate: b.expiryDate,
      receivedDate: isValidISODate(b.receivedDate) ? b.receivedDate : getTodayISO(),
      quarantined: Boolean(b.quarantined),
    });
  }

  const rules: Record<string, InventoryRule> = { ...fallbackSeed.rules };
  if (candidate.rules && typeof candidate.rules === 'object') {
    for (const [k, r] of Object.entries(candidate.rules)) {
      if (!r || typeof r !== 'object') continue;
      if (!validFacilityIds.has(r.facilityId) || !validMedicineIds.has(r.medicineId)) continue;
      rules[k] = {
        facilityId: r.facilityId,
        medicineId: r.medicineId,
        safetyStock: toBoundedInt(r.safetyStock, 0, 100000, 30),
      };
    }
  }

  const consumptionHistory: Record<string, ConsumptionDay[]> = {
    ...fallbackSeed.consumptionHistory,
  };
  if (candidate.consumptionHistory && typeof candidate.consumptionHistory === 'object') {
    for (const [k, arr] of Object.entries(candidate.consumptionHistory)) {
      if (!Array.isArray(arr)) continue;
      const cleanDays: ConsumptionDay[] = arr
        .filter((d) => d && typeof d === 'object' && isValidISODate(d.date))
        .map((d) => ({
          date: d.date,
          units: Math.round(toFiniteNonNegative(d.units, 0)),
        }));
      if (cleanDays.length > 0) {
        consumptionHistory[k] = cleanDays;
      }
    }
  }

  const validTransferStatuses = new Set(['approved', 'in_transit', 'completed', 'declined']);
  const transfers: TransferRecord[] = Array.isArray(candidate.transfers)
    ? candidate.transfers
        .filter(
          (t) =>
            t &&
            typeof t === 'object' &&
            validMedicineIds.has(t.medicineId) &&
            validFacilityIds.has(t.fromFacilityId) &&
            validFacilityIds.has(t.toFacilityId) &&
            validTransferStatuses.has(t.status) &&
            isValidISODate(t.batchExpiryDate)
        )
        .map((t) => ({
          ...t,
          id: sanitizeText(t.id, 60) || `trf-${Math.random().toString(36).slice(2, 8)}`,
          quantity: toBoundedInt(t.quantity, 1, 100000, 1),
          transitHours: toBoundedInt(t.transitHours, 1, 240, 6),
          batchNumber: sanitizeText(t.batchNumber, 40) || 'BATCH',
          notes: sanitizeText(t.notes, 240),
        }))
    : fallbackSeed.transfers;

  const validPOStatuses = new Set(['ordered', 'received', 'cancelled']);
  const procurementOrders: ProcurementOrder[] = Array.isArray(candidate.procurementOrders)
    ? candidate.procurementOrders
        .filter(
          (po) =>
            po &&
            typeof po === 'object' &&
            validMedicineIds.has(po.medicineId) &&
            validFacilityIds.has(po.facilityId) &&
            validPOStatuses.has(po.status) &&
            isValidISODate(po.expectedArrivalDate)
        )
        .map((po) => ({
          ...po,
          id: sanitizeText(po.id, 60) || `po-${Math.random().toString(36).slice(2, 8)}`,
          quantity: toBoundedInt(po.quantity, 1, 100000, 10),
          leadTimeDays: toBoundedInt(po.leadTimeDays, 1, 90, 5),
          unitCost: toFiniteNonNegative(po.unitCost, 1),
          supplierName: sanitizeText(po.supplierName, 100) || 'Supplier',
          notes: sanitizeText(po.notes, 240),
        }))
    : fallbackSeed.procurementOrders;

  const declinedProposalKeys = Array.isArray(candidate.declinedProposalKeys)
    ? candidate.declinedProposalKeys.filter((k): k is string => typeof k === 'string')
    : [];

  const settingsRaw = (candidate.settings ?? {}) as Partial<AppSettings>;
  const settings: AppSettings = {
    targetCoverDays: toBoundedInt(
      settingsRaw.targetCoverDays,
      7,
      90,
      fallbackSeed.settings.targetCoverDays
    ),
    nearExpiryWarningDays: toBoundedInt(
      settingsRaw.nearExpiryWarningDays,
      14,
      120,
      fallbackSeed.settings.nearExpiryWarningDays
    ),
    shortageAlertDays: toBoundedInt(
      settingsRaw.shortageAlertDays,
      3,
      30,
      fallbackSeed.settings.shortageAlertDays
    ),
  };

  const profileRaw = (candidate.profile ?? {}) as Partial<UserProfile>;
  const profile: UserProfile = {
    name: sanitizeText(profileRaw.name, 80) || fallbackSeed.profile.name,
    role: sanitizeText(profileRaw.role, 80) || fallbackSeed.profile.role,
    email: sanitizeText(profileRaw.email, 120) || fallbackSeed.profile.email,
    primaryFacilityId: facilityIds.has(profileRaw.primaryFacilityId ?? '')
      ? (profileRaw.primaryFacilityId as string)
      : fallbackSeed.profile.primaryFacilityId,
  };

  // Ensure every pair has a rule key if missing
  for (const f of facilities) {
    for (const m of medicines) {
      const k = pairKey(f.id, m.id);
      if (!rules[k] && fallbackSeed.rules[k]) {
        rules[k] = fallbackSeed.rules[k];
      }
    }
  }

  return {
    seedAnchorDate: isValidISODate(candidate.seedAnchorDate)
      ? candidate.seedAnchorDate
      : fallbackSeed.seedAnchorDate,
    facilities,
    medicines,
    batches,
    consumptionHistory,
    rules,
    transfers,
    declinedProposalKeys,
    procurementOrders,
    profile,
    settings,
  };
}
