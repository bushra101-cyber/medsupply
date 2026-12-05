import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Plus,
  Search,
  ShieldAlert,
  Snowflake,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Card,
  Modal,
  PillTone,
  QuietInsightPanel,
  SlideDrawer,
  StatusPill,
} from '../components/ui';
import { useMedSupply } from '../context/MedSupplyContext';
import { InventoryItemSummary, StockHealthStatus } from '../types/supply';
import { addDaysISO, formatFullDate, formatShortDate } from '../utils/dateUtils';

interface InventoryPageProps {
  initialSubTab?: 'stock' | 'expiry';
}

const STATUS_BADGE: Record<StockHealthStatus, { tone: PillTone; label: string }> = {
  critical: { tone: 'critical', label: 'Critical' },
  low: { tone: 'warning', label: 'Low Stock' },
  watch: { tone: 'info', label: 'Watch' },
  healthy: { tone: 'healthy', label: 'Healthy' },
};

export const InventoryPage: React.FC<InventoryPageProps> = ({ initialSubTab = 'stock' }) => {
  const {
    state,
    todayISO,
    summaries,
    expiryAnalyses,
    addBatch,
    updateBatchQuantity,
    updateSafetyStock,
    recordDailyUsage,
    quarantineBatch,
    executeExpiryTransfer,
  } = useMedSupply();

  const [subTab, setSubTab] = useState<'stock' | 'expiry'>(initialSubTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFacilityId, setSelectedFacilityId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'attention' | 'healthy'>('all');

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Add batch modal state
  const [newFacilityId, setNewFacilityId] = useState(state.facilities[0]?.id ?? '');
  const [newMedicineId, setNewMedicineId] = useState(state.medicines[0]?.id ?? '');
  const [newBatchNumber, setNewBatchNumber] = useState('');
  const [newQty, setNewQty] = useState('50');
  const [newExpiry, setNewExpiry] = useState(addDaysISO(todayISO, 180));

  // Drawer inline edit states
  const [dispenseQty, setDispenseQty] = useState('5');
  const [safetyDraft, setSafetyDraft] = useState('');
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);
  const [batchQtyDraft, setBatchQtyDraft] = useState('');

  React.useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const filteredSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summaries
      .filter((item) => {
        if (selectedFacilityId !== 'all' && item.facility.id !== selectedFacilityId) {
          return false;
        }
        if (
          statusFilter === 'attention' &&
          item.status !== 'critical' &&
          item.status !== 'low'
        ) {
          return false;
        }
        if (statusFilter === 'healthy' && item.status !== 'healthy') {
          return false;
        }
        if (!q) return true;
        const matchesMed =
          item.medicine.name.toLowerCase().includes(q) ||
          item.medicine.genericName.toLowerCase().includes(q) ||
          item.medicine.category.toLowerCase().includes(q);
        const matchesFac = item.facility.name.toLowerCase().includes(q);
        const matchesBatch = item.batches.some((b) =>
          b.batchNumber.toLowerCase().includes(q)
        );
        return matchesMed || matchesFac || matchesBatch;
      })
      .sort((a, b) => {
        const order: Record<StockHealthStatus, number> = {
          critical: 0,
          low: 1,
          watch: 2,
          healthy: 3,
        };
        const diff = order[a.status] - order[b.status];
        if (diff !== 0) return diff;
        return (a.daysRemaining ?? 999) - (b.daysRemaining ?? 999);
      });
  }, [summaries, searchQuery, selectedFacilityId, statusFilter]);

  const selectedItem: InventoryItemSummary | null = useMemo(() => {
    if (!selectedKey) return null;
    return summaries.find((s) => s.key === selectedKey) ?? null;
  }, [summaries, selectedKey]);

  const filteredExpiries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expiryAnalyses.filter((exp) => {
      if (selectedFacilityId !== 'all' && exp.facility.id !== selectedFacilityId) {
        return false;
      }
      if (!q) return true;
      return (
        exp.medicine.name.toLowerCase().includes(q) ||
        exp.batch.batchNumber.toLowerCase().includes(q) ||
        exp.facility.name.toLowerCase().includes(q)
      );
    });
  }, [expiryAnalyses, selectedFacilityId, searchQuery]);

  const handleOpenDetail = (item: InventoryItemSummary) => {
    setSelectedKey(item.key);
    setSafetyDraft(String(item.safetyStock));
    setDispenseQty(String(Math.max(1, Math.round(item.avgDailyConsumption))));
    setEditingBatchId(null);
  };

  const handleCreateBatch = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(newQty);
    if (!newBatchNumber.trim() || !Number.isFinite(qty) || qty <= 0) return;
    addBatch({
      facilityId: newFacilityId,
      medicineId: newMedicineId,
      batchNumber: newBatchNumber,
      quantity: qty,
      expiryDate: newExpiry,
    });
    setShowAddModal(false);
    setNewBatchNumber('');
    setNewQty('50');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#293B32]">Inventory</h1>
          <p className="mt-1 text-sm text-[#64756B]">
            Check available stock, daily usage, batch details, and near-expiry priorities.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (selectedFacilityId !== 'all') setNewFacilityId(selectedFacilityId);
            setShowAddModal(true);
          }}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-[#477B61] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#24543F] transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add medicine stock
        </button>
      </div>

      {/* Sub-navigation Tabs: Stock Overview vs Expiry & FEFO Watch */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3EAE4] pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('stock')}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
              subTab === 'stock'
                ? 'bg-[#E6F0E9] text-[#24543F]'
                : 'text-[#64756B] hover:bg-white hover:text-[#293B32]'
            }`}
          >
            All Stock ({summaries.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('expiry')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
              subTab === 'expiry'
                ? 'bg-[#E6F0E9] text-[#24543F]'
                : 'text-[#64756B] hover:bg-white hover:text-[#293B32]'
            }`}
          >
            Expiry & FEFO Watch
            {expiryAnalyses.length > 0 && (
              <span className="rounded-full bg-[#FDF5E7] px-2 py-0.5 text-xs font-semibold text-[#875912] border border-[#E9B96E]/50">
                {expiryAnalyses.length}
              </span>
            )}
          </button>
        </div>

        {/* Shared Search & Facility Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64756B]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search medicine or batch..."
              className="w-56 rounded-lg border border-[#E3EAE4] bg-white py-2 pl-9 pr-3 text-sm text-[#293B32] placeholder:text-[#64756B] focus:border-[#477B61] focus:outline-none"
            />
          </div>

          <select
            value={selectedFacilityId}
            onChange={(e) => setSelectedFacilityId(e.target.value)}
            aria-label="Filter by healthcare facility"
            className="rounded-lg border border-[#E3EAE4] bg-white px-3 py-2 text-sm text-[#293B32] focus:border-[#477B61] focus:outline-none"
          >
            <option value="all">All facilities</option>
            {state.facilities.map((fac) => (
              <option key={fac.id} value={fac.id}>
                {fac.name}
              </option>
            ))}
          </select>

          {subTab === 'stock' && (
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'attention' | 'healthy')
              }
              aria-label="Filter by stock status"
              className="rounded-lg border border-[#E3EAE4] bg-white px-3 py-2 text-sm text-[#293B32] focus:border-[#477B61] focus:outline-none"
            >
              <option value="all">All statuses</option>
              <option value="attention">Needs attention</option>
              <option value="healthy">Healthy only</option>
            </select>
          )}
        </div>
      </div>

      {/* STOCK OVERVIEW TAB */}
      {subTab === 'stock' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E3EAE4] bg-[#F7FAF7] text-xs font-medium text-[#64756B]">
                  <th className="px-5 py-3.5">Medicine</th>
                  <th className="px-4 py-3.5">Facility</th>
                  <th className="px-4 py-3.5 text-right">Available</th>
                  <th className="px-4 py-3.5 text-right">Minimum</th>
                  <th className="px-4 py-3.5 text-right">Daily use</th>
                  <th className="px-4 py-3.5 text-right">Days left</th>
                  <th className="px-4 py-3.5">Expiry risk</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE4]">
                {filteredSummaries.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-10 text-center text-sm text-[#64756B]">
                      No matching medicines found. Try clearing your search or facility filter.
                    </td>
                  </tr>
                ) : (
                  filteredSummaries.map((item) => {
                    const badge = STATUS_BADGE[item.status];
                    return (
                      <tr
                        key={item.key}
                        onClick={() => handleOpenDetail(item)}
                        className="cursor-pointer hover:bg-[#F7FAF7] transition-colors"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-[#293B32]">
                              {item.medicine.name}
                            </span>
                            {item.medicine.coldChainRequired && (
                              <span
                                title="Cold-chain storage required"
                                className="inline-flex items-center gap-1 rounded bg-[#DCECEB] px-1.5 py-0.5 text-[11px] font-medium text-[#24543F]"
                              >
                                <Snowflake className="h-3 w-3" />
                                Cold
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#64756B]">
                            {item.medicine.category} &middot; {item.batches.length}{' '}
                            {item.batches.length === 1 ? 'batch' : 'batches'}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 text-[#293B32]">
                          {item.facility.shortName}
                        </td>

                        <td className="px-4 py-3.5 text-right tabular-nums">
                          <span className="font-semibold text-[#293B32]">
                            {item.usableStock}
                          </span>{' '}
                          <span className="text-xs text-[#64756B]">{item.medicine.unit}</span>
                          {item.incomingStock > 0 && (
                            <p className="text-[11px] text-[#477B61]">
                              +{item.incomingStock} incoming
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-right tabular-nums text-[#64756B]">
                          {item.safetyStock}
                        </td>

                        <td className="px-4 py-3.5 text-right tabular-nums text-[#293B32]">
                          {item.avgDailyConsumption}/day
                        </td>

                        <td className="px-4 py-3.5 text-right tabular-nums font-medium">
                          {item.daysRemaining !== null ? (
                            <span
                              className={
                                item.daysRemaining <= 5
                                  ? 'text-[#963C3C]'
                                  : item.daysRemaining <= 10
                                  ? 'text-[#875912]'
                                  : 'text-[#293B32]'
                              }
                            >
                              {Math.round(item.daysRemaining)} d
                            </span>
                          ) : (
                            <span className="text-[#64756B]">—</span>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          {item.expiredStock > 0 ? (
                            <StatusPill
                              tone="critical"
                              label={`${item.expiredStock} expired`}
                            />
                          ) : item.nearExpiryStock > 0 ? (
                            <StatusPill
                              tone="warning"
                              label={`${item.nearExpiryStock} expiring soon`}
                            />
                          ) : (
                            <span className="text-xs text-[#64756B]">
                              {item.earliestUsableExpiryDays !== null
                                ? `${item.earliestUsableExpiryDays}d+`
                                : 'None'}
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-3.5">
                          <StatusPill tone={badge.tone} label={badge.label} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* EXPIRY & FEFO WATCH TAB */}
      {subTab === 'expiry' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#D4E2D8] bg-[#E6F0E9]/60 px-5 py-3.5 text-sm text-[#24543F]">
            Batches below are ordered strictly by <strong>FEFO (First Expiry, First Out)</strong>.
            We only recommend moving stock to another facility when transit time and that
            facility&apos;s daily usage allow full consumption before expiry.
          </div>

          {filteredExpiries.length === 0 ? (
            <Card className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <CheckCircle2 className="h-8 w-8 text-[#477B61]" />
              <p className="mt-3 text-base font-medium text-[#293B32]">
                No batches nearing expiry in this view
              </p>
              <p className="mt-1 text-sm text-[#64756B]">
                Every active batch has more than {state.settings.nearExpiryWarningDays} days of
                shelf life remaining.
              </p>
            </Card>
          ) : (
            <div className="space-y-4">
              {filteredExpiries.map((exp) => (
                <Card key={exp.batch.id} className="p-5">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {exp.daysUntilExpiry <= 0 ? (
                          <StatusPill tone="critical" label="Expired" />
                        ) : exp.actionType === 'transfer_recommended' ? (
                          <StatusPill
                            tone="warning"
                            label={`Expires in ${exp.daysUntilExpiry} days`}
                          />
                        ) : exp.actionType === 'clinical_review' ? (
                          <StatusPill
                            tone="critical"
                            label={`Expires in ${exp.daysUntilExpiry} days`}
                          />
                        ) : (
                          <StatusPill
                            tone="info"
                            label={`FEFO #${exp.fefoPriority} · ${exp.daysUntilExpiry} days left`}
                          />
                        )}
                        <h3 className="text-base font-semibold text-[#293B32]">
                          {exp.medicine.name} — Batch {exp.batch.batchNumber}
                        </h3>
                      </div>

                      <p className="text-sm text-[#64756B]">
                        At <strong className="text-[#293B32]">{exp.facility.name}</strong> &middot;{' '}
                        {exp.batch.quantity} {exp.medicine.unit} &middot; Expires{' '}
                        {formatFullDate(exp.batch.expiryDate)}
                      </p>
                      <p className="text-sm text-[#293B32]">{exp.reason}</p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {exp.actionType === 'quarantine_expired' && (
                        <button
                          type="button"
                          onClick={() => quarantineBatch(exp.batch.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#D97777] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#b85d5d] transition-colors"
                        >
                          <ShieldAlert className="h-3.5 w-3.5" />
                          Quarantine batch
                        </button>
                      )}

                      {exp.actionType === 'transfer_recommended' &&
                        exp.transferTargetFacility && (
                          <button
                            type="button"
                            onClick={() => executeExpiryTransfer(exp)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#477B61] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#24543F] transition-colors"
                          >
                            Move to {exp.transferTargetFacility.shortName}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        )}

                      {exp.actionType === 'clinical_review' && (
                        <button
                          type="button"
                          onClick={() => quarantineBatch(exp.batch.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3EAE4] bg-white px-3.5 py-2 text-xs font-medium text-[#293B32] hover:bg-[#F7FAF7]"
                        >
                          <AlertTriangle className="h-3.5 w-3.5 text-[#E9B96E]" />
                          Quarantine / set aside
                        </button>
                      )}

                      {exp.actionType === 'use_locally' && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#E6F0E9] px-3 py-1.5 text-xs font-medium text-[#24543F]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Dispense first locally
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4">
                    <QuietInsightPanel explanation={exp.explanation} />
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* DETAIL SLIDE-OVER DRAWER */}
      <SlideDrawer
        open={Boolean(selectedItem)}
        onClose={() => setSelectedKey(null)}
        title={selectedItem?.medicine.name ?? ''}
        subtitle={
          selectedItem
            ? `${selectedItem.facility.name} · ${selectedItem.medicine.genericName}`
            : ''
        }
      >
        {selectedItem && (
          <div className="space-y-6">
            {/* Summary metrics */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-[#E3EAE4] bg-[#F7FAF7] p-3">
                <p className="text-xs text-[#64756B]">Available</p>
                <p className="mt-1 text-lg font-semibold text-[#293B32]">
                  {selectedItem.usableStock}
                </p>
                <p className="text-[11px] text-[#64756B]">{selectedItem.medicine.unit}</p>
              </div>
              <div className="rounded-lg border border-[#E3EAE4] bg-[#F7FAF7] p-3">
                <p className="text-xs text-[#64756B]">Minimum</p>
                <p className="mt-1 text-lg font-semibold text-[#293B32]">
                  {selectedItem.safetyStock}
                </p>
                <p className="text-[11px] text-[#64756B]">Safety reserve</p>
              </div>
              <div className="rounded-lg border border-[#E3EAE4] bg-[#F7FAF7] p-3">
                <p className="text-xs text-[#64756B]">Daily use</p>
                <p className="mt-1 text-lg font-semibold text-[#293B32]">
                  {selectedItem.avgDailyConsumption}
                </p>
                <p className="text-[11px] text-[#64756B]">
                  {selectedItem.consumptionTrend === 'rising'
                    ? 'Trending up'
                    : selectedItem.consumptionTrend === 'easing'
                    ? 'Easing slightly'
                    : 'Steady pace'}
                </p>
              </div>
              <div className="rounded-lg border border-[#E3EAE4] bg-[#F7FAF7] p-3">
                <p className="text-xs text-[#64756B]">Runway</p>
                <p className="mt-1 text-lg font-semibold text-[#293B32]">
                  {selectedItem.daysRemaining !== null
                    ? `${Math.round(selectedItem.daysRemaining)}d`
                    : '—'}
                </p>
                <p className="text-[11px] text-[#64756B]">
                  {selectedItem.projectedStockoutDate
                    ? `Out ~${formatShortDate(selectedItem.projectedStockoutDate)}`
                    : 'No usage logged'}
                </p>
              </div>
            </div>

            {/* Historical consumption chart */}
            <div>
              <h3 className="text-sm font-semibold text-[#293B32]">
                14-day consumption history
              </h3>
              <p className="text-xs text-[#64756B]">
                Daily units dispensed at {selectedItem.facility.shortName}
              </p>
              <div className="mt-3 h-40 w-full rounded-lg border border-[#E3EAE4] p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={selectedItem.history.slice(-14).map((d) => ({
                      day: formatShortDate(d.date),
                      units: d.units,
                    }))}
                  >
                    <XAxis
                      dataKey="day"
                      tick={{ fontSize: 10, fill: '#64756B' }}
                      axisLine={false}
                      tickLine={false}
                      interval={2}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: '#64756B' }}
                      axisLine={false}
                      tickLine={false}
                      width={28}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #E3EAE4',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="units" fill="#477B61" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Batch breakdown (FEFO ordered) */}
            <div>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#293B32]">
                    Batches (FEFO order)
                  </h3>
                  <p className="text-xs text-[#64756B]">
                    First-expiring usable batches are highlighted at the top
                  </p>
                </div>
              </div>

              <div className="mt-3 space-y-2.5">
                {selectedItem.batches.length === 0 ? (
                  <p className="rounded-lg border border-[#E3EAE4] p-4 text-xs text-[#64756B]">
                    No batches currently in stock at this facility.
                  </p>
                ) : (
                  selectedItem.batches.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-col justify-between gap-2 rounded-lg border border-[#E3EAE4] px-3.5 py-3 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-[#293B32]">
                            {b.batchNumber}
                          </span>
                          {b.fefoRank === 1 && !b.isExpired && !b.quarantined && (
                            <StatusPill tone="healthy" label="Use first (FEFO #1)" showDot={false} />
                          )}
                          {b.quarantined && (
                            <StatusPill tone="neutral" label="Quarantined" showDot={false} />
                          )}
                          {b.isExpired && !b.quarantined && (
                            <StatusPill tone="critical" label="Expired" />
                          )}
                          {b.isNearExpiry && (
                            <StatusPill
                              tone="warning"
                              label={`${b.daysUntilExpiry}d left`}
                            />
                          )}
                        </div>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-[#64756B]">
                          <Calendar className="h-3 w-3" />
                          Expires {formatFullDate(b.expiryDate)} &middot; Received{' '}
                          {formatShortDate(b.receivedDate)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {editingBatchId === b.id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              value={batchQtyDraft}
                              onChange={(e) => setBatchQtyDraft(e.target.value)}
                              className="w-20 rounded border border-[#477B61] px-2 py-1 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                updateBatchQuantity(b.id, Number(batchQtyDraft));
                                setEditingBatchId(null);
                              }}
                              className="rounded bg-[#477B61] px-2 py-1 text-xs text-white"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className="text-sm font-semibold text-[#293B32]">
                              {b.quantity} {selectedItem.medicine.unit}
                            </span>
                            {!b.quarantined && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingBatchId(b.id);
                                  setBatchQtyDraft(String(b.quantity));
                                }}
                                className="rounded border border-[#E3EAE4] px-2 py-1 text-xs text-[#64756B] hover:bg-[#F7FAF7] hover:text-[#293B32]"
                              >
                                Edit
                              </button>
                            )}
                            {b.isExpired && !b.quarantined && (
                              <button
                                type="button"
                                onClick={() => quarantineBatch(b.id)}
                                className="rounded bg-[#FBEDED] px-2 py-1 text-xs font-medium text-[#963C3C] hover:bg-[#f6dada]"
                              >
                                Quarantine
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Practical Quick Actions */}
            <div className="grid gap-4 border-t border-[#E3EAE4] pt-5 sm:grid-cols-2">
              <div className="rounded-lg border border-[#E3EAE4] bg-[#F7FAF7] p-3.5">
                <p className="text-xs font-semibold text-[#293B32]">
                  Record today&apos;s dispensing
                </p>
                <p className="mt-0.5 text-[11px] text-[#64756B]">
                  Deducts from the earliest-expiring usable batch automatically.
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    value={dispenseQty}
                    onChange={(e) => setDispenseQty(e.target.value)}
                    className="w-20 rounded-lg border border-[#E3EAE4] bg-white px-2.5 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      recordDailyUsage(
                        selectedItem.facility.id,
                        selectedItem.medicine.id,
                        Number(dispenseQty) || 1
                      )
                    }
                    className="rounded-lg bg-[#477B61] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#24543F]"
                  >
                    Log dispensed
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-[#E3EAE4] bg-[#F7FAF7] p-3.5">
                <p className="text-xs font-semibold text-[#293B32]">
                  Adjust minimum reserve
                </p>
                <p className="mt-0.5 text-[11px] text-[#64756B]">
                  Safety threshold for alerts and transfer protection.
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={safetyDraft}
                    onChange={(e) => setSafetyDraft(e.target.value)}
                    className="w-20 rounded-lg border border-[#E3EAE4] bg-white px-2.5 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateSafetyStock(
                        selectedItem.facility.id,
                        selectedItem.medicine.id,
                        Number(safetyDraft) || 0
                      )
                    }
                    className="rounded-lg border border-[#D4E2D8] bg-white px-3 py-1.5 text-xs font-medium text-[#24543F] hover:bg-[#E6F0E9]"
                  >
                    Update min
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </SlideDrawer>

      {/* ADD STOCK MODAL */}
      <Modal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add medicine batch"
        subtitle="Record incoming stock or an initial facility inventory count."
      >
        <form onSubmit={handleCreateBatch} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#293B32]">Facility</label>
            <select
              value={newFacilityId}
              onChange={(e) => setNewFacilityId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E3EAE4] bg-white px-3 py-2 text-sm text-[#293B32] focus:border-[#477B61] focus:outline-none"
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
              value={newMedicineId}
              onChange={(e) => setNewMedicineId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E3EAE4] bg-white px-3 py-2 text-sm text-[#293B32] focus:border-[#477B61] focus:outline-none"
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
              <label className="block text-xs font-medium text-[#293B32]">Batch number</label>
              <input
                type="text"
                required
                placeholder="e.g. INS-2612A"
                value={newBatchNumber}
                onChange={(e) => setNewBatchNumber(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E3EAE4] px-3 py-2 text-sm focus:border-[#477B61] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#293B32]">Quantity</label>
              <input
                type="number"
                required
                min={1}
                value={newQty}
                onChange={(e) => setNewQty(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E3EAE4] px-3 py-2 text-sm focus:border-[#477B61] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#293B32]">Expiry date</label>
            <input
              type="date"
              required
              value={newExpiry}
              onChange={(e) => setNewExpiry(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E3EAE4] px-3 py-2 text-sm focus:border-[#477B61] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="rounded-lg border border-[#E3EAE4] px-4 py-2 text-sm font-medium text-[#64756B] hover:bg-[#F7FAF7]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#477B61] px-4 py-2 text-sm font-medium text-white hover:bg-[#24543F]"
            >
              Save batch
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
