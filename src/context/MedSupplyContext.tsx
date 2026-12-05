import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { createSeedState } from '../data/seedData';
import {
  analyzeExpiryFEFO,
  buildAttentionAlerts,
  computeInventorySummaries,
  generateForecasts,
  generateProcurementSuggestions,
  generateTransferProposals,
  getSuggestedActionsForOverview,
} from '../engine/supplyEngine';
import {
  AppSettings,
  AttentionAlert,
  ExpiryBatchAnalysis,
  ForecastItem,
  InventoryItemSummary,
  MedicineBatch,
  MedSupplyState,
  ProcurementOrder,
  ProcurementSuggestion,
  TransferProposal,
  TransferRecord,
  UserProfile,
} from '../types/supply';
import { addDaysISO, diffDaysISO, getTodayISO, isValidISODate, pairKey } from '../utils/dateUtils';
import {
  sanitizeStoredState,
  sanitizeText,
  toBoundedInt,
  validateBatchInput,
} from '../utils/validation';

export const STORAGE_KEY = 'medsupply_platform_state_v2';

let idSequence = 0;
function nextId(prefix: string): string {
  idSequence += 1;
  return `${prefix}-${Date.now()}-${idSequence}`;
}

export interface ToastNotice {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'warning';
}

interface MedSupplyContextValue {
  state: MedSupplyState;
  todayISO: string;
  summaries: InventoryItemSummary[];
  proposals: TransferProposal[];
  forecasts: ForecastItem[];
  procurementSuggestions: ProcurementSuggestion[];
  expiryAnalyses: ExpiryBatchAnalysis[];
  attentionAlerts: AttentionAlert[];
  dismissedAlertIds: string[];
  overviewActions: ReturnType<typeof getSuggestedActionsForOverview>;
  toast: ToastNotice | null;
  dismissToast: () => void;
  dismissAlert: (alertId: string) => void;
  showToast: (message: string, tone?: ToastNotice['tone']) => void;
  addBatch: (input: {
    facilityId: string;
    medicineId: string;
    batchNumber: string;
    quantity: number;
    expiryDate: string;
  }) => boolean;
  updateBatchQuantity: (batchId: string, newQuantity: number) => void;
  updateSafetyStock: (facilityId: string, medicineId: string, safetyStock: number) => void;
  recordDailyUsage: (facilityId: string, medicineId: string, unitsUsed: number) => void;
  approveTransferProposal: (proposal: TransferProposal, quantity: number, notes?: string) => void;
  declineTransferProposal: (proposal: TransferProposal, reason?: string) => void;
  createManualTransfer: (input: {
    medicineId: string;
    fromFacilityId: string;
    toFacilityId: string;
    batchId: string;
    quantity: number;
    notes?: string;
  }) => boolean;
  completeTransfer: (transferId: string) => void;
  approveProcurement: (
    suggestion: ProcurementSuggestion,
    quantity: number,
    notes?: string
  ) => void;
  createManualProcurement: (input: {
    facilityId: string;
    medicineId: string;
    quantity: number;
    notes?: string;
  }) => boolean;
  receiveProcurementOrder: (orderId: string) => void;
  cancelProcurementOrder: (orderId: string) => void;
  quarantineBatch: (batchId: string) => void;
  executeExpiryTransfer: (analysis: ExpiryBatchAnalysis) => void;
  updateProfile: (profile: UserProfile) => void;
  updateSettings: (settings: AppSettings) => void;
  resetDemoData: () => void;
}

const MedSupplyContext = createContext<MedSupplyContextValue | null>(null);

export function loadInitialState(): MedSupplyState {
  const seed = createSeedState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      const sanitized = sanitizeStoredState(parsed, seed);
      if (sanitized) {
        return sanitized;
      }
    }
  } catch {
    // Fall back to fresh seed state if storage is unreadable or malformed
  }
  return seed;
}

