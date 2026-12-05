import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  PackageCheck,
  Plus,
  Truck,
} from 'lucide-react';
import {
  Card,
  Modal,
  PillTone,
  QuietInsightPanel,
  StatusPill,
} from '../components/ui';
import { useMedSupply } from '../context/MedSupplyContext';
import { ProcurementStatus } from '../types/supply';
import { formatFullDate } from '../utils/dateUtils';

const PO_BADGE: Record<ProcurementStatus, { tone: PillTone; label: string }> = {
  ordered: { tone: 'info', label: 'Ordered · Incoming' },
  received: { tone: 'healthy', label: 'Received' },
  cancelled: { tone: 'neutral', label: 'Cancelled' },
};

export const ProcurementPage: React.FC = () => {
  const {
    state,
    procurementSuggestions,
    approveProcurement,
    createManualProcurement,
    receiveProcurementOrder,
    cancelProcurementOrder,
  } = useMedSupply();

  const [qtyEdits, setQtyEdits] = useState<Record<string, number>>({});
  const [showManualModal, setShowManualModal] = useState(false);

  const [manualFacilityId, setManualFacilityId] = useState(state.facilities[0]?.id ?? '');
  const [manualMedicineId, setManualMedicineId] = useState(state.medicines[0]?.id ?? '');
  const [manualQty, setManualQty] = useState('100');
  const [manualNotes, setManualNotes] = useState('');

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(manualQty);
    if (!Number.isFinite(qty) || qty <= 0) return;
    createManualProcurement({
      facilityId: manualFacilityId,
      medicineId: manualMedicineId,
      quantity: qty,
      notes: manualNotes,
    });
    setShowManualModal(false);
    setManualNotes('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#293B32]">
            Procurement
          </h1>
          <p className="mt-1 text-sm text-[#64756B]">
            Replenishment quantities based on {state.settings.targetCoverDays}-day demand,
            current stock, incoming orders, safety minimums, and supplier lead times.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowManualModal(true)}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-[#D4E2D8] bg-white px-4 py-2.5 text-sm font-medium text-[#24543F] hover:bg-[#E6F0E9] transition-colors"
        >
          <Plus className="h-4 w-4" />
          New supplier order
        </button>
      </div>

      {/* Recommended Orders */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-[#293B32]">
          Suggested replenishment ({procurementSuggestions.length})
        </h2>

        {procurementSuggestions.length === 0 ? (
          <Card className="p-8 text-center">
            <CheckCircle2 className="mx-auto h-7 w-7 text-[#477B61]" />
            <p className="mt-2.5 text-sm font-medium text-[#293B32]">
              All facilities are covered for the upcoming cycle
            </p>
            <p className="mt-1 text-xs text-[#64756B]">
              Current stock and incoming orders meet safety thresholds across the network.
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {procurementSuggestions.map((s) => {
              const orderQty = qtyEdits[s.key] ?? s.suggestedQuantity;
              const estCost = (orderQty * s.medicine.unitCost).toFixed(2);

              return (
                <Card key={s.key} className="p-5">
                  <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill
                          tone={s.urgency === 'critical' ? 'critical' : 'warning'}
                          label={s.urgency === 'critical' ? 'Urgent order' : 'Reorder point'}
                        />
                        <span className="text-xs text-[#64756B]">
                          {s.medicine.supplierName} &middot; {s.leadTimeDays}-day lead time
                        </span>
                      </div>

                      <h3 className="text-base font-semibold text-[#293B32]">
                        {s.medicine.name} for {s.facility.name}
                      </h3>
                      <p className="text-sm text-[#64756B]">{s.reason}</p>

                      {/* Plain-English calculation strip */}
                      <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs sm:grid-cols-4">
                        <div className="rounded-lg border border-[#E3EAE4] bg-[#F7FAF7] px-3 py-2">
                          <span className="text-[#64756B]">On hand</span>
                          <p className="mt-0.5 font-semibold text-[#293B32]">
                            {s.currentStock} {s.medicine.unit}
                          </p>
                        </div>
                        <div className="rounded-lg border border-[#E3EAE4] bg-[#F7FAF7] px-3 py-2">
                          <span className="text-[#64756B]">Incoming</span>
                          <p className="mt-0.5 font-semibold text-[#293B32]">
                            {s.incomingOrders} {s.medicine.unit}
                          </p>
                        </div>
                        <div className="rounded-lg border border-[#E3EAE4] bg-[#F7FAF7] px-3 py-2">
                          <span className="text-[#64756B]">Daily usage</span>
                          <p className="mt-0.5 font-semibold text-[#293B32]">
                            {s.avgDailyConsumption}/day
                          </p>
                        </div>
                        <div className="rounded-lg border border-[#E3EAE4] bg-[#F7FAF7] px-3 py-2">
                          <span className="text-[#64756B]">Target stock</span>
                          <p className="mt-0.5 font-semibold text-[#293B32]">
                            {s.targetStockLevel} {s.medicine.unit}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Quantity edit & approve */}
                    <div className="flex shrink-0 flex-col gap-3 rounded-xl border border-[#E3EAE4] bg-[#F7FAF7] p-4 lg:w-64">
                      <div>
                        <label
                          htmlFor={`po-qty-${s.key}`}
                          className="flex items-center justify-between text-xs font-medium text-[#293B32]"
                        >
                          <span>Order quantity</span>
                          <span className="text-[#64756B]">${estCost}</span>
                        </label>
                        <div className="mt-1.5 flex items-center gap-2">
                          <input
                            id={`po-qty-${s.key}`}
                            type="number"
                            min={1}
                            value={orderQty}
                            onChange={(e) =>
                              setQtyEdits((prev) => ({
                                ...prev,
                                [s.key]: Math.max(1, Number(e.target.value) || 1),
                              }))
                            }
                            className="w-24 rounded-lg border border-[#D4E2D8] bg-white px-2.5 py-1.5 text-sm font-semibold text-[#293B32] focus:border-[#477B61] focus:outline-none"
                          />
                          <span className="text-xs text-[#64756B]">{s.medicine.unit}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => approveProcurement(s, orderQty)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#477B61] px-3 py-2 text-xs font-medium text-white hover:bg-[#24543F] transition-colors"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve order
                      </button>
                    </div>
                  </div>

                  <div className="mt-4">
                    <QuietInsightPanel explanation={s.explanation} />
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Purchase Orders Table */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-[#477B61]" />
          <h2 className="text-base font-semibold text-[#293B32]">
            Purchase orders ({state.procurementOrders.length})
          </h2>
        </div>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E3EAE4] bg-[#F7FAF7] text-xs font-medium text-[#64756B]">
                  <th className="px-5 py-3">Medicine & Supplier</th>
                  <th className="px-4 py-3">Facility</th>
                  <th className="px-4 py-3 text-right">Quantity</th>
                  <th className="px-4 py-3 text-right">Est. cost</th>
                  <th className="px-4 py-3">Expected arrival</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE4]">
                {state.procurementOrders.map((po) => {
                  const med = state.medicines.find((m) => m.id === po.medicineId);
                  const fac = state.facilities.find((f) => f.id === po.facilityId);
                  const badge = PO_BADGE[po.status];

                  return (
                    <tr key={po.id} className="hover:bg-[#F7FAF7]">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-[#293B32]">{med?.name ?? po.medicineId}</p>
                        <p className="text-xs text-[#64756B]">{po.supplierName}</p>
                      </td>
                      <td className="px-4 py-3.5 text-[#293B32]">
                        {fac?.shortName ?? po.facilityId}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-[#293B32]">
                        {po.quantity} {med?.unit}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-[#64756B]">
                        ${(po.quantity * po.unitCost).toFixed(2)}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#293B32]">
                        <span className="inline-flex items-center gap-1">
                          <Truck className="h-3.5 w-3.5 text-[#64756B]" />
                          {formatFullDate(po.expectedArrivalDate)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusPill tone={badge.tone} label={badge.label} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {po.status === 'ordered' && (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => receiveProcurementOrder(po.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#E6F0E9] px-2.5 py-1.5 text-xs font-medium text-[#24543F] hover:bg-[#d5e7db]"
                            >
                              <PackageCheck className="h-3.5 w-3.5" />
                              Mark received
                            </button>
                            <button
                              type="button"
                              onClick={() => cancelProcurementOrder(po.id)}
                              className="rounded-lg border border-[#E3EAE4] px-2.5 py-1.5 text-xs text-[#64756B] hover:bg-[#FBEDED] hover:text-[#963C3C]"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      {/* Manual Procurement Modal */}
      <Modal
        open={showManualModal}
        onClose={() => setShowManualModal(false)}
        title="New supplier purchase order"
        subtitle="Create a replenishment order for any facility."
      >
        <form onSubmit={handleManualSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#293B32]">Facility</label>
            <select
              value={manualFacilityId}
              onChange={(e) => setManualFacilityId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E3EAE4] bg-white px-3 py-2 text-sm"
            >
              {state.facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#293B32]">Medicine</label>
            <select
              value={manualMedicineId}
              onChange={(e) => setManualMedicineId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E3EAE4] bg-white px-3 py-2 text-sm"
            >
              {state.medicines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.supplierLeadDays}d lead · {m.unit})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#293B32]">Quantity</label>
            <input
              type="number"
              required
              min={1}
              value={manualQty}
              onChange={(e) => setManualQty(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E3EAE4] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#293B32]">
              Notes (optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Monthly formulary restock"
              value={manualNotes}
              onChange={(e) => setManualNotes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E3EAE4] px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowManualModal(false)}
              className="rounded-lg border border-[#E3EAE4] px-4 py-2 text-sm font-medium text-[#64756B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#477B61] px-4 py-2 text-sm font-medium text-white hover:bg-[#24543F]"
            >
              Place order
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
