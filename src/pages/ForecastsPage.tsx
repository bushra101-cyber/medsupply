import React, { useMemo, useState } from 'react';
import { ArrowRight, Search, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import {
  Area,
  AreaChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, PillTone, StatusPill } from '../components/ui';
import { NavPage } from '../components/Layout';
import { useMedSupply } from '../context/MedSupplyContext';
import { ForecastItem, ForecastRiskLevel } from '../types/supply';
import { formatFullDate } from '../utils/dateUtils';

interface ForecastsPageProps {
  onNavigate: (page: NavPage) => void;
}

const RISK_PILL: Record<ForecastRiskLevel, PillTone> = {
  Critical: 'critical',
  High: 'warning',
  Moderate: 'info',
  Low: 'healthy',
};

export const ForecastsPage: React.FC<ForecastsPageProps> = ({ onNavigate }) => {
  const { state, forecasts } = useMedSupply();
  const [searchQuery, setSearchQuery] = useState('');
  const [facilityId, setFacilityId] = useState('all');
  const [riskFilter, setRiskFilter] = useState<'all' | 'urgent'>('all');
  const [selectedForecastKey, setSelectedForecastKey] = useState<string | null>(
    forecasts[0]?.key ?? null
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return forecasts.filter((f) => {
      if (facilityId !== 'all' && f.facility.id !== facilityId) return false;
      if (riskFilter === 'urgent' && f.riskLevel !== 'Critical' && f.riskLevel !== 'High') {
        return false;
      }
      if (!q) return true;
      return (
        f.medicine.name.toLowerCase().includes(q) ||
        f.facility.name.toLowerCase().includes(q) ||
        f.reason.toLowerCase().includes(q)
      );
    });
  }, [forecasts, searchQuery, facilityId, riskFilter]);

  const selectedForecast: ForecastItem | null = useMemo(() => {
    return (
      filtered.find((f) => f.key === selectedForecastKey) ?? filtered[0] ?? null
    );
  }, [filtered, selectedForecastKey]);

  const criticalCount = forecasts.filter((f) => f.riskLevel === 'Critical').length;
  const highCount = forecasts.filter((f) => f.riskLevel === 'High').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#293B32]">Forecasts</h1>
        <p className="mt-1 text-sm text-[#64756B]">
          Shortage projections calculated from each facility&apos;s 14-day dispensing history
          and current usable stock.
        </p>
      </div>

      {/* Filters & Summary strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-[#D97777]/45 bg-[#FBEDED] px-3 py-1 font-medium text-[#963C3C]">
            {criticalCount} critical (≤ 5 days)
          </span>
          <span className="rounded-full border border-[#E9B96E]/55 bg-[#FDF5E7] px-3 py-1 font-medium text-[#875912]">
            {highCount} elevated risk
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64756B]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search medicine or facility..."
              className="w-56 rounded-lg border border-[#E3EAE4] bg-white py-2 pl-9 pr-3 text-sm text-[#293B32] placeholder:text-[#64756B] focus:border-[#477B61] focus:outline-none"
            />
          </div>

          <select
            value={facilityId}
            onChange={(e) => setFacilityId(e.target.value)}
            aria-label="Filter forecasts by facility"
            className="rounded-lg border border-[#E3EAE4] bg-white px-3 py-2 text-sm text-[#293B32] focus:border-[#477B61] focus:outline-none"
          >
            <option value="all">All facilities</option>
            {state.facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value as 'all' | 'urgent')}
            aria-label="Filter forecasts by risk"
            className="rounded-lg border border-[#E3EAE4] bg-white px-3 py-2 text-sm text-[#293B32] focus:border-[#477B61] focus:outline-none"
          >
            <option value="all">All risk levels</option>
            <option value="urgent">Critical & High only</option>
          </select>
        </div>
      </div>

      {/* Focused Runway Chart for the selected forecast */}
      {selectedForecast && (
        <Card className="p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <div className="flex items-center gap-2">
                <StatusPill
                  tone={RISK_PILL[selectedForecast.riskLevel]}
                  label={`${selectedForecast.riskLevel} risk`}
                />
                <span className="text-xs text-[#64756B]">
                  {selectedForecast.facility.name}
                </span>
              </div>
              <h2 className="mt-1.5 text-lg font-semibold text-[#293B32]">
                {selectedForecast.medicine.name} — 10-day stock projection
              </h2>
              <p className="mt-0.5 text-sm text-[#64756B]">{selectedForecast.reason}</p>
            </div>

            {selectedForecast.actionType !== 'monitor' && (
              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    selectedForecast.actionType === 'transfer' ? 'transfers' : 'procurement'
                  )
                }
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#477B61] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#24543F]"
              >
                {selectedForecast.actionType === 'transfer'
                  ? 'Go to Transfers'
                  : 'Go to Procurement'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="mt-4 h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={selectedForecast.projectionSeries}
                margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
              >
                <XAxis
                  dataKey="dayLabel"
                  tick={{ fontSize: 11, fill: '#64756B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64756B' }}
                  axisLine={false}
                  tickLine={false}
                  width={36}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E3EAE4',
                    fontSize: '12px',
                  }}
                />
                <ReferenceLine
                  y={selectedForecast.safetyStock}
                  stroke="#E9B96E"
                  strokeDasharray="4 4"
                  label={{
                    value: `Min (${selectedForecast.safetyStock})`,
                    position: 'insideTopRight',
                    fill: '#875912',
                    fontSize: 11,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="projectedStock"
                  name={`Projected (${selectedForecast.medicine.unit})`}
                  stroke="#477B61"
                  strokeWidth={2}
                  fill="#DCECEB"
                  fillOpacity={0.6}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* Predictions List / Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E3EAE4] bg-[#F7FAF7] text-xs font-medium text-[#64756B]">
                <th className="px-5 py-3.5">Medicine & Facility</th>
                <th className="px-4 py-3.5 text-right">Stock</th>
                <th className="px-4 py-3.5 text-right">Daily use</th>
                <th className="px-4 py-3.5 text-right">Days left</th>
                <th className="px-4 py-3.5">Projected stockout</th>
                <th className="px-4 py-3.5">Risk</th>
                <th className="px-5 py-3.5">Reason & Next step</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EAE4]">
              {filtered.map((item) => {
                const isSelected = selectedForecast?.key === item.key;
                return (
                  <tr
                    key={item.key}
                    onClick={() => setSelectedForecastKey(item.key)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#E6F0E9]/55' : 'hover:bg-[#F7FAF7]'
                    }`}
                  >
                    <td className="px-5 py-3.5 align-top">
                      <p className="font-medium text-[#293B32]">{item.medicine.name}</p>
                      <p className="text-xs text-[#64756B]">{item.facility.shortName}</p>
                    </td>

                    <td className="px-4 py-3.5 text-right align-top tabular-nums">
                      <span className="font-semibold text-[#293B32]">
                        {item.currentStock}
                      </span>{' '}
                      <span className="text-xs text-[#64756B]">{item.medicine.unit}</span>
                      {item.incomingStock > 0 && (
                        <p className="text-[11px] text-[#477B61]">
                          +{item.incomingStock} coming
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-right align-top tabular-nums">
                      <span className="inline-flex items-center gap-1 text-[#293B32]">
                        {item.avgDailyConsumption}/d
                        {item.consumptionTrend === 'rising' && (
                          <TrendingUp className="h-3.5 w-3.5 text-[#D97777]" />
                        )}
                        {item.consumptionTrend === 'easing' && (
                          <TrendingDown className="h-3.5 w-3.5 text-[#477B61]" />
                        )}
                        {item.consumptionTrend === 'steady' && (
                          <Minus className="h-3 w-3 text-[#64756B]" />
                        )}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-right align-top tabular-nums font-semibold">
                      {item.estimatedDaysRemaining !== null
                        ? `${Math.round(item.estimatedDaysRemaining)} d`
                        : '—'}
                    </td>

                    <td className="px-4 py-3.5 align-top text-xs text-[#293B32]">
                      {item.projectedStockoutDate
                        ? formatFullDate(item.projectedStockoutDate)
                        : '—'}
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <StatusPill
                        tone={RISK_PILL[item.riskLevel]}
                        label={item.riskLevel}
                      />
                    </td>

                    <td className="px-5 py-3.5 align-top max-w-md">
                      <p className="text-xs text-[#293B32]">{item.reason}</p>
                      <p className="mt-1 text-xs font-medium text-[#24543F]">
                        Next: {item.recommendedNextStep}
                      </p>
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
