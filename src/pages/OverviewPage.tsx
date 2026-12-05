import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Package,
  Truck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CareIllustration, Card, StatusPill } from '../components/ui';
import { NavPage } from '../components/Layout';
import { useMedSupply } from '../context/MedSupplyContext';

interface OverviewPageProps {
  onNavigate: (
    page: NavPage,
    options?: {
      inventorySubTab?: 'stock' | 'expiry';
      highlightProposalKey?: string;
    }
  ) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({ onNavigate }) => {
  const {
    state,
    summaries,
    proposals,
    attentionAlerts,
    overviewActions,
    approveTransferProposal,
  } = useMedSupply();

  const medicinesNeedingAttentionCount = new Set(
    summaries
      .filter((s) => s.status === 'critical' || s.status === 'low')
      .map((s) => s.medicine.id)
  ).size;

  const inTransitCount = state.transfers.filter(
    (t) => t.status === 'approved' || t.status === 'in_transit'
  ).length;

  const statusCounts = {
    healthy: summaries.filter((s) => s.status === 'healthy').length,
    watch: summaries.filter((s) => s.status === 'watch').length,
    low: summaries.filter((s) => s.status === 'low').length,
    critical: summaries.filter((s) => s.status === 'critical').length,
  };

  const healthChartData = [
    { name: 'Healthy', count: statusCounts.healthy, color: '#477B61' },
    { name: 'Watch', count: statusCounts.watch, color: '#B9D2C0' },
    { name: 'Low Stock', count: statusCounts.low, color: '#E9B96E' },
    { name: 'Critical', count: statusCounts.critical, color: '#D97777' },
  ];

  const handleAlertAction = (
    targetTab: 'transfers' | 'procurement' | 'inventory' | 'expiry',
    proposalKey?: string
  ) => {
    if (targetTab === 'expiry') {
      onNavigate('inventory', { inventorySubTab: 'expiry' });
    } else if (targetTab === 'transfers') {
      onNavigate('transfers', { highlightProposalKey: proposalKey });
    } else {
      onNavigate(targetTab);
    }
  };

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E3EAE4] bg-white px-6 py-6 sm:flex-row sm:items-center sm:px-8">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#477B61]">
            {state.facilities.length} connected healthcare facilities
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#293B32] sm:text-3xl">
            Good morning!
          </h1>
          <p className="mt-1.5 text-sm text-[#64756B] sm:text-base">
            Here&apos;s what&apos;s happening across your healthcare network today.
          </p>
        </div>
        <CareIllustration className="hidden h-16 w-16 shrink-0 sm:block" />
      </section>

