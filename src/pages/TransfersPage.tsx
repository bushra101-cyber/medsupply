import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  Plus,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import {
  Card,
  Modal,
  PillTone,
  QuietInsightPanel,
  StatusPill,
} from '../components/ui';
import { useMedSupply } from '../context/MedSupplyContext';
import { TransferStatus } from '../types/supply';
import { formatFullDate } from '../utils/dateUtils';

interface TransfersPageProps {
  highlightProposalKey?: string;
}

const TRANSFER_STATUS_BADGE: Record<TransferStatus, { tone: PillTone; label: string }> = {
  approved: { tone: 'info', label: 'Approved' },
  in_transit: { tone: 'warning', label: 'In transit' },
  completed: { tone: 'healthy', label: 'Delivered' },
  declined: { tone: 'neutral', label: 'Declined' },
};

export const TransfersPage: React.FC<TransfersPageProps> = ({ highlightProposalKey }) => {
  const {
    state,
    summaries,
    proposals,
    approveTransferProposal,
    declineTransferProposal,
    createManualTransfer,
    completeTransfer,
  } = useMedSupply();

  const [qtyEdits, setQtyEdits] = useState<Record<string, number>>({});
  const [showManualModal, setShowManualModal] = useState(false);

  // Manual transfer state
  const [manualMedId, setManualMedId] = useState(state.medicines[0]?.id ?? '');
  const [manualFromId, setManualFromId] = useState(state.facilities[0]?.id ?? '');
  const [manualToId, setManualToId] = useState(state.facilities[1]?.id ?? '');
  const [manualBatchId, setManualBatchId] = useState('');
  const [manualQty, setManualQty] = useState('20');
  const [manualNotes, setManualNotes] = useState('');

  // Available surplus & shortage summary for context
  const surplusCount = useMemo(
    () => summaries.filter((s) => s.usableStock - s.safetyStock > 20).length,
    [summaries]
  );

  // Valid non-expired batches for manual transfer
  const manualSourceSummary = useMemo(
    () =>
      summaries.find(
        (s) => s.facility.id === manualFromId && s.medicine.id === manualMedId
      ),
    [summaries, manualFromId, manualMedId]
  );

  const manualEligibleBatches = useMemo(() => {
    if (!manualSourceSummary) return [];
    const transitHours =
      manualSourceSummary.facility.transitHoursTo[manualToId] ?? 6;
    const minShelfDays = Math.ceil(transitHours / 24) + 3;
    return manualSourceSummary.batches.filter(
      (b) => !b.isExpired && !b.quarantined && b.quantity > 0 && b.daysUntilExpiry > minShelfDays
    );
  }, [manualSourceSummary, manualToId]);

  const manualMaxSafe = useMemo(() => {
    if (!manualSourceSummary) return 0;
    const surplus = Math.max(
      0,
      Math.floor(manualSourceSummary.usableStock - manualSourceSummary.safetyStock)
    );
    const chosenBatch =
      manualEligibleBatches.find((b) => b.id === manualBatchId) ??
      manualEligibleBatches[0];
    if (!chosenBatch) return 0;
    return Math.min(surplus, chosenBatch.quantity);
  }, [manualSourceSummary, manualEligibleBatches, manualBatchId]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosenBatch =
      manualEligibleBatches.find((b) => b.id === manualBatchId) ??
      manualEligibleBatches[0];
    if (!chosenBatch || manualFromId === manualToId || manualMaxSafe <= 0) return;

    createManualTransfer({
      medicineId: manualMedId,
      fromFacilityId: manualFromId,
      toFacilityId: manualToId,
      batchId: chosenBatch.id,
      quantity: Math.min(Number(manualQty) || 1, manualMaxSafe),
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
          <h1 className="text-2xl font-semibold tracking-tight text-[#293B32]">Transfers</h1>
          <p className="mt-1 text-sm text-[#64756B]">
            Move surplus stock to facilities running low. Every recommendation protects donor
            safety reserves and verifies remaining shelf life.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowManualModal(true)}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-[#D4E2D8] bg-white px-4 py-2.5 text-sm font-medium text-[#24543F] hover:bg-[#E6F0E9] transition-colors"
        >
          <Plus className="h-4 w-4" />
          New manual transfer
        </button>
      </div>

      {/* Safety rules reassurance bar */}
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#D4E2D8] bg-[#E6F0E9]/65 px-5 py-3 text-xs text-[#24543F]">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <ShieldCheck className="h-4 w-4 text-[#477B61]" />
          Built-in safety checks:
        </span>
        <span>Never transfers expired batches</span>
        <span>&middot;</span>
        <span>Keeps donor facilities above minimum reserve</span>
        <span>&middot;</span>
        <span>Verifies receiving clinic can use stock before expiry</span>
        <span className="ml-auto font-medium">{surplusCount} surplus lines available</span>
      </div>

      {/* Proposed Transfers */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#293B32]">
            Recommended transfers ({proposals.length})
          </h2>
        </div>

        {proposals.length === 0 ? (
          <Card className="p-8 text-center">
            <Truck className="mx-auto h-7 w-7 text-[#477B61]" />
            <p className="mt-2.5 text-sm font-medium text-[#293B32]">
              No pending transfer proposals
            </p>
            <p className="mt-1 text-xs text-[#64756B]">
              Either all urgent shortages are covered by active deliveries, or remaining gaps
              require supplier procurement.
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {proposals.map((p) => {
              const currentQty = qtyEdits[p.proposalKey] ?? p.recommendedQuantity;
              const isHighlighted = highlightProposalKey === p.proposalKey;

              return (
                <Card
                  key={p.proposalKey}
                  className={`p-5 transition-colors ${
                    isHighlighted ? 'ring-2 ring-[#477B61]' : ''
                  }`}
                >
                  <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
                    <div className="space-y-2.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill
                          tone={
                            p.urgency === 'critical'
                              ? 'critical'
                              : p.urgency === 'high'
                              ? 'warning'
                              : 'info'
                          }
                          label={
                            p.urgency === 'critical'
                              ? 'Urgent shortage'
                              : p.urgency === 'high'
                              ? 'Low stock'
                              : 'Recommended'
                          }
                        />
                        <span className="inline-flex items-center gap-1 text-xs text-[#64756B]">
                          <Clock className="h-3.5 w-3.5" />
                          {p.transitHours}h transit
                        </span>
                        <span className="text-xs text-[#64756B]">
                          &middot; Batch {p.selectedBatch.batchNumber} (
                          {p.remainingShelfLifeDays} days shelf life)
                        </span>
                      </div>

                      <h3 className="text-base font-semibold text-[#293B32]">{p.headline}</h3>
                      <p className="text-sm text-[#64756B]">{p.subtext}</p>

                      {/* Facility comparison strip */}
                      <div className="grid gap-3 pt-1 sm:grid-cols-2">
                        <div className="rounded-lg border border-[#E3EAE4] bg-[#F7FAF7] px-3.5 py-2.5 text-xs">
                          <p className="font-medium text-[#64756B]">
                            Sending: {p.fromFacility.shortName}
                          </p>
                          <p className="mt-0.5 text-[#293B32]">
                            Has <strong>{p.sourceUsableStock}</strong> {p.medicine.unit} (min{' '}
                            {p.sourceSafetyStock}) &rarr;{' '}
                            <strong>{p.sourceUsableStock - currentQty}</strong> left after move
                          </p>
                        </div>
                        <div className="rounded-lg border border-[#E3EAE4] bg-[#F7FAF7] px-3.5 py-2.5 text-xs">
                          <p className="font-medium text-[#64756B]">
                            Receiving: {p.toFacility.shortName}
                          </p>
                          <p className="mt-0.5 text-[#293B32]">
                            Has <strong>{p.targetUsableStock}</strong> {p.medicine.unit} (
                            {p.targetDailyConsumption}/day) &rarr; adds{' '}
                            <strong>
                              +{Math.round((currentQty / Math.max(0.5, p.targetDailyConsumption)) * 10) / 10}
                            </strong>{' '}
                            days
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Quantity adjuster & Approve/Reject controls */}
                    <div className="flex shrink-0 flex-col gap-3 rounded-xl border border-[#E3EAE4] bg-[#F7FAF7] p-4 lg:w-64">
                      <div>
                        <label
                          htmlFor={`qty-${p.proposalKey}`}
                          className="flex items-center justify-between text-xs font-medium text-[#293B32]"
                        >
                          <span>Transfer quantity</span>
                          <span className="text-[#64756B]">Max safe: {p.maxSafeQuantity}</span>
                        </label>
                        <div className="mt-1.5 flex items-center gap-2">
                          <input
                            id={`qty-${p.proposalKey}`}
                            type="number"
                            min={1}
                            max={p.maxSafeQuantity}
                            value={currentQty}
                            onChange={(e) => {
                              const val = Math.max(
                                1,
                                Math.min(p.maxSafeQuantity, Number(e.target.value) || 1)
                              );
                              setQtyEdits((prev) => ({
                                ...prev,
                                [p.proposalKey]: val,
                              }));
                            }}
                            className="w-24 rounded-lg border border-[#D4E2D8] bg-white px-2.5 py-1.5 text-sm font-semibold text-[#293B32] focus:border-[#477B61] focus:outline-none"
                          />
                          <span className="text-xs text-[#64756B]">{p.medicine.unit}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => approveTransferProposal(p, currentQty)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#477B61] px-3 py-2 text-xs font-medium text-white hover:bg-[#24543F] transition-colors"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => declineTransferProposal(p)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#E3EAE4] bg-white px-3 py-2 text-xs font-medium text-[#64756B] hover:bg-[#FBEDED] hover:text-[#963C3C] transition-colors"
                        >
                          <X className="h-3.5 w-3.5" />
                          Decline
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4">
                    <QuietInsightPanel explanation={p.explanation} />
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Transfer Activity & Statuses */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#293B32]">
          Active & recent transfers ({state.transfers.length})
        </h2>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E3EAE4] bg-[#F7FAF7] text-xs font-medium text-[#64756B]">
                  <th className="px-5 py-3">Medicine</th>
                  <th className="px-4 py-3">Route</th>
                  <th className="px-4 py-3">Batch & Expiry</th>
                  <th className="px-4 py-3 text-right">Quantity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE4]">
                {state.transfers.map((trf) => {
                  const med = state.medicines.find((m) => m.id === trf.medicineId);
                  const from = state.facilities.find((f) => f.id === trf.fromFacilityId);
                  const to = state.facilities.find((f) => f.id === trf.toFacilityId);
                  const badge = TRANSFER_STATUS_BADGE[trf.status];

                  return (
                    <tr key={trf.id} className="hover:bg-[#F7FAF7]">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-[#293B32]">{med?.name ?? trf.medicineId}</p>
                        {trf.notes && (
                          <p className="text-xs text-[#64756B]">{trf.notes}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#293B32]">
                        <span className="inline-flex items-center gap-1.5">
                          {from?.shortName}
                          <ArrowRight className="h-3 w-3 text-[#64756B]" />
                          {to?.shortName}
                        </span>
                        <p className="text-[11px] text-[#64756B]">{trf.transitHours}h transit</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#64756B]">
                        <p className="font-medium text-[#293B32]">{trf.batchNumber}</p>
                        <p>Exp {formatFullDate(trf.batchExpiryDate)}</p>
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-[#293B32]">
                        {trf.quantity} {med?.unit}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusPill tone={badge.tone} label={badge.label} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {(trf.status === 'in_transit' || trf.status === 'approved') && (
                          <button
                            type="button"
                            onClick={() => completeTransfer(trf.id)}
                            className="rounded-lg border border-[#D4E2D8] bg-[#E6F0E9] px-3 py-1.5 text-xs font-medium text-[#24543F] hover:bg-[#d5e7db]"
                          >
                            Mark delivered
                          </button>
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

      {/* Manual Transfer Modal */}
      <Modal
        open={showManualModal}
        onClose={() => setShowManualModal(false)}
        title="Create manual transfer"
        subtitle="Move non-expired surplus stock between facilities safely."
      >
        <form onSubmit={handleManualSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#293B32]">Medicine</label>
            <select
              value={manualMedId}
              onChange={(e) => {
                setManualMedId(e.target.value);
                setManualBatchId('');
              }}
              className="mt-1 w-full rounded-lg border border-[#E3EAE4] bg-white px-3 py-2 text-sm"
            >
              {state.medicines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.unit})
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#293B32]">From facility</label>
              <select
                value={manualFromId}
                onChange={(e) => {
                  setManualFromId(e.target.value);
                  setManualBatchId('');
                }}
                className="mt-1 w-full rounded-lg border border-[#E3EAE4] bg-white px-3 py-2 text-sm"
              >
                {state.facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.shortName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#293B32]">To facility</label>
              <select
                value={manualToId}
                onChange={(e) => setManualToId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E3EAE4] bg-white px-3 py-2 text-sm"
              >
                {state.facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.shortName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {manualFromId === manualToId ? (
            <p className="rounded-lg bg-[#FDF5E7] px-3 py-2 text-xs text-[#875912]">
              Please choose two different facilities.
            </p>
          ) : manualEligibleBatches.length === 0 || manualMaxSafe <= 0 ? (
            <p className="rounded-lg bg-[#FBEDED] px-3 py-2 text-xs text-[#963C3C]">
              {manualSourceSummary && manualSourceSummary.usableStock <= manualSourceSummary.safetyStock
                ? `${manualSourceSummary.facility.shortName} does not have surplus above its ${manualSourceSummary.safetyStock}-${manualSourceSummary.medicine.unit} safety reserve.`
                : 'No eligible non-expired batches with sufficient remaining shelf life are available here.'}
            </p>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-[#293B32]">
                  Select non-expired batch
                </label>
                <select
                  value={manualBatchId || manualEligibleBatches[0]?.id}
                  onChange={(e) => setManualBatchId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E3EAE4] bg-white px-3 py-2 text-sm"
                >
                  {manualEligibleBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.batchNumber} · {b.quantity} available · {b.daysUntilExpiry}d shelf life
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#293B32]">
                  Quantity (Safe max: {manualMaxSafe})
                </label>
                <input
                  type="number"
                  min={1}
                  max={manualMaxSafe}
                  value={manualQty}
                  onChange={(e) => setManualQty(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E3EAE4] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#293B32]">
                  Reason / notes (optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Clinic outreach week buffer"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E3EAE4] px-3 py-2 text-sm"
                />
              </div>
            </>
          )}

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
              disabled={manualFromId === manualToId || manualMaxSafe <= 0}
              className="rounded-lg bg-[#477B61] px-4 py-2 text-sm font-medium text-white hover:bg-[#24543F] disabled:opacity-45"
            >
              Send transfer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
