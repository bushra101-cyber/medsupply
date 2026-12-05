import React from 'react';
import {
  ArrowLeftRight,
  CalendarClock,
  ClipboardList,
  Download,
  FileSpreadsheet,
  ShieldAlert,
} from 'lucide-react';
import { Card } from '../components/ui';
import { useMedSupply } from '../context/MedSupplyContext';
import { downloadCSV } from '../utils/csvExport';

export const ReportsPage: React.FC = () => {
  const {
    state,
    todayISO,
    summaries,
    forecasts,
    expiryAnalyses,
    showToast,
  } = useMedSupply();

  const totalInventoryValue = summaries.reduce(
    (sum, s) => sum + s.usableStock * s.medicine.unitCost,
    0
  );

  const openOrdersValue = state.procurementOrders
    .filter((po) => po.status === 'ordered')
    .reduce((sum, po) => sum + po.quantity * po.unitCost, 0);

  const completedOrInTransitTransfers = state.transfers.filter(
    (t) => t.status === 'completed' || t.status === 'in_transit'
  ).length;

  const exportInventoryCSV = () => {
    downloadCSV(
      `medsupply-inventory-${todayISO}.csv`,
      [
        'Facility',
        'Medicine',
        'Category',
        'Unit',
        'Usable Stock',
        'Incoming Stock',
        'Minimum Safety Stock',
        'Avg Daily Use',
        'Days Remaining',
        'Near Expiry Units',
        'Expired Units',
        'Status',
      ],
      summaries.map((s) => [
        s.facility.name,
        s.medicine.name,
        s.medicine.category,
        s.medicine.unit,
        s.usableStock,
        s.incomingStock,
        s.safetyStock,
        s.avgDailyConsumption,
        s.daysRemaining ?? 'N/A',
        s.nearExpiryStock,
        s.expiredStock,
        s.status,
      ])
    );
    showToast('Downloaded Inventory Health CSV.');
  };

  const exportForecastsCSV = () => {
    downloadCSV(
      `medsupply-forecasts-${todayISO}.csv`,
      [
        'Facility',
        'Medicine',
        'Current Stock',
        'Incoming Stock',
        'Avg Daily Use',
        'Estimated Days Remaining',
        'Projected Stockout Date',
        'Risk Level',
        'Reason',
        'Recommended Next Step',
      ],
      forecasts.map((f) => [
        f.facility.name,
        f.medicine.name,
        f.currentStock,
        f.incomingStock,
        f.avgDailyConsumption,
        f.estimatedDaysRemaining ?? 'N/A',
        f.projectedStockoutDate ?? 'N/A',
        f.riskLevel,
        f.reason,
        f.recommendedNextStep,
      ])
    );
    showToast('Downloaded Shortage Forecasts CSV.');
  };

  const exportTransfersCSV = () => {
    downloadCSV(
      `medsupply-transfers-${todayISO}.csv`,
      [
        'Transfer ID',
        'Medicine',
        'From Facility',
        'To Facility',
        'Batch Number',
        'Batch Expiry',
        'Quantity',
        'Transit Hours',
        'Status',
        'Date',
        'Notes',
      ],
      state.transfers.map((t) => {
        const med = state.medicines.find((m) => m.id === t.medicineId);
        const from = state.facilities.find((f) => f.id === t.fromFacilityId);
        const to = state.facilities.find((f) => f.id === t.toFacilityId);
        return [
          t.id,
          med?.name ?? t.medicineId,
          from?.name ?? t.fromFacilityId,
          to?.name ?? t.toFacilityId,
          t.batchNumber,
          t.batchExpiryDate,
          t.quantity,
          t.transitHours,
          t.status,
          t.updatedAt,
          t.notes ?? '',
        ];
      })
    );
    showToast('Downloaded Transfer Log CSV.');
  };

  const exportProcurementCSV = () => {
    downloadCSV(
      `medsupply-procurement-${todayISO}.csv`,
      [
        'Order ID',
        'Facility',
        'Medicine',
        'Supplier',
        'Quantity',
        'Unit Cost',
        'Total Cost',
        'Expected Arrival',
        'Status',
      ],
      state.procurementOrders.map((po) => {
        const med = state.medicines.find((m) => m.id === po.medicineId);
        const fac = state.facilities.find((f) => f.id === po.facilityId);
        return [
          po.id,
          fac?.name ?? po.facilityId,
          med?.name ?? po.medicineId,
          po.supplierName,
          po.quantity,
          po.unitCost.toFixed(2),
          (po.quantity * po.unitCost).toFixed(2),
          po.expectedArrivalDate,
          po.status,
        ];
      })
    );
    showToast('Downloaded Procurement Orders CSV.');
  };

  const exportExpiryCSV = () => {
    downloadCSV(
      `medsupply-expiry-fefo-${todayISO}.csv`,
      [
        'FEFO Priority',
        'Facility',
        'Medicine',
        'Batch Number',
        'Quantity',
        'Expiry Date',
        'Days Until Expiry',
        'Facility Daily Use',
        'Recommended Action',
        'Reason',
      ],
      expiryAnalyses.map((e) => [
        e.fefoPriority,
        e.facility.name,
        e.medicine.name,
        e.batch.batchNumber,
        e.batch.quantity,
        e.batch.expiryDate,
        e.daysUntilExpiry,
        e.facilityDailyConsumption,
        e.actionLabel,
        e.reason,
      ])
    );
    showToast('Downloaded Expiry & FEFO Audit CSV.');
  };

  const reportCards = [
    {
      title: 'Inventory Health & Stock Levels',
      description:
        'Complete facility-by-facility inventory balances, safety minimums, daily consumption, and days remaining.',
      countLabel: `${summaries.length} stock records`,
      icon: FileSpreadsheet,
      onDownload: exportInventoryCSV,
    },
    {
      title: 'Shortage Forecasts',
      description:
        'Projected stockout dates, consumption trends, risk classifications, and plain-English recommendations.',
      countLabel: `${forecasts.length} forecasts`,
      icon: CalendarClock,
      onDownload: exportForecastsCSV,
    },
    {
      title: 'Redistribution & Transfer Log',
      description:
        'Full audit trail of approved, in-transit, completed, and declined inter-facility medicine transfers.',
      countLabel: `${state.transfers.length} transfer records`,
      icon: ArrowLeftRight,
      onDownload: exportTransfersCSV,
    },
    {
      title: 'Procurement Orders',
      description:
        'Purchase orders placed with suppliers, expected delivery dates, estimated costs, and receipt statuses.',
      countLabel: `${state.procurementOrders.length} purchase orders`,
      icon: ClipboardList,
      onDownload: exportProcurementCSV,
    },
    {
      title: 'Expiry & FEFO Audit',
      description:
        'Batches within the expiry watch window ranked by First Expiry, First Out with realistic action guidance.',
      countLabel: `${expiryAnalyses.length} batches watched`,
      icon: ShieldAlert,
      onDownload: exportExpiryCSV,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#293B32]">Reports</h1>
        <p className="mt-1 text-sm text-[#64756B]">
          Export clean CSV reports for hospital leadership, pharmacy audits, and supply
          reviews.
        </p>
      </div>

      {/* Calm Network Summary Row */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="px-5 py-4">
          <p className="text-xs font-medium text-[#64756B]">Usable stock valuation</p>
          <p className="mt-1.5 text-2xl font-semibold text-[#293B32]">
            ${totalInventoryValue.toLocaleString('en-US', { maximumFractionDigits: 0 })}
          </p>
          <p className="mt-0.5 text-xs text-[#64756B]">Across all 5 healthcare facilities</p>
        </Card>

        <Card className="px-5 py-4">
          <p className="text-xs font-medium text-[#64756B]">Open procurement commitments</p>
          <p className="mt-1.5 text-2xl font-semibold text-[#293B32]">
            ${openOrdersValue.toLocaleString('en-US', { maximumFractionDigits: 0 })}
          </p>
          <p className="mt-0.5 text-xs text-[#64756B]">
            {state.procurementOrders.filter((p) => p.status === 'ordered').length} incoming
            deliveries
          </p>
        </Card>

        <Card className="px-5 py-4">
          <p className="text-xs font-medium text-[#64756B]">Active & completed transfers</p>
          <p className="mt-1.5 text-2xl font-semibold text-[#293B32]">
            {completedOrInTransitTransfers}
          </p>
          <p className="mt-0.5 text-xs text-[#64756B]">
            Internal moves protecting local clinic supply
          </p>
        </Card>
      </div>

      {/* Exportable Reports */}
      <div className="grid gap-4 md:grid-cols-2">
        {reportCards.map((rc) => {
          const Icon = rc.icon;
          return (
            <Card key={rc.title} className="flex flex-col justify-between p-5">
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F0E9] text-[#24543F]">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[#293B32]">{rc.title}</h2>
                  <p className="mt-1 text-sm text-[#64756B]">{rc.description}</p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[#E3EAE4] pt-3.5">
                <span className="text-xs font-medium text-[#64756B]">{rc.countLabel}</span>
                <button
                  type="button"
                  onClick={rc.onDownload}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#477B61] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#24543F] transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Facility Network Directory */}
      <Card className="p-6">
        <h2 className="text-base font-semibold text-[#293B32]">
          Facility network summary
        </h2>
        <p className="mt-0.5 text-xs text-[#64756B]">
          Live stock health overview by facility
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E3EAE4] bg-[#F7FAF7] text-xs font-medium text-[#64756B]">
                <th className="px-4 py-2.5">Facility</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5">Location</th>
                <th className="px-4 py-2.5 text-right">Healthy lines</th>
                <th className="px-4 py-2.5 text-right">Attention needed</th>
                <th className="px-4 py-2.5 text-right">Est. value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EAE4]">
              {state.facilities.map((fac) => {
                const facItems = summaries.filter((s) => s.facility.id === fac.id);
                const healthy = facItems.filter((s) => s.status === 'healthy').length;
                const attention = facItems.filter(
                  (s) => s.status === 'critical' || s.status === 'low'
                ).length;
                const value = facItems.reduce(
                  (sum, s) => sum + s.usableStock * s.medicine.unitCost,
                  0
                );

                return (
                  <tr key={fac.id}>
                    <td className="px-4 py-3 font-medium text-[#293B32]">{fac.name}</td>
                    <td className="px-4 py-3 text-[#64756B]">{fac.type}</td>
                    <td className="px-4 py-3 text-[#64756B]">{fac.location}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#24543F]">
                      {healthy}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-medium text-[#875912]">
                      {attention}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#293B32]">
                      ${value.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