      {/* Three Compact Metrics */}
      <section className="grid gap-4 sm:grid-cols-3">
        <Card className="px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#64756B]">Medicines tracked</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E6F0E9] text-[#24543F]">
              <Package className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold text-[#293B32]">
            {state.medicines.length}
          </p>
          <p className="mt-0.5 text-xs text-[#64756B]">
            Across {state.facilities.length} facilities ({summaries.length} stock lines)
          </p>
        </Card>

        <Card className="px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#64756B]">
              Medicines needing attention
            </span>
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                medicinesNeedingAttentionCount > 0
                  ? 'bg-[#FDF5E7] text-[#875912]'
                  : 'bg-[#E6F0E9] text-[#24543F]'
              }`}
            >
              <AlertCircle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold text-[#293B32]">
            {medicinesNeedingAttentionCount}
          </p>
          <p className="mt-0.5 text-xs text-[#64756B]">
            {statusCounts.critical} critical &middot; {statusCounts.low} low stock locations
          </p>
        </Card>

        <Card className="px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#64756B]">
              Transfers awaiting approval
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#DCECEB] text-[#24543F]">
              <Truck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold text-[#293B32]">{proposals.length}</p>
          <p className="mt-0.5 text-xs text-[#64756B]">
            {inTransitCount} {inTransitCount === 1 ? 'transfer' : 'transfers'} currently in transit
          </p>
        </Card>
      </section>

      {/* Main 2-column editorial layout */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Needs Your Attention + Suggested Actions */}
        <div className="space-y-6 lg:col-span-8">
          {/* Needs Your Attention */}
          <Card className="p-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E3EAE4]">
              <div>
                <h2 className="text-base font-semibold text-[#293B32]">Needs your attention</h2>
                <p className="text-xs text-[#64756B]">
                  Prioritised shortages and expiry risks across the network
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('forecasts')}
                className="text-xs font-medium text-[#477B61] hover:text-[#24543F]"
              >
                View all forecasts
              </button>
            </div>

            {attentionAlerts.length === 0 ? (
              <div className="flex items-center gap-3 py-8 text-sm text-[#64756B]">
                <CheckCircle2 className="h-5 w-5 text-[#477B61]" />
                <span>All monitored medicines are comfortably stocked right now.</span>
              </div>
            ) : (
              <ul className="divide-y divide-[#E3EAE4]">
                {attentionAlerts.map((alert) => (
                  <li
                    key={alert.id}
                    className="flex flex-col justify-between gap-3 py-4 first:pt-4 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <StatusPill
                          tone={alert.severity === 'critical' ? 'critical' : 'warning'}
                          label={alert.severity === 'critical' ? 'Urgent' : 'Attention'}
                        />
                        <p className="text-sm font-medium text-[#293B32]">{alert.title}</p>
                      </div>
                      <p className="text-sm text-[#64756B]">{alert.detail}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAlertAction(alert.targetTab, alert.proposalKey)}
                      className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-[#D4E2D8] bg-[#F7FAF7] px-3 py-1.5 text-xs font-medium text-[#24543F] hover:bg-[#E6F0E9] transition-colors sm:self-center"
                    >
                      {alert.actionLabel}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Suggested Actions */}
          <Card className="p-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E3EAE4]">
              <div>
                <h2 className="text-base font-semibold text-[#293B32]">Suggested actions</h2>
                <p className="text-xs text-[#64756B]">
                  Here&apos;s what we recommend to keep every clinic supplied
                </p>
              </div>
            </div>

            {overviewActions.length === 0 ? (
              <div className="flex items-center gap-3 py-8 text-sm text-[#64756B]">
                <CheckCircle2 className="h-5 w-5 text-[#477B61]" />
                <span>No urgent transfers or replenishment orders are needed right now.</span>
              </div>
            ) : (
              <div className="divide-y divide-[#E3EAE4]">
                {overviewActions.map((act) => (
                  <div
                    key={act.id}
                    className="flex flex-col justify-between gap-4 py-4 first:pt-4 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-[#293B32]">{act.headline}</p>
                      <p className="text-sm text-[#64756B]">{act.reason}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {act.proposal ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate('transfers', {
                                highlightProposalKey: act.proposal!.proposalKey,
                              })
                            }
                            className="rounded-lg border border-[#E3EAE4] bg-white px-3 py-1.5 text-xs font-medium text-[#293B32] hover:bg-[#F7FAF7]"
                          >
                            Review
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              approveTransferProposal(
                                act.proposal!,
                                act.proposal!.recommendedQuantity
                              )
                            }
                            className="rounded-lg bg-[#477B61] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#24543F] transition-colors"
                          >
                            Approve move
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            act.tab === 'expiry'
                              ? onNavigate('inventory', { inventorySubTab: 'expiry' })
                              : onNavigate(act.tab)
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#477B61] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#24543F] transition-colors"
                        >
                          Review
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right column: Small Inventory Health Summary & Quick Facility Snapshot */}
        <div className="space-y-6 lg:col-span-4">
          <Card className="p-6">
            <h2 className="text-base font-semibold text-[#293B32]">Inventory health</h2>
            <p className="mt-0.5 text-xs text-[#64756B]">
              Overall stock status across all {summaries.length} medicine-facility lines
            </p>

            <div className="mt-4 h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={healthChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                >
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={76}
                    tick={{ fill: '#293B32', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#F7FAF7' }}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E3EAE4',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={20}>
                    {healthChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#E3EAE4] pt-4 text-xs">
              <div className="flex items-center justify-between rounded-lg bg-[#F7FAF7] px-3 py-2">
                <span className="text-[#64756B]">Healthy</span>
                <span className="font-semibold text-[#24543F]">{statusCounts.healthy}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#F7FAF7] px-3 py-2">
                <span className="text-[#64756B]">Watch</span>
                <span className="font-semibold text-[#293B32]">{statusCounts.watch}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#FDF5E7] px-3 py-2">
                <span className="text-[#875912]">Low</span>
                <span className="font-semibold text-[#875912]">{statusCounts.low}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#FBEDED] px-3 py-2">
                <span className="text-[#963C3C]">Critical</span>
                <span className="font-semibold text-[#963C3C]">{statusCounts.critical}</span>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#293B32]">Where stock sits</h2>
              <Clock className="h-4 w-4 text-[#64756B]" />
            </div>
            <p className="mt-0.5 text-xs text-[#64756B]">
              Quick snapshot of items needing attention per facility
            </p>
            <ul className="mt-4 space-y-2.5">
              {state.facilities.map((fac) => {
                const facItems = summaries.filter((s) => s.facility.id === fac.id);
                const flagged = facItems.filter(
                  (s) => s.status === 'critical' || s.status === 'low'
                ).length;
                return (
                  <li
                    key={fac.id}
                    className="flex items-center justify-between rounded-lg border border-[#E3EAE4] px-3.5 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#293B32]">{fac.shortName}</p>
                      <p className="text-xs text-[#64756B]">{fac.type}</p>
                    </div>
                    {flagged > 0 ? (
                      <StatusPill tone="warning" label={`${flagged} low`} />
                    ) : (
                      <StatusPill tone="healthy" label="All steady" />
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
};
