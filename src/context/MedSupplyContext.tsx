import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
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
import { addDaysISO, getTodayISO, pairKey } from '../utils/dateUtils';

const STORAGE_KEY = 'medsupply_platform_state_v2';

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
  overviewActions: ReturnType<typeof getSuggestedActionsForOverview>;
  toast: ToastNotice | null;
  dismissToast: () => void;
  showToast: (message: string, tone?: ToastNotice['tone']) => void;
  addBatch: (input: {
    facilityId: string;
    medicineId: string;
    batchNumber: string;
    quantity: number;
    expiryDate: string;
  }) => void;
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
  }) => void;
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
  }) => void;
  receiveProcurementOrder: (orderId: string) => void;
  cancelProcurementOrder: (orderId: string) => void;
  quarantineBatch: (batchId: string) => void;
  executeExpiryTransfer: (analysis: ExpiryBatchAnalysis) => void;
  updateProfile: (profile: UserProfile) => void;
  updateSettings: (settings: AppSettings) => void;
  resetDemoData: () => void;
}

const MedSupplyContext = createContext<MedSupplyContextValue | null>(null);

function loadInitialState(): MedSupplyState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MedSupplyState;
      if (
        parsed &&
        Array.isArray(parsed.facilities) &&
        Array.isArray(parsed.medicines) &&
        Array.isArray(parsed.batches)
      ) {
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seed state if storage is unreadable
  }
  return createSeedState();
}