export const MedSupplyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<MedSupplyState>(() => loadInitialState());
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>([]);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const todayISO = getTodayISO();

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota or restricted-storage errors gracefully
    }
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((message: string, tone: ToastNotice['tone'] = 'success') => {
    setToast({ id: nextId('toast'), message, tone });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const dismissAlert = useCallback((alertId: string) => {
    setDismissedAlertIds((prev) => (prev.includes(alertId) ? prev : [...prev, alertId]));
  }, []);

  const summaries = useMemo(() => computeInventorySummaries(state, todayISO), [state, todayISO]);

  const proposals = useMemo(
    () => generateTransferProposals(state, summaries),
    [state, summaries]
  );

  const forecasts = useMemo(
    () => generateForecasts(state, summaries, proposals),
    [state, summaries, proposals]
  );

  const procurementSuggestions = useMemo(
    () => generateProcurementSuggestions(state, summaries, proposals),
    [state, summaries, proposals]
  );

  const expiryAnalyses = useMemo(
    () => analyzeExpiryFEFO(state, summaries),
    [state, summaries]
  );

  const allAttentionAlerts = useMemo(
    () => buildAttentionAlerts(summaries, proposals, procurementSuggestions, expiryAnalyses),
    [summaries, proposals, procurementSuggestions, expiryAnalyses]
  );

  const attentionAlerts = useMemo(
    () => allAttentionAlerts.filter((a) => !dismissedAlertIds.includes(a.id)),
    [allAttentionAlerts, dismissedAlertIds]
  );

  const overviewActions = useMemo(
    () => getSuggestedActionsForOverview(proposals, procurementSuggestions, expiryAnalyses),
    [proposals, procurementSuggestions, expiryAnalyses]
  );

  const addBatch: MedSupplyContextValue['addBatch'] = useCallback(
    ({ facilityId, medicineId, batchNumber, quantity, expiryDate }) => {
      const validFacilityIds = new Set(state.facilities.map((f) => f.id));
      const validMedicineIds = new Set(state.medicines.map((m) => m.id));
      const validation = validateBatchInput({
        facilityId,
        medicineId,
        batchNumber,
        quantity,
        expiryDate,
        validFacilityIds,
        validMedicineIds,
      });

      if (!validation.valid) {
        showToast(validation.error ?? 'Invalid batch details.', 'warning');
        return false;
      }

      const newBatch: MedicineBatch = {
        id: nextId('batch'),
        batchNumber: validation.cleanBatchNumber,
        facilityId,
        medicineId,
        quantity: validation.cleanQuantity,
        expiryDate,
        receivedDate: todayISO,
      };
      setState((prev) => ({
        ...prev,
        batches: [...prev.batches, newBatch],
      }));
      const med = state.medicines.find((m) => m.id === medicineId);
      const fac = state.facilities.find((f) => f.id === facilityId);
      showToast(
        `Added ${validation.cleanQuantity} ${med?.unit ?? 'units'} of ${med?.name ?? 'medicine'} to ${fac?.shortName ?? 'facility'}.`
      );
      return true;
    },
    [state.facilities, state.medicines, todayISO, showToast]
  );

  const updateBatchQuantity: MedSupplyContextValue['updateBatchQuantity'] = useCallback(
    (batchId, newQuantity) => {
      if (!Number.isFinite(newQuantity) || newQuantity < 0) {
        showToast('Batch quantity must be 0 or greater.', 'warning');
        return;
      }
      const cleanQty = toBoundedInt(newQuantity, 0, 100000, 0);
      setState((prev) => ({
        ...prev,
        batches: prev.batches.map((b) => (b.id === batchId ? { ...b, quantity: cleanQty } : b)),
      }));
      showToast('Batch stock quantity updated.');
    },
    [showToast]
  );

  const updateSafetyStock: MedSupplyContextValue['updateSafetyStock'] = useCallback(
    (facilityId, medicineId, safetyStock) => {
      if (!Number.isFinite(safetyStock) || safetyStock < 0) {
        showToast('Minimum safety stock cannot be negative.', 'warning');
        return;
      }
      const clean = toBoundedInt(safetyStock, 0, 100000, 0);
      const key = pairKey(facilityId, medicineId);
      setState((prev) => ({
        ...prev,
        rules: {
          ...prev.rules,
          [key]: { facilityId, medicineId, safetyStock: clean },
        },
      }));
      showToast('Minimum safety stock updated.');
    },
    [showToast]
  );

  const recordDailyUsage: MedSupplyContextValue['recordDailyUsage'] = useCallback(
    (facilityId, medicineId, unitsUsed) => {
      if (!Number.isFinite(unitsUsed) || unitsUsed <= 0) {
        showToast('Dispensed units must be at least 1.', 'warning');
        return;
      }
      const cleanUsed = toBoundedInt(unitsUsed, 1, 100000, 1);
      const key = pairKey(facilityId, medicineId);

      setState((prev) => {
        let remainingToDeduct = cleanUsed;
        const eligibleIds = prev.batches
          .filter(
            (b) =>
              b.facilityId === facilityId &&
              b.medicineId === medicineId &&
              !b.quarantined &&
              b.quantity > 0 &&
              isValidISODate(b.expiryDate) &&
              b.expiryDate > todayISO
          )
          .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
          .map((b) => b.id);

        const deductions: Record<string, number> = {};
        for (const id of eligibleIds) {
          if (remainingToDeduct <= 0) break;
          const batch = prev.batches.find((b) => b.id === id);
          if (!batch) continue;
          const take = Math.min(batch.quantity, remainingToDeduct);
          deductions[id] = take;
          remainingToDeduct -= take;
        }

        const actualDispensed = cleanUsed - remainingToDeduct;
        const updatedBatches = prev.batches.map((b) =>
          deductions[b.id] ? { ...b, quantity: b.quantity - deductions[b.id] } : b
        );

        const existingHistory = prev.consumptionHistory[key] ?? [];
        const hasToday = existingHistory.some((d) => d.date === todayISO);
        const updatedHistory = hasToday
          ? existingHistory.map((d) =>
              d.date === todayISO ? { ...d, units: d.units + actualDispensed } : d
            )
          : [...existingHistory, { date: todayISO, units: actualDispensed }];

        return {
          ...prev,
          batches: updatedBatches,
          consumptionHistory: {
            ...prev.consumptionHistory,
            [key]: updatedHistory,
          },
        };
      });
      showToast(`Recorded ${cleanUsed} units dispensed using FEFO priority.`);
    },
    [todayISO, showToast]
  );

  const approveTransferProposal: MedSupplyContextValue['approveTransferProposal'] = useCallback(
    (proposal, quantity, notes) => {
      if (!Number.isFinite(quantity) || quantity <= 0) {
        showToast('Transfer quantity must be at least 1.', 'warning');
        return;
      }
      const qty = toBoundedInt(quantity, 1, proposal.maxSafeQuantity, proposal.recommendedQuantity);
      const cleanNotes = sanitizeText(notes, 240);

      setState((prev) => {
        const currentBatch = prev.batches.find((b) => b.id === proposal.selectedBatch.id);
        if (!currentBatch || currentBatch.quarantined || currentBatch.quantity < qty) {
          return prev;
        }
        const daysLeft = diffDaysISO(todayISO, currentBatch.expiryDate);
        if (daysLeft === null || daysLeft <= 0) {
          return prev;
        }

        const record: TransferRecord = {
          id: nextId('trf'),
          medicineId: proposal.medicine.id,
          fromFacilityId: proposal.fromFacility.id,
          toFacilityId: proposal.toFacility.id,
          quantity: qty,
          batchId: proposal.selectedBatch.id,
          batchNumber: proposal.selectedBatch.batchNumber,
          batchExpiryDate: proposal.selectedBatch.expiryDate,
          transitHours: proposal.transitHours,
          status: 'in_transit',
          createdAt: todayISO,
          updatedAt: todayISO,
          notes:
            cleanNotes ||
            `Approved redistribution to prevent shortage at ${proposal.toFacility.shortName}.`,
          proposalKey: proposal.proposalKey,
        };

        return {
          ...prev,
          batches: prev.batches.map((b) =>
            b.id === proposal.selectedBatch.id
              ? { ...b, quantity: Math.max(0, b.quantity - qty) }
              : b
          ),
          transfers: [record, ...prev.transfers],
        };
      });

      showToast(
        `Transfer approved: ${qty} ${proposal.medicine.unit} of ${proposal.medicine.name} heading to ${proposal.toFacility.shortName}.`
      );
    },
    [todayISO, showToast]
  );

  const declineTransferProposal: MedSupplyContextValue['declineTransferProposal'] = useCallback(
    (proposal, reason) => {
      const cleanReason = sanitizeText(reason, 240);
      const declinedRecord: TransferRecord = {
        id: nextId('trf-dec'),
        medicineId: proposal.medicine.id,
        fromFacilityId: proposal.fromFacility.id,
        toFacilityId: proposal.toFacility.id,
        quantity: proposal.recommendedQuantity,
        batchId: proposal.selectedBatch.id,
        batchNumber: proposal.selectedBatch.batchNumber,
        batchExpiryDate: proposal.selectedBatch.expiryDate,
        transitHours: proposal.transitHours,
        status: 'declined',
        createdAt: todayISO,
        updatedAt: todayISO,
        notes: cleanReason || 'Declined by pharmacy coordinator.',
        proposalKey: proposal.proposalKey,
      };

      setState((prev) => ({
        ...prev,
        declinedProposalKeys: prev.declinedProposalKeys.includes(proposal.proposalKey)
          ? prev.declinedProposalKeys
          : [...prev.declinedProposalKeys, proposal.proposalKey],
        transfers: [declinedRecord, ...prev.transfers],
      }));
      showToast('Transfer proposal declined.', 'info');
    },
    [todayISO, showToast]
  );

  const createManualTransfer: MedSupplyContextValue['createManualTransfer'] = useCallback(
    ({ medicineId, fromFacilityId, toFacilityId, batchId, quantity, notes }) => {
      if (fromFacilityId === toFacilityId) {
        showToast('Source and destination facilities must differ.', 'warning');
        return false;
      }
      if (!Number.isFinite(quantity) || quantity <= 0) {
        showToast('Transfer quantity must be at least 1.', 'warning');
        return false;
      }

      const batch = state.batches.find((b) => b.id === batchId);
      const fromFac = state.facilities.find((f) => f.id === fromFacilityId);
      const toFac = state.facilities.find((f) => f.id === toFacilityId);
      const med = state.medicines.find((m) => m.id === medicineId);
      if (!batch || !fromFac || !toFac || !med || batch.quarantined) {
        showToast('Selected batch or facility is unavailable.', 'warning');
        return false;
      }
      if (batch.facilityId !== fromFacilityId || batch.medicineId !== medicineId) {
        showToast('Batch does not belong to the selected source facility or medicine.', 'warning');
        return false;
      }

      const daysLeft = diffDaysISO(todayISO, batch.expiryDate);
      const transitHours = fromFac.transitHoursTo[toFacilityId] ?? 6;
      const minRequiredDays = Math.ceil(transitHours / 24) + 1;
      if (daysLeft === null || daysLeft <= minRequiredDays) {
        showToast('Cannot transfer expired or near-expired stock.', 'warning');
        return false;
      }

      // Enforce donor safety reserve at the state layer too
      const sourceSummary = summaries.find(
        (s) => s.facility.id === fromFacilityId && s.medicine.id === medicineId
      );
      const safeSurplus = sourceSummary
        ? Math.max(0, Math.floor(sourceSummary.usableStock - sourceSummary.safetyStock))
        : batch.quantity;
      const maxAllowed = Math.min(batch.quantity, safeSurplus);
      if (maxAllowed <= 0) {
        showToast('Transfer blocked: source facility has no surplus above safety stock.', 'warning');
        return false;
      }

      const qty = toBoundedInt(quantity, 1, maxAllowed, maxAllowed);
      const cleanNotes = sanitizeText(notes, 240);

      const record: TransferRecord = {
        id: nextId('trf'),
        medicineId,
        fromFacilityId,
        toFacilityId,
        quantity: qty,
        batchId: batch.id,
        batchNumber: batch.batchNumber,
        batchExpiryDate: batch.expiryDate,
        transitHours,
        status: 'in_transit',
        createdAt: todayISO,
        updatedAt: todayISO,
        notes: cleanNotes || `Manual inter-facility transfer from ${fromFac.shortName}.`,
      };

      setState((prev) => ({
        ...prev,
        batches: prev.batches.map((b) =>
          b.id === batch.id ? { ...b, quantity: Math.max(0, b.quantity - qty) } : b
        ),
        transfers: [record, ...prev.transfers],
      }));

      showToast(
        `Dispatched ${qty} ${med.unit} of ${med.name} from ${fromFac.shortName} to ${toFac.shortName}.`
      );
      return true;
    },
    [state.batches, state.facilities, state.medicines, summaries, todayISO, showToast]
  );

  const completeTransfer: MedSupplyContextValue['completeTransfer'] = useCallback(
    (transferId) => {
      let deliveredInfo: { qty: number; unit: string; name: string; toName: string } | null = null;

      setState((prev) => {
        const trf = prev.transfers.find((t) => t.id === transferId);
        if (!trf || (trf.status !== 'in_transit' && trf.status !== 'approved')) {
          return prev;
        }

        const med = prev.medicines.find((m) => m.id === trf.medicineId);
        const toFac = prev.facilities.find((f) => f.id === trf.toFacilityId);
        deliveredInfo = {
          qty: trf.quantity,
          unit: med?.unit ?? 'units',
          name: med?.name ?? 'medicine',
          toName: toFac?.shortName ?? 'destination',
        };

        const arrivingBatch: MedicineBatch = {
          id: nextId('batch-trf'),
          batchNumber: trf.batchNumber,
          facilityId: trf.toFacilityId,
          medicineId: trf.medicineId,
          quantity: trf.quantity,
          expiryDate: trf.batchExpiryDate,
          receivedDate: todayISO,
        };

        return {
          ...prev,
          batches: [...prev.batches, arrivingBatch],
          transfers: prev.transfers.map((t) =>
            t.id === transferId ? { ...t, status: 'completed', updatedAt: todayISO } : t
          ),
        };
      });

      if (deliveredInfo) {
        const info = deliveredInfo as { qty: number; unit: string; name: string; toName: string };
        showToast(`Received ${info.qty} ${info.unit} of ${info.name} at ${info.toName}.`);
      }
    },
    [todayISO, showToast]
  );

  const approveProcurement: MedSupplyContextValue['approveProcurement'] = useCallback(
    (suggestion, quantity, notes) => {
      if (!Number.isFinite(quantity) || quantity <= 0) {
        showToast('Order quantity must be at least 1.', 'warning');
        return;
      }
      const qty = toBoundedInt(quantity, 1, 100000, suggestion.suggestedQuantity);
      const cleanNotes = sanitizeText(notes, 240);
      const order: ProcurementOrder = {
        id: nextId('po'),
        medicineId: suggestion.medicine.id,
        facilityId: suggestion.facility.id,
        quantity: qty,
        supplierName: suggestion.medicine.supplierName,
        leadTimeDays: suggestion.leadTimeDays,
        unitCost: suggestion.medicine.unitCost,
        status: 'ordered',
        createdAt: todayISO,
        expectedArrivalDate: addDaysISO(todayISO, suggestion.leadTimeDays),
        notes: cleanNotes || `Replenishment for ${suggestion.facility.shortName}.`,
      };

      setState((prev) => ({
        ...prev,
        procurementOrders: [order, ...prev.procurementOrders],
      }));

      showToast(
        `Order placed: ${qty} ${suggestion.medicine.unit} of ${suggestion.medicine.name} for ${suggestion.facility.shortName}.`
      );
    },
    [todayISO, showToast]
  );

  const createManualProcurement: MedSupplyContextValue['createManualProcurement'] = useCallback(
    ({ facilityId, medicineId, quantity, notes }) => {
      const med = state.medicines.find((m) => m.id === medicineId);
      const fac = state.facilities.find((f) => f.id === facilityId);
      if (!med || !fac || !Number.isFinite(quantity) || quantity <= 0) {
        showToast('Please provide valid facility, medicine, and positive quantity.', 'warning');
        return false;
      }
      const qty = toBoundedInt(quantity, 1, 100000, 10);
      const cleanNotes = sanitizeText(notes, 240);

      const order: ProcurementOrder = {
        id: nextId('po'),
        medicineId,
        facilityId,
        quantity: qty,
        supplierName: med.supplierName,
        leadTimeDays: med.supplierLeadDays,
        unitCost: med.unitCost,
        status: 'ordered',
        createdAt: todayISO,
        expectedArrivalDate: addDaysISO(todayISO, med.supplierLeadDays),
        notes: cleanNotes || `Manual order for ${fac.shortName}.`,
      };

      setState((prev) => ({
        ...prev,
        procurementOrders: [order, ...prev.procurementOrders],
      }));
      showToast(`Order placed for ${qty} ${med.unit} of ${med.name}.`);
      return true;
    },
    [state.medicines, state.facilities, todayISO, showToast]
  );

  const receiveProcurementOrder: MedSupplyContextValue['receiveProcurementOrder'] = useCallback(
    (orderId) => {
      let receivedInfo: { qty: number; unit: string; name: string; facName: string } | null = null;

      setState((prev) => {
        const order = prev.procurementOrders.find((po) => po.id === orderId);
        if (!order || order.status !== 'ordered') return prev;

        const med = prev.medicines.find((m) => m.id === order.medicineId);
        const fac = prev.facilities.find((f) => f.id === order.facilityId);
        receivedInfo = {
          qty: order.quantity,
          unit: med?.unit ?? 'units',
          name: med?.name ?? 'medicine',
          facName: fac?.shortName ?? 'facility',
        };

        const batchNum = `SUP-${String(Date.now()).slice(-4)}`;
        const newBatch: MedicineBatch = {
          id: nextId('batch-po'),
          batchNumber: batchNum,
          facilityId: order.facilityId,
          medicineId: order.medicineId,
          quantity: order.quantity,
          expiryDate: addDaysISO(todayISO, 365),
          receivedDate: todayISO,
        };

        return {
          ...prev,
          batches: [...prev.batches, newBatch],
          procurementOrders: prev.procurementOrders.map((po) =>
            po.id === orderId ? { ...po, status: 'received' } : po
          ),
        };
      });

      if (receivedInfo) {
        const info = receivedInfo as { qty: number; unit: string; name: string; facName: string };
        showToast(`Delivered ${info.qty} ${info.unit} of ${info.name} into ${info.facName} stock.`);
      }
    },
    [todayISO, showToast]
  );

  const cancelProcurementOrder: MedSupplyContextValue['cancelProcurementOrder'] = useCallback(
    (orderId) => {
      setState((prev) => ({
        ...prev,
        procurementOrders: prev.procurementOrders.map((po) =>
          po.id === orderId && po.status === 'ordered' ? { ...po, status: 'cancelled' } : po
        ),
      }));
      showToast('Purchase order cancelled.', 'info');
    },
    [showToast]
  );

  const quarantineBatch: MedSupplyContextValue['quarantineBatch'] = useCallback(
    (batchId) => {
      setState((prev) => ({
        ...prev,
        batches: prev.batches.map((b) => (b.id === batchId ? { ...b, quarantined: true } : b)),
      }));
      showToast('Batch moved to quarantine and removed from active stock.');
    },
    [showToast]
  );

  const executeExpiryTransfer: MedSupplyContextValue['executeExpiryTransfer'] = useCallback(
    (analysis) => {
      if (!analysis.transferTargetFacility || !analysis.transferableQty) return;
      if (analysis.daysUntilExpiry <= 0) {
        showToast('Expired batches cannot be transferred.', 'warning');
        return;
      }

      const target = analysis.transferTargetFacility;
      const qty = Math.min(analysis.transferableQty, analysis.batch.quantity);
      const transitHours = analysis.facility.transitHoursTo[target.id] ?? 6;

      const record: TransferRecord = {
        id: nextId('trf-exp'),
        medicineId: analysis.medicine.id,
        fromFacilityId: analysis.facility.id,
        toFacilityId: target.id,
        quantity: qty,
        batchId: analysis.batch.id,
        batchNumber: analysis.batch.batchNumber,
        batchExpiryDate: analysis.batch.expiryDate,
        transitHours,
        status: 'in_transit',
        createdAt: todayISO,
        updatedAt: todayISO,
        notes: `FEFO expiry prevention transfer (${analysis.daysUntilExpiry} days shelf life left).`,
      };

      setState((prev) => ({
        ...prev,
        batches: prev.batches.map((b) =>
          b.id === analysis.batch.id ? { ...b, quantity: Math.max(0, b.quantity - qty) } : b
        ),
        transfers: [record, ...prev.transfers],
      }));

      showToast(
        `Moved ${qty} ${analysis.medicine.unit} (Batch ${analysis.batch.batchNumber}) toward ${target.shortName} before expiry.`
      );
    },
    [todayISO, showToast]
  );

  const updateProfile: MedSupplyContextValue['updateProfile'] = useCallback(
    (profile) => {
      const cleanProfile: UserProfile = {
        name: sanitizeText(profile.name, 80) || 'Clinical Pharmacist',
        role: sanitizeText(profile.role, 80) || 'Clinical Pharmacist',
        email: sanitizeText(profile.email, 120),
        primaryFacilityId: profile.primaryFacilityId,
      };
      setState((prev) => ({ ...prev, profile: cleanProfile }));
      showToast('Profile details saved.');
    },
    [showToast]
  );

  const updateSettings: MedSupplyContextValue['updateSettings'] = useCallback(
    (settings) => {
      const cleanSettings: AppSettings = {
        targetCoverDays: toBoundedInt(settings.targetCoverDays, 7, 90, 30),
        nearExpiryWarningDays: toBoundedInt(settings.nearExpiryWarningDays, 14, 120, 45),
        shortageAlertDays: toBoundedInt(settings.shortageAlertDays, 3, 30, 10),
      };
      setState((prev) => ({ ...prev, settings: cleanSettings }));
      showToast('Planning thresholds updated.');
    },
    [showToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedState();
    setState(fresh);
    setDismissedAlertIds([]);
    showToast('Network sample data restored to default state.', 'info');
  }, [showToast]);

  const contextValue = useMemo<MedSupplyContextValue>(
    () => ({
      state,
      todayISO,
      summaries,
      proposals,
      forecasts,
      procurementSuggestions,
      expiryAnalyses,
      attentionAlerts,
      dismissedAlertIds,
      overviewActions,
      toast,
      dismissToast,
      dismissAlert,
      showToast,
      addBatch,
      updateBatchQuantity,
      updateSafetyStock,
      recordDailyUsage,
      approveTransferProposal,
      declineTransferProposal,
      createManualTransfer,
      completeTransfer,
      approveProcurement,
      createManualProcurement,
      receiveProcurementOrder,
      cancelProcurementOrder,
      quarantineBatch,
      executeExpiryTransfer,
      updateProfile,
      updateSettings,
      resetDemoData,
    }),
    [
      state,
      todayISO,
      summaries,
      proposals,
      forecasts,
      procurementSuggestions,
      expiryAnalyses,
      attentionAlerts,
      dismissedAlertIds,
      overviewActions,
      toast,
      dismissToast,
      dismissAlert,
      showToast,
      addBatch,
      updateBatchQuantity,
      updateSafetyStock,
      recordDailyUsage,
      approveTransferProposal,
      declineTransferProposal,
      createManualTransfer,
      completeTransfer,
      approveProcurement,
      createManualProcurement,
      receiveProcurementOrder,
      cancelProcurementOrder,
      quarantineBatch,
      executeExpiryTransfer,
      updateProfile,
      updateSettings,
      resetDemoData,
    ]
  );

  return (
    <MedSupplyContext.Provider value={contextValue}>
      {children}
    </MedSupplyContext.Provider>
  );
};

export function useMedSupply(): MedSupplyContextValue {
  const ctx = useContext(MedSupplyContext);
  if (!ctx) {
    throw new Error('useMedSupply must be used inside MedSupplyProvider');
  }
  return ctx;
}