export const MedSupplyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<MedSupplyState>(() => loadInitialState());
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const todayISO = getTodayISO();

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string, tone: ToastNotice['tone'] = 'success') => {
    setToast({ id: `${Date.now()}`, message, tone });
  };

  const dismissToast = () => setToast(null);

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

  const attentionAlerts = useMemo(
    () => buildAttentionAlerts(summaries, proposals, procurementSuggestions, expiryAnalyses),
    [summaries, proposals, procurementSuggestions, expiryAnalyses]
  );

  const overviewActions = useMemo(
    () => getSuggestedActionsForOverview(proposals, procurementSuggestions, expiryAnalyses),
    [proposals, procurementSuggestions, expiryAnalyses]
  );

  const addBatch: MedSupplyContextValue['addBatch'] = ({
    facilityId,
    medicineId,
    batchNumber,
    quantity,
    expiryDate,
  }) => {
    const cleanQty = Math.max(1, Math.round(quantity));
    const newBatch: MedicineBatch = {
      id: `batch-${Date.now()}`,
      batchNumber: batchNumber.trim().toUpperCase(),
      facilityId,
      medicineId,
      quantity: cleanQty,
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
      `Added ${cleanQty} ${med?.unit ?? 'units'} of ${med?.name ?? 'medicine'} to ${fac?.shortName ?? 'facility'}.`
    );
  };

  const updateBatchQuantity: MedSupplyContextValue['updateBatchQuantity'] = (
    batchId,
    newQuantity
  ) => {
    const cleanQty = Math.max(0, Math.round(newQuantity));
    setState((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => (b.id === batchId ? { ...b, quantity: cleanQty } : b)),
    }));
    showToast('Batch stock quantity updated.');
  };

  const updateSafetyStock: MedSupplyContextValue['updateSafetyStock'] = (
    facilityId,
    medicineId,
    safetyStock
  ) => {
    const clean = Math.max(0, Math.round(safetyStock));
    const key = pairKey(facilityId, medicineId);
    setState((prev) => ({
      ...prev,
      rules: {
        ...prev.rules,
        [key]: { facilityId, medicineId, safetyStock: clean },
      },
    }));
    showToast('Minimum safety stock updated.');
  };

  const recordDailyUsage: MedSupplyContextValue['recordDailyUsage'] = (
    facilityId,
    medicineId,
    unitsUsed
  ) => {
    const cleanUsed = Math.max(1, Math.round(unitsUsed));
    const key = pairKey(facilityId, medicineId);

    setState((prev) => {
      // Deduct in FEFO order from non-expired, non-quarantined batches
      let remainingToDeduct = cleanUsed;
      const eligibleIds = prev.batches
        .filter(
          (b) =>
            b.facilityId === facilityId &&
            b.medicineId === medicineId &&
            !b.quarantined &&
            b.quantity > 0 &&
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

      const updatedBatches = prev.batches.map((b) =>
        deductions[b.id] ? { ...b, quantity: b.quantity - deductions[b.id] } : b
      );

      const existingHistory = prev.consumptionHistory[key] ?? [];
      const hasToday = existingHistory.some((d) => d.date === todayISO);
      const updatedHistory = hasToday
        ? existingHistory.map((d) =>
            d.date === todayISO ? { ...d, units: d.units + cleanUsed } : d
          )
        : [...existingHistory, { date: todayISO, units: cleanUsed }];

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
  };

  const approveTransferProposal: MedSupplyContextValue['approveTransferProposal'] = (
    proposal,
    quantity,
    notes
  ) => {
    const qty = Math.max(1, Math.min(Math.round(quantity), proposal.maxSafeQuantity));
    const record: TransferRecord = {
      id: `trf-${Date.now()}`,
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
      notes: notes || `Approved redistribution to prevent shortage at ${proposal.toFacility.shortName}.`,
      proposalKey: proposal.proposalKey,
    };

    setState((prev) => ({
      ...prev,
      batches: prev.batches.map((b) =>
        b.id === proposal.selectedBatch.id
          ? { ...b, quantity: Math.max(0, b.quantity - qty) }
          : b
      ),
      transfers: [record, ...prev.transfers],
    }));

    showToast(
      `Transfer approved: ${qty} ${proposal.medicine.unit} of ${proposal.medicine.name} heading to ${proposal.toFacility.shortName}.`
    );
  };

  const declineTransferProposal: MedSupplyContextValue['declineTransferProposal'] = (
    proposal,
    reason
  ) => {
    const declinedRecord: TransferRecord = {
      id: `trf-dec-${Date.now()}`,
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
      notes: reason || 'Declined by pharmacy coordinator.',
      proposalKey: proposal.proposalKey,
    };

    setState((prev) => ({
      ...prev,
      declinedProposalKeys: [...prev.declinedProposalKeys, proposal.proposalKey],
      transfers: [declinedRecord, ...prev.transfers],
    }));
    showToast('Transfer proposal declined.', 'info');
  };

  const createManualTransfer: MedSupplyContextValue['createManualTransfer'] = ({
    medicineId,
    fromFacilityId,
    toFacilityId,
    batchId,
    quantity,
    notes,
  }) => {
    const batch = state.batches.find((b) => b.id === batchId);
    const fromFac = state.facilities.find((f) => f.id === fromFacilityId);
    const toFac = state.facilities.find((f) => f.id === toFacilityId);
    const med = state.medicines.find((m) => m.id === medicineId);
    if (!batch || !fromFac || !toFac || !med) return;

    const qty = Math.max(1, Math.min(Math.round(quantity), batch.quantity));
    const transitHours = fromFac.transitHoursTo[toFacilityId] ?? 6;

    const record: TransferRecord = {
      id: `trf-${Date.now()}`,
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
      notes: notes || `Manual inter-facility transfer from ${fromFac.shortName}.`,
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
  };

  const completeTransfer: MedSupplyContextValue['completeTransfer'] = (transferId) => {
    const trf = state.transfers.find((t) => t.id === transferId);
    if (!trf || trf.status === 'completed') return;

    const arrivingBatch: MedicineBatch = {
      id: `batch-trf-${Date.now()}`,
      batchNumber: trf.batchNumber,
      facilityId: trf.toFacilityId,
      medicineId: trf.medicineId,
      quantity: trf.quantity,
      expiryDate: trf.batchExpiryDate,
      receivedDate: todayISO,
    };

    setState((prev) => ({
      ...prev,
      batches: [...prev.batches, arrivingBatch],
      transfers: prev.transfers.map((t) =>
        t.id === transferId ? { ...t, status: 'completed', updatedAt: todayISO } : t
      ),
    }));

    const med = state.medicines.find((m) => m.id === trf.medicineId);
    const toFac = state.facilities.find((f) => f.id === trf.toFacilityId);
    showToast(
      `Received ${trf.quantity} ${med?.unit ?? 'units'} of ${med?.name ?? 'medicine'} at ${toFac?.shortName ?? 'destination'}.`
    );
  };

  const approveProcurement: MedSupplyContextValue['approveProcurement'] = (
    suggestion,
    quantity,
    notes
  ) => {
    const qty = Math.max(1, Math.round(quantity));
    const order: ProcurementOrder = {
      id: `po-${Date.now()}`,
      medicineId: suggestion.medicine.id,
      facilityId: suggestion.facility.id,
      quantity: qty,
      supplierName: suggestion.medicine.supplierName,
      leadTimeDays: suggestion.leadTimeDays,
      unitCost: suggestion.medicine.unitCost,
      status: 'ordered',
      createdAt: todayISO,
      expectedArrivalDate: addDaysISO(todayISO, suggestion.leadTimeDays),
      notes: notes || `Replenishment for ${suggestion.facility.shortName}.`,
    };

    setState((prev) => ({
      ...prev,
      procurementOrders: [order, ...prev.procurementOrders],
    }));

    showToast(
      `Order placed: ${qty} ${suggestion.medicine.unit} of ${suggestion.medicine.name} for ${suggestion.facility.shortName}.`
    );
  };

  const createManualProcurement: MedSupplyContextValue['createManualProcurement'] = ({
    facilityId,
    medicineId,
    quantity,
    notes,
  }) => {
    const med = state.medicines.find((m) => m.id === medicineId);
    const fac = state.facilities.find((f) => f.id === facilityId);
    if (!med || !fac) return;
    const qty = Math.max(1, Math.round(quantity));

    const order: ProcurementOrder = {
      id: `po-${Date.now()}`,
      medicineId,
      facilityId,
      quantity: qty,
      supplierName: med.supplierName,
      leadTimeDays: med.supplierLeadDays,
      unitCost: med.unitCost,
      status: 'ordered',
      createdAt: todayISO,
      expectedArrivalDate: addDaysISO(todayISO, med.supplierLeadDays),
      notes: notes || `Manual order for ${fac.shortName}.`,
    };

    setState((prev) => ({
      ...prev,
      procurementOrders: [order, ...prev.procurementOrders],
    }));
    showToast(`Order placed for ${qty} ${med.unit} of ${med.name}.`);
  };

  const receiveProcurementOrder: MedSupplyContextValue['receiveProcurementOrder'] = (orderId) => {
    const order = state.procurementOrders.find((po) => po.id === orderId);
    if (!order || order.status !== 'ordered') return;

    const batchNum = `SUP-${String(Date.now()).slice(-4)}`;
    const newBatch: MedicineBatch = {
      id: `batch-po-${Date.now()}`,
      batchNumber: batchNum,
      facilityId: order.facilityId,
      medicineId: order.medicineId,
      quantity: order.quantity,
      expiryDate: addDaysISO(todayISO, 365),
      receivedDate: todayISO,
    };

    setState((prev) => ({
      ...prev,
      batches: [...prev.batches, newBatch],
      procurementOrders: prev.procurementOrders.map((po) =>
        po.id === orderId ? { ...po, status: 'received' } : po
      ),
    }));

    const med = state.medicines.find((m) => m.id === order.medicineId);
    const fac = state.facilities.find((f) => f.id === order.facilityId);
    showToast(
      `Delivered ${order.quantity} ${med?.unit ?? 'units'} of ${med?.name ?? 'medicine'} into ${fac?.shortName ?? 'facility'} stock.`
    );
  };

  const cancelProcurementOrder: MedSupplyContextValue['cancelProcurementOrder'] = (orderId) => {
    setState((prev) => ({
      ...prev,
      procurementOrders: prev.procurementOrders.map((po) =>
        po.id === orderId ? { ...po, status: 'cancelled' } : po
      ),
    }));
    showToast('Purchase order cancelled.', 'info');
  };

  const quarantineBatch: MedSupplyContextValue['quarantineBatch'] = (batchId) => {
    setState((prev) => ({
      ...prev,
      batches: prev.batches.map((b) => (b.id === batchId ? { ...b, quarantined: true } : b)),
    }));
    showToast('Batch moved to quarantine and removed from active stock.');
  };

  const executeExpiryTransfer: MedSupplyContextValue['executeExpiryTransfer'] = (analysis) => {
    if (!analysis.transferTargetFacility || !analysis.transferableQty) return;
    const target = analysis.transferTargetFacility;
    const qty = Math.min(analysis.transferableQty, analysis.batch.quantity);
    const transitHours = analysis.facility.transitHoursTo[target.id] ?? 6;

    const record: TransferRecord = {
      id: `trf-exp-${Date.now()}`,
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
  };

  const updateProfile: MedSupplyContextValue['updateProfile'] = (profile) => {
    setState((prev) => ({ ...prev, profile }));
    showToast('Profile details saved.');
  };

  const updateSettings: MedSupplyContextValue['updateSettings'] = (settings) => {
    setState((prev) => ({ ...prev, settings }));
    showToast('Planning thresholds updated.');
  };

  const resetDemoData = () => {
    const fresh = createSeedState();
    setState(fresh);
    showToast('Network sample data restored to default state.', 'info');
  };

  return (
    <MedSupplyContext.Provider
      value={{
        state,
        todayISO,
        summaries,
        proposals,
        forecasts,
        procurementSuggestions,
        expiryAnalyses,
        attentionAlerts,
        overviewActions,
        toast,
        dismissToast,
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
      }}
    >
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
