import {
  AttentionAlert,
  ConsumptionDay,
  ExpiryBatchAnalysis,
  ForecastItem,
  ForecastRiskLevel,
  InventoryItemSummary,
  MedSupplyState,
  ProcurementSuggestion,
  StockHealthStatus,
  TransferProposal,
} from '../types/supply';
import { addDaysISO, diffDaysISO, formatShortDate, isValidISODate, pairKey } from '../utils/dateUtils';
import { toFiniteNonNegative } from '../utils/validation';

export function computeConsumptionStats(history: ConsumptionDay[]): {
  avgDaily: number;
  recent7Avg: number;
  prior7Avg: number;
  trend: 'rising' | 'steady' | 'easing';
} {
  if (!Array.isArray(history) || history.length === 0) {
    return { avgDaily: 0, recent7Avg: 0, prior7Avg: 0, trend: 'steady' };
  }

  const validDays = history
    .filter((d) => d && isValidISODate(d.date))
    .map((d) => ({
      date: d.date,
      units: toFiniteNonNegative(d.units, 0),
    }));

  if (validDays.length === 0) {
    return { avgDaily: 0, recent7Avg: 0, prior7Avg: 0, trend: 'steady' };
  }

  const sorted = validDays.sort((a, b) => a.date.localeCompare(b.date));
  const recent7 = sorted.slice(-7);
  const prior7 = sorted.slice(-14, -7);

  const recent7Avg =
    recent7.reduce((sum, d) => sum + d.units, 0) / Math.max(1, recent7.length);
  const prior7Avg =
    prior7.length > 0
      ? prior7.reduce((sum, d) => sum + d.units, 0) / prior7.length
      : recent7Avg;

  // Weighted moving average giving slightly higher weight to the most recent 7 days
  const weighted = prior7.length > 0 ? recent7Avg * 0.65 + prior7Avg * 0.35 : recent7Avg;
  const avgDaily = Math.round(weighted * 10) / 10;

  let trend: 'rising' | 'steady' | 'easing' = 'steady';
  if (prior7Avg > 0) {
    const changeRatio = (recent7Avg - prior7Avg) / prior7Avg;
    if (changeRatio >= 0.1) trend = 'rising';
    else if (changeRatio <= -0.1) trend = 'easing';
  }

  return {
    avgDaily,
    recent7Avg: Math.round(recent7Avg * 10) / 10,
    prior7Avg: Math.round(prior7Avg * 10) / 10,
    trend,
  };
}

export function computeInventorySummaries(
  state: MedSupplyState,
  todayISO: string
): InventoryItemSummary[] {
  const safeToday = isValidISODate(todayISO) ? todayISO : addDaysISO('', 0);
  const summaries: InventoryItemSummary[] = [];

  for (const facility of state.facilities) {
    for (const medicine of state.medicines) {
      const key = pairKey(facility.id, medicine.id);
      const rule = state.rules[key];
      const safetyStock = Math.round(toFiniteNonNegative(rule?.safetyStock, 30));
      const history = state.consumptionHistory[key] ?? [];
      const stats = computeConsumptionStats(history);

      const pairBatches = state.batches.filter(
        (b) =>
          b.facilityId === facility.id &&
          b.medicineId === medicine.id &&
          Number.isFinite(b.quantity) &&
          b.quantity > 0
      );

      let usableStock = 0;
      let expiredStock = 0;
      let quarantinedStock = 0;
      let nearExpiryStock = 0;

      const enrichedRaw = pairBatches.map((batch) => {
        const cleanQty = Math.round(toFiniteNonNegative(batch.quantity, 0));
        const rawDiff = diffDaysISO(safeToday, batch.expiryDate);
        // Treat invalid expiry dates as expired/unusable so they never enter usable stock
        const daysUntilExpiry = rawDiff === null ? -1 : rawDiff;
        const isExpired = daysUntilExpiry <= 0;
        const isNearExpiry =
          !isExpired &&
          !batch.quarantined &&
          daysUntilExpiry <= state.settings.nearExpiryWarningDays;

        if (batch.quarantined) {
          quarantinedStock += cleanQty;
        } else if (isExpired) {
          expiredStock += cleanQty;
        } else {
          usableStock += cleanQty;
          if (isNearExpiry) {
            nearExpiryStock += cleanQty;
          }
        }

        return {
          ...batch,
          quantity: cleanQty,
          daysUntilExpiry,
          isExpired,
          isNearExpiry,
          fefoRank: null as number | null,
        };
      });

      // Rank active non-expired batches in FEFO order
      const activeSorted = enrichedRaw
        .filter((b) => !b.isExpired && !b.quarantined)
        .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
      activeSorted.forEach((b, idx) => {
        b.fefoRank = idx + 1;
      });

      const batches = enrichedRaw.sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

      const incomingFromPOs = state.procurementOrders
        .filter(
          (po) =>
            po.facilityId === facility.id &&
            po.medicineId === medicine.id &&
            po.status === 'ordered'
        )
        .reduce((sum, po) => sum + toFiniteNonNegative(po.quantity, 0), 0);

      const incomingFromTransfers = state.transfers
        .filter(
          (t) =>
            t.toFacilityId === facility.id &&
            t.medicineId === medicine.id &&
            (t.status === 'approved' || t.status === 'in_transit')
        )
        .reduce((sum, t) => sum + toFiniteNonNegative(t.quantity, 0), 0);

      const incomingStock = Math.round(incomingFromPOs + incomingFromTransfers);

      const daysRemaining =
        stats.avgDaily > 0 ? Math.max(0, Math.round((usableStock / stats.avgDaily) * 10) / 10) : null;

      const projectedStockoutDate =
        daysRemaining !== null ? addDaysISO(safeToday, Math.floor(daysRemaining)) : null;

      const earliestUsable = activeSorted[0];
      const earliestUsableExpiryDate = earliestUsable ? earliestUsable.expiryDate : null;
      const earliestUsableExpiryDays = earliestUsable ? earliestUsable.daysUntilExpiry : null;

      let status: StockHealthStatus = 'healthy';
      if (
        usableStock === 0 ||
        (daysRemaining !== null && daysRemaining <= 5) ||
        usableStock < safetyStock * 0.45
      ) {
        status = 'critical';
      } else if (
        usableStock < safetyStock ||
        (daysRemaining !== null && daysRemaining <= state.settings.shortageAlertDays)
      ) {
        status = 'low';
      } else if (
        (daysRemaining !== null && daysRemaining <= 16) ||
        nearExpiryStock > 0 ||
        expiredStock > 0
      ) {
        status = 'watch';
      }

      summaries.push({
        key,
        facility,
        medicine,
        usableStock,
        expiredStock,
        quarantinedStock,
        nearExpiryStock,
        incomingStock,
        safetyStock,
        avgDailyConsumption: stats.avgDaily,
        recent7DayAvg: stats.recent7Avg,
        baseline14DayAvg: stats.prior7Avg,
        consumptionTrend: stats.trend,
        daysRemaining,
        projectedStockoutDate,
        earliestUsableExpiryDate,
        earliestUsableExpiryDays,
        status,
        batches,
        history,
      });
    }
  }

  return summaries;
}

export function generateTransferProposals(
  state: MedSupplyState,
  summaries: InventoryItemSummary[]
): TransferProposal[] {
  const proposals: TransferProposal[] = [];
  const allocatedFromBatch: Record<string, number> = {};
  const allocatedFromDonorPair: Record<string, number> = {};

  // Identify facilities needing support, most urgent first
  const needingItems = summaries
    .filter((item) => {
      const alreadyInTransit = state.transfers.some(
        (t) =>
          t.toFacilityId === item.facility.id &&
          t.medicineId === item.medicine.id &&
          (t.status === 'approved' || t.status === 'in_transit')
      );
      if (alreadyInTransit) return false;

      const effectiveStock = item.usableStock + item.incomingStock;
      const effectiveDays =
        item.avgDailyConsumption > 0 ? effectiveStock / item.avgDailyConsumption : 999;

      return effectiveStock < item.safetyStock || effectiveDays <= 11;
    })
    .sort((a, b) => (a.daysRemaining ?? 99) - (b.daysRemaining ?? 99));

  for (const target of needingItems) {
    // Find valid donor facilities for the exact same medicine
    const donors = summaries.filter((candidate) => {
      if (candidate.facility.id === target.facility.id) return false;
      if (candidate.medicine.id !== target.medicine.id) return false;
      if (
        target.medicine.coldChainRequired &&
        (!candidate.facility.coldChainCapable || !target.facility.coldChainCapable)
      ) {
        return false;
      }

      const alreadyAllocated = allocatedFromDonorPair[candidate.key] ?? 0;
      const remainingUsable = candidate.usableStock - alreadyAllocated;
      const surplusAboveSafety = remainingUsable - candidate.safetyStock;
      if (surplusAboveSafety <= 5) return false;

      // Keep donor comfortable (>= 16 days remaining after prior allocations)
      if (
        candidate.avgDailyConsumption > 0 &&
        remainingUsable / candidate.avgDailyConsumption < 16
      ) {
        return false;
      }

      return true;
    });

    let bestProposal: TransferProposal | null = null;

    for (const donor of donors) {
      const transitHours = donor.facility.transitHoursTo[target.facility.id] ?? 6;
      const transitDays = Math.max(0.1, Math.round((transitHours / 24) * 10) / 10);

      // Select valid non-expired batch with remaining unallocated quantity
      const eligibleBatches = donor.batches
        .map((b) => ({
          ...b,
          remainingQty: b.quantity - (allocatedFromBatch[b.id] ?? 0),
        }))
        .filter((b) => {
          if (b.isExpired || b.quarantined || b.remainingQty <= 0) return false;
          // Never transfer medicine that expires during transit or leaves < 5 days at destination
          return b.daysUntilExpiry > Math.ceil(transitDays) + 5;
        });

      if (eligibleBatches.length === 0) continue;

      // Prefer a batch with comfortable shelf life for the receiving clinic
      const selectedBatch = [...eligibleBatches].sort(
        (a, b) => b.daysUntilExpiry - a.daysUntilExpiry
      )[0];

      const alreadyAllocatedFromDonor = allocatedFromDonorPair[donor.key] ?? 0;
      const donorRemainingUsable = donor.usableStock - alreadyAllocatedFromDonor;
      const donorMaxAfterSafety = Math.floor(donorRemainingUsable - donor.safetyStock);
      // Also preserve at least 14 days of donor consumption if possible
      const donorBuffer = Math.ceil(donor.avgDailyConsumption * 14);
      const donorSafeSurplus = Math.max(
        0,
        Math.min(
          donorMaxAfterSafety,
          donorRemainingUsable - Math.max(donor.safetyStock, donorBuffer)
        )
      );
      const usableDonorSurplus = donorSafeSurplus > 0 ? donorSafeSurplus : donorMaxAfterSafety;

      // Check how much the receiving facility can realistically consume before this batch expires
      const usableShelfDaysAtTarget = Math.max(
        0,
        selectedBatch.daysUntilExpiry - transitDays - 2
      );
      const maxConsumableBeforeExpiry =
        target.avgDailyConsumption > 0
          ? Math.floor(target.avgDailyConsumption * usableShelfDaysAtTarget)
          : usableDonorSurplus;

      const maxSafeQuantity = Math.max(
        0,
        Math.min(usableDonorSurplus, selectedBatch.remainingQty, maxConsumableBeforeExpiry)
      );

      if (maxSafeQuantity < 5) continue;

      const desiredTargetStock = Math.max(
        target.safetyStock * 1.45,
        target.avgDailyConsumption * 15
      );
      const rawNeeded = Math.max(
        10,
        Math.ceil((desiredTargetStock - target.usableStock - target.incomingStock) / 5) * 5
      );

      const recommendedQuantity = Math.max(
        Math.min(5, maxSafeQuantity),
        Math.min(rawNeeded, maxSafeQuantity)
      );

      const proposalKey = `${target.medicine.id}::${donor.facility.id}::${target.facility.id}`;
      if (state.declinedProposalKeys.includes(proposalKey)) continue;

      const receiverConsumesBeforeExpiry =
        target.avgDailyConsumption > 0
          ? recommendedQuantity / target.avgDailyConsumption <=
            selectedBatch.daysUntilExpiry - transitDays
          : true;

      if (!receiverConsumesBeforeExpiry) continue;

      const daysAddedForReceiver =
        target.avgDailyConsumption > 0
          ? Math.round((recommendedQuantity / target.avgDailyConsumption) * 10) / 10
          : 14;

      const targetDays = target.daysRemaining ?? 99;
      const urgency: 'critical' | 'high' | 'moderate' =
        targetDays <= 5 || target.usableStock < target.safetyStock * 0.5
          ? 'critical'
          : targetDays <= 9
          ? 'high'
          : 'moderate';

      const daysPhrase =
        target.daysRemaining !== null
          ? `about ${Math.max(1, Math.round(target.daysRemaining))} days of stock left`
          : `stock below its ${target.safetyStock}-${target.medicine.unit} minimum`;

      const proposal: TransferProposal = {
        proposalKey,
        medicine: target.medicine,
        fromFacility: donor.facility,
        toFacility: target.facility,
        selectedBatch,
        remainingShelfLifeDays: selectedBatch.daysUntilExpiry,
        transitHours,
        transitDays,
        sourceUsableStock: donorRemainingUsable,
        sourceSafetyStock: donor.safetyStock,
        targetUsableStock: target.usableStock,
        targetSafetyStock: target.safetyStock,
        targetDailyConsumption: target.avgDailyConsumption,
        targetDaysRemaining: target.daysRemaining,
        maxSafeQuantity,
        recommendedQuantity,
        daysAddedForReceiver,
        receiverConsumesBeforeExpiry,
        urgency,
        headline: `Move ${recommendedQuantity} ${target.medicine.unit} of ${target.medicine.name} from ${donor.facility.shortName} to ${target.facility.shortName}.`,
        subtext: `${target.facility.shortName} has ${daysPhrase}. ${donor.facility.shortName} can safely share up to ${maxSafeQuantity} ${target.medicine.unit} (${transitHours}h transit).`,
        explanation: {
          identified: `${target.facility.name} has ${target.usableStock} ${target.medicine.unit} of ${target.medicine.name} on hand and is using roughly ${target.avgDailyConsumption} ${target.medicine.unit} per day.`,
          whyItMatters: `At this pace, ${target.facility.shortName} only has ${daysPhrase}, putting patient care at risk before a supplier delivery arrives in ${target.medicine.supplierLeadDays} days.`,
          whatUserCanDo: `Approve moving ${recommendedQuantity} ${target.medicine.unit} (Batch ${selectedBatch.batchNumber}, ${selectedBatch.daysUntilExpiry} days shelf life left) from ${donor.facility.shortName}, which keeps ${donor.facility.shortName} safely above its ${donor.safetyStock}-${target.medicine.unit} reserve.`,
          ifNoAction:
            target.projectedStockoutDate !== null
              ? `${target.facility.shortName} is projected to run out around ${formatShortDate(target.projectedStockoutDate)}.`
              : `${target.facility.shortName} will remain below its safety reserve until the next restock.`,
        },
      };

      // Pick the donor that yields the highest safe quantity and shortest transit
      if (
        !bestProposal ||
        proposal.recommendedQuantity > bestProposal.recommendedQuantity ||
        (proposal.recommendedQuantity === bestProposal.recommendedQuantity &&
          proposal.transitHours < bestProposal.transitHours)
      ) {
        bestProposal = proposal;
      }
    }

    if (bestProposal) {
      proposals.push(bestProposal);
      const batchId = bestProposal.selectedBatch.id;
      const donorKey = pairKey(bestProposal.fromFacility.id, bestProposal.medicine.id);
      allocatedFromBatch[batchId] =
        (allocatedFromBatch[batchId] ?? 0) + bestProposal.recommendedQuantity;
      allocatedFromDonorPair[donorKey] =
        (allocatedFromDonorPair[donorKey] ?? 0) + bestProposal.recommendedQuantity;
    }
  }

  // Also check if an expiry-driven transfer makes sense (covered in expiry analysis, optionally surfaced if not duplicate)
  const urgencyOrder = { critical: 0, high: 1, moderate: 2 };
  return proposals.sort((a, b) => {
    const diff = urgencyOrder[a.urgency] - urgencyOrder[b.urgency];
    if (diff !== 0) return diff;
    return (a.targetDaysRemaining ?? 99) - (b.targetDaysRemaining ?? 99);
  });
}

export function generateForecasts(
  state: MedSupplyState,
  summaries: InventoryItemSummary[],
  proposals: TransferProposal[]
): ForecastItem[] {
  const forecasts: ForecastItem[] = [];

  for (const item of summaries) {
    if (item.avgDailyConsumption <= 0) continue;

    const effectiveStock = item.usableStock + item.incomingStock;
    const daysLeftCurrent = item.daysRemaining ?? 99;

    let riskLevel: ForecastRiskLevel = 'Low';
    if (daysLeftCurrent <= 5 || item.usableStock < item.safetyStock * 0.45) {
      riskLevel = 'Critical';
    } else if (daysLeftCurrent <= state.settings.shortageAlertDays || item.usableStock < item.safetyStock) {
      riskLevel = 'High';
    } else if (daysLeftCurrent <= 18) {
      riskLevel = 'Moderate';
    }

    const matchingTransfer = proposals.find(
      (p) => p.medicine.id === item.medicine.id && p.toFacility.id === item.facility.id
    );

    const trendPhrase =
      item.consumptionTrend === 'rising'
        ? `Daily usage rose recently from ${item.baseline14DayAvg} to ${item.recent7DayAvg} ${item.medicine.unit}/day.`
        : item.consumptionTrend === 'easing'
        ? `Daily usage eased slightly to ${item.recent7DayAvg} ${item.medicine.unit}/day.`
        : `Daily usage has been steady around ${item.avgDailyConsumption} ${item.medicine.unit}/day.`;

    const reason =
      item.usableStock < item.safetyStock
        ? `Current stock (${item.usableStock} ${item.medicine.unit}) is below the ${item.safetyStock}-${item.medicine.unit} minimum. ${trendPhrase}`
        : `With ${item.usableStock} ${item.medicine.unit} available, supply covers roughly ${Math.round(daysLeftCurrent)} days. ${trendPhrase}`;

    let recommendedNextStep = 'Continue routine monitoring.';
    let actionType: 'transfer' | 'procure' | 'monitor' = 'monitor';

    if (matchingTransfer) {
      recommendedNextStep = `Transfer ${matchingTransfer.recommendedQuantity} ${item.medicine.unit} from ${matchingTransfer.fromFacility.shortName} (${matchingTransfer.transitHours}h away).`;
      actionType = 'transfer';
    } else if (item.incomingStock > 0) {
      recommendedNextStep = `${item.incomingStock} ${item.medicine.unit} already on the way; verify receipt upon arrival.`;
      actionType = 'monitor';
    } else if (riskLevel === 'Critical' || riskLevel === 'High' || effectiveStock <= item.safetyStock + item.avgDailyConsumption * item.medicine.supplierLeadDays) {
      const targetQty = Math.max(
        20,
        Math.ceil(
          (item.avgDailyConsumption * (state.settings.targetCoverDays + item.medicine.supplierLeadDays) -
            effectiveStock) /
            10
        ) * 10
      );
      recommendedNextStep = `Order ${targetQty} ${item.medicine.unit} from ${item.medicine.supplierName} (${item.medicine.supplierLeadDays}-day lead time).`;
      actionType = 'procure';
    }

    // Build 10-day projection series
    const projectionSeries: ForecastItem['projectionSeries'] = [];
    for (let day = 0; day <= 10; day++) {
      const projectedStock = Math.max(
        0,
        Math.round(item.usableStock - item.avgDailyConsumption * day)
      );
      projectionSeries.push({
        dayLabel: day === 0 ? 'Today' : `+${day}d`,
        projectedStock,
        safetyStock: item.safetyStock,
      });
    }

    forecasts.push({
      key: item.key,
      facility: item.facility,
      medicine: item.medicine,
      currentStock: item.usableStock,
      incomingStock: item.incomingStock,
      safetyStock: item.safetyStock,
      avgDailyConsumption: item.avgDailyConsumption,
      consumptionTrend: item.consumptionTrend,
      estimatedDaysRemaining: item.daysRemaining,
      projectedStockoutDate: item.projectedStockoutDate,
      riskLevel,
      reason,
      recommendedNextStep,
      actionType,
      projectionSeries,
    });
  }

  const riskOrder: Record<ForecastRiskLevel, number> = {
    Critical: 0,
    High: 1,
    Moderate: 2,
    Low: 3,
  };

  return forecasts.sort((a, b) => {
    const diff = riskOrder[a.riskLevel] - riskOrder[b.riskLevel];
    if (diff !== 0) return diff;
    return (a.estimatedDaysRemaining ?? 999) - (b.estimatedDaysRemaining ?? 999);
  });
}

export function generateProcurementSuggestions(
  state: MedSupplyState,
  summaries: InventoryItemSummary[],
  proposals: TransferProposal[]
): ProcurementSuggestion[] {
  const suggestions: ProcurementSuggestion[] = [];

  for (const item of summaries) {
    const leadTimeDays = toFiniteNonNegative(item.medicine.supplierLeadDays, 4);
    const targetCoverDays = Math.max(1, toFiniteNonNegative(state.settings.targetCoverDays, 30));
    const avgDaily = toFiniteNonNegative(item.avgDailyConsumption, 0);
    const safetyStock = toFiniteNonNegative(item.safetyStock, 0);
    const currentStock = toFiniteNonNegative(item.usableStock, 0);
    const incomingOrders = toFiniteNonNegative(item.incomingStock, 0);

    // Do not suggest orders if there is zero demand AND zero safety reserve requirement
    if (avgDaily <= 0 && safetyStock <= 0) continue;

    const leadTimeDemand = avgDaily * leadTimeDays;
    const coverDemand = avgDaily * targetCoverDays;

    const targetStockLevel = Math.max(
      Math.ceil(safetyStock + leadTimeDemand),
      Math.ceil(coverDemand + leadTimeDemand)
    );

    // Account for incoming orders AND approved/in-transit transfers (already included in item.incomingStock)
    const effectivePosition = currentStock + incomingOrders;

    // Reorder trigger: effective stock covers less than safety stock + lead time demand (or <= leadTime + 7 days)
    const reorderPoint = Math.max(
      safetyStock + leadTimeDemand * 0.8,
      avgDaily * (leadTimeDays + 7)
    );

    if (effectivePosition > reorderPoint) continue;

    const rawNeeded = targetStockLevel - effectivePosition;
    if (rawNeeded <= 0) continue;

    // Check if there's an unapproved transfer proposal already addressing an immediate emergency;
    // still suggest procurement if network replenishment is needed, but factor clarity into explanation.
    const pendingTransfer = proposals.find(
      (p) => p.medicine.id === item.medicine.id && p.toFacility.id === item.facility.id
    );

    const suggestedQuantity = Math.max(10, Math.ceil(rawNeeded / 10) * 10);
    const unitCost = toFiniteNonNegative(item.medicine.unitCost, 0);
    const estimatedCost = Math.round(suggestedQuantity * unitCost * 100) / 100;

    const urgency: 'critical' | 'recommended' =
      item.status === 'critical' || (item.daysRemaining !== null && item.daysRemaining <= leadTimeDays + 2)
        ? 'critical'
        : 'recommended';

    const reason = pendingTransfer
      ? `Even with a local transfer available, ${item.facility.shortName} needs long-term supplier replenishment for its ${targetCoverDays}-day cycle.`
      : `Current stock (${item.usableStock}) plus incoming orders (${item.incomingStock}) sits below the reorder threshold for a ${leadTimeDays}-day supplier lead time.`;

    suggestions.push({
      key: item.key,
      medicine: item.medicine,
      facility: item.facility,
      currentStock: item.usableStock,
      incomingOrders: item.incomingStock,
      safetyStock: item.safetyStock,
      avgDailyConsumption: item.avgDailyConsumption,
      leadTimeDays,
      targetCoverDays,
      targetStockLevel,
      suggestedQuantity,
      estimatedCost,
      urgency,
      reason,
      explanation: {
        identified: `${item.facility.name} has ${item.usableStock} ${item.medicine.unit} of ${item.medicine.name} on hand (${item.incomingStock} incoming) against a ${item.safetyStock}-${item.medicine.unit} safety minimum.`,
        whyItMatters: `At ${item.avgDailyConsumption} ${item.medicine.unit}/day, maintaining ${targetCoverDays} days of cover plus a ${leadTimeDays}-day supplier lead time requires ${targetStockLevel} ${item.medicine.unit}.`,
        whatUserCanDo: `Approve a replenishment order for ${suggestedQuantity} ${item.medicine.unit} from ${item.medicine.supplierName} (expected in ${leadTimeDays} days).`,
        ifNoAction: `Stock will drop below safety reserves within ${Math.max(1, Math.round(item.daysRemaining ?? 5))} days, leaving no buffer if demand spikes.`,
      },
    });
  }

  return suggestions.sort((a, b) => {
    if (a.urgency !== b.urgency) return a.urgency === 'critical' ? -1 : 1;
    return a.currentStock / Math.max(1, a.avgDailyConsumption) - b.currentStock / Math.max(1, b.avgDailyConsumption);
  });
}

export function analyzeExpiryFEFO(
  state: MedSupplyState,
  summaries: InventoryItemSummary[]
): ExpiryBatchAnalysis[] {
  const analyses: ExpiryBatchAnalysis[] = [];

  for (const item of summaries) {
    for (const batch of item.batches) {
      if (batch.quarantined || batch.quantity <= 0) continue;
      if (batch.daysUntilExpiry > state.settings.nearExpiryWarningDays) continue;

      const daysUntilExpiry = batch.daysUntilExpiry;
      const dailyUse = item.avgDailyConsumption;
      const daysToConsumeLocally =
        dailyUse > 0 ? Math.round((batch.quantity / dailyUse) * 10) / 10 : null;
      const canConsumeLocally =
        daysUntilExpiry > 0 &&
        daysToConsumeLocally !== null &&
        daysToConsumeLocally <= daysUntilExpiry - 2;

      if (daysUntilExpiry <= 0) {
        analyses.push({
          batch,
          medicine: item.medicine,
          facility: item.facility,
          daysUntilExpiry,
          facilityDailyConsumption: dailyUse,
          daysToConsumeLocally,
          canConsumeLocally: false,
          fefoPriority: 0,
          actionType: 'quarantine_expired',
          actionLabel: 'Quarantine expired batch',
          reason: `Batch ${batch.batchNumber} expired ${Math.abs(daysUntilExpiry)} day(s) ago and is excluded from usable stock.`,
          explanation: {
            identified: `${batch.quantity} ${item.medicine.unit} in Batch ${batch.batchNumber} at ${item.facility.shortName} passed its expiry date (${formatShortDate(batch.expiryDate)}).`,
            whyItMatters: `Expired stock must be physically separated so it is never dispensed or transferred to another clinic.`,
            whatUserCanDo: `Confirm quarantine to remove this batch from active shelf listings and log it for disposal or supplier return.`,
            ifNoAction: `It stays flagged as an unresolved compliance risk on the facility's inventory sheet.`,
          },
        });
        continue;
      }

      if (canConsumeLocally) {
        analyses.push({
          batch,
          medicine: item.medicine,
          facility: item.facility,
          daysUntilExpiry,
          facilityDailyConsumption: dailyUse,
          daysToConsumeLocally,
          canConsumeLocally: true,
          fefoPriority: batch.fefoRank ?? 1,
          actionType: 'use_locally',
          actionLabel: 'Dispense first (FEFO)',
          reason: `At ${dailyUse} ${item.medicine.unit}/day, ${item.facility.shortName} will finish all ${batch.quantity} ${item.medicine.unit} in ~${Math.ceil(daysToConsumeLocally!)} days—well before expiry.`,
          explanation: {
            identified: `Batch ${batch.batchNumber} (${batch.quantity} ${item.medicine.unit}) at ${item.facility.shortName} expires in ${daysUntilExpiry} days.`,
            whyItMatters: `Dispensing newer stock first would leave this batch unused, causing avoidable waste.`,
            whatUserCanDo: `Keep this batch at ${item.facility.shortName} and ensure pharmacy staff pick Batch ${batch.batchNumber} first (FEFO #1).`,
            ifNoAction: `Normal FEFO dispensing will clear it in ~${Math.ceil(daysToConsumeLocally!)} days with zero waste.`,
          },
        });
        continue;
      }

      // Cannot finish locally in time — check if another facility can realistically consume it before expiry
      const candidateReceivers = summaries
        .filter((other) => {
          if (other.facility.id === item.facility.id) return false;
          if (other.medicine.id !== item.medicine.id) return false;
          if (item.medicine.coldChainRequired && !other.facility.coldChainCapable) return false;
          if (other.avgDailyConsumption <= dailyUse) return false;

          const transitHours = item.facility.transitHoursTo[other.facility.id] ?? 6;
          const transitDays = Math.max(0.25, transitHours / 24);
          const remainingAtArrival = daysUntilExpiry - transitDays;
          if (remainingAtArrival < 5) return false;

          // Target must be able to absorb batch before expiry without over-stocking past expiry
          const daysForTargetToUse = batch.quantity / other.avgDailyConsumption;
          return daysForTargetToUse <= remainingAtArrival - 3;
        })
        .sort((a, b) => b.avgDailyConsumption - a.avgDailyConsumption);

      const bestReceiver = candidateReceivers[0];

      if (bestReceiver) {
        const transitHours = item.facility.transitHoursTo[bestReceiver.facility.id] ?? 6;
        const transitDays = Math.round((transitHours / 24) * 10) / 10;
        const daysAtReceiver = Math.ceil(batch.quantity / bestReceiver.avgDailyConsumption);

        analyses.push({
          batch,
          medicine: item.medicine,
          facility: item.facility,
          daysUntilExpiry,
          facilityDailyConsumption: dailyUse,
          daysToConsumeLocally,
          canConsumeLocally: false,
          fefoPriority: batch.fefoRank ?? 1,
          actionType: 'transfer_recommended',
          actionLabel: `Move to ${bestReceiver.facility.shortName}`,
          reason: `${item.facility.shortName} uses only ${dailyUse}/day (~${daysToConsumeLocally ?? '?'} days needed), whereas ${bestReceiver.facility.shortName} uses ${bestReceiver.avgDailyConsumption}/day and can finish it in ~${daysAtReceiver} days.`,
          transferTargetFacility: bestReceiver.facility,
          transferTransitDays: transitDays,
          transferableQty: batch.quantity,
          explanation: {
            identified: `Batch ${batch.batchNumber} (${batch.quantity} ${item.medicine.unit} of ${item.medicine.name}) at ${item.facility.shortName} expires in ${daysUntilExpiry} days.`,
            whyItMatters: `At ${dailyUse} ${item.medicine.unit}/day, ${item.facility.shortName} can only use ~${Math.floor(dailyUse * daysUntilExpiry)} ${item.medicine.unit} before expiry, putting the rest at risk.`,
            whatUserCanDo: `Transfer this batch (${transitHours}h transit) to ${bestReceiver.facility.shortName}, where higher demand (${bestReceiver.avgDailyConsumption}/day) will consume it in ~${daysAtReceiver} days.`,
            ifNoAction: `Roughly ${Math.max(1, Math.round(batch.quantity - dailyUse * daysUntilExpiry))} ${item.medicine.unit} may expire unused.`,
          },
        });
      } else {
        analyses.push({
          batch,
          medicine: item.medicine,
          facility: item.facility,
          daysUntilExpiry,
          facilityDailyConsumption: dailyUse,
          daysToConsumeLocally,
          canConsumeLocally: false,
          fefoPriority: batch.fefoRank ?? 1,
          actionType: 'clinical_review',
          actionLabel: 'Clinical review / supplier credit',
          reason: `Only ${daysUntilExpiry} days left; neither local usage (${dailyUse}/day) nor inter-facility transfer allows full consumption before expiry.`,
          explanation: {
            identified: `Batch ${batch.batchNumber} (${batch.quantity} ${item.medicine.unit} of ${item.medicine.name}) at ${item.facility.shortName} expires in ${daysUntilExpiry} days.`,
            whyItMatters: `No facility in the network can safely receive and finish all ${batch.quantity} ${item.medicine.unit} before ${formatShortDate(batch.expiryDate)}, so we will not suggest an unrealistic transfer.`,
            whatUserCanDo: `Prioritise immediate local FEFO dispensing and check ${item.medicine.supplierName}'s short-dated return or credit policy.`,
            ifNoAction: `Remaining units on ${formatShortDate(batch.expiryDate)} will need quarantine and disposal.`,
          },
        });
      }
    }
  }

  return analyses.sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);
}

export function buildAttentionAlerts(
  summaries: InventoryItemSummary[],
  proposals: TransferProposal[],
  procurements: ProcurementSuggestion[],
  expiries: ExpiryBatchAnalysis[]
): AttentionAlert[] {
  const alerts: AttentionAlert[] = [];

  // 1. Critical & low stockouts (prioritise ones with clear transfer matches first)
  const criticalItems = summaries
    .filter((s) => s.status === 'critical' || s.status === 'low')
    .sort((a, b) => (a.daysRemaining ?? 99) - (b.daysRemaining ?? 99));

  for (const item of criticalItems.slice(0, 4)) {
    const proposal = proposals.find(
      (p) => p.medicine.id === item.medicine.id && p.toFacility.id === item.facility.id
    );
    const daysText =
      item.daysRemaining !== null
        ? `may run out in ${Math.max(1, Math.round(item.daysRemaining))} days`
        : `is below its safety minimum`;

    if (proposal) {
      alerts.push({
        id: `alert-stock-${item.key}`,
        severity: item.status === 'critical' ? 'critical' : 'warning',
        title: `${item.medicine.name} ${daysText}.`,
        detail: `${item.facility.shortName} has only ${item.usableStock} ${item.medicine.unit} remaining. ${proposal.fromFacility.shortName} has sufficient surplus.`,
        medicineId: item.medicine.id,
        facilityId: item.facility.id,
        actionLabel: 'Review transfer',
        targetTab: 'transfers',
        proposalKey: proposal.proposalKey,
      });
    } else {
      const poSuggestion = procurements.find(
        (po) => po.medicine.id === item.medicine.id && po.facility.id === item.facility.id
      );
      alerts.push({
        id: `alert-stock-${item.key}`,
        severity: item.status === 'critical' ? 'critical' : 'warning',
        title: `${item.medicine.name} ${daysText}.`,
        detail:
          item.incomingStock > 0
            ? `${item.facility.shortName} has ${item.usableStock} ${item.medicine.unit} left (${item.incomingStock} incoming).`
            : `${item.facility.shortName} has ${item.usableStock} ${item.medicine.unit} remaining (minimum is ${item.safetyStock}).`,
        medicineId: item.medicine.id,
        facilityId: item.facility.id,
        actionLabel: poSuggestion ? 'Review order' : 'Check stock',
        targetTab: poSuggestion ? 'procurement' : 'inventory',
      });
    }
  }

  // 2. Urgent expiry risks that need action
  const urgentExpiry = expiries.find(
    (e) => e.actionType === 'transfer_recommended' || e.actionType === 'quarantine_expired'
  );
  if (urgentExpiry) {
    alerts.push({
      id: `alert-expiry-${urgentExpiry.batch.id}`,
      severity: urgentExpiry.daysUntilExpiry <= 0 ? 'critical' : 'warning',
      title:
        urgentExpiry.daysUntilExpiry <= 0
          ? `${urgentExpiry.medicine.name} batch expired at ${urgentExpiry.facility.shortName}.`
          : `${urgentExpiry.medicine.name} expires in ${urgentExpiry.daysUntilExpiry} days at ${urgentExpiry.facility.shortName}.`,
      detail: urgentExpiry.reason,
      medicineId: urgentExpiry.medicine.id,
      facilityId: urgentExpiry.facility.id,
      actionLabel: 'Open expiry watch',
      targetTab: 'expiry',
    });
  }

  return alerts.slice(0, 5);
}

export function getSuggestedActionsForOverview(
  proposals: TransferProposal[],
  procurements: ProcurementSuggestion[],
  expiries: ExpiryBatchAnalysis[]
): Array<{
  id: string;
  kind: 'transfer' | 'procurement' | 'expiry_transfer';
  headline: string;
  reason: string;
  urgency: 'critical' | 'high' | 'moderate';
  tab: 'transfers' | 'procurement' | 'expiry';
  proposal?: TransferProposal;
  procurement?: ProcurementSuggestion;
  expiry?: ExpiryBatchAnalysis;
}> {
  const actions: Array<{
    id: string;
    kind: 'transfer' | 'procurement' | 'expiry_transfer';
    headline: string;
    reason: string;
    urgency: 'critical' | 'high' | 'moderate';
    tab: 'transfers' | 'procurement' | 'expiry';
    proposal?: TransferProposal;
    procurement?: ProcurementSuggestion;
    expiry?: ExpiryBatchAnalysis;
  }> = [];

  for (const p of proposals.slice(0, 2)) {
    actions.push({
      id: `act-trf-${p.proposalKey}`,
      kind: 'transfer',
      headline: p.headline,
      reason: `There's enough stock at ${p.fromFacility.shortName} to help without lowering their reserve, adding ~${p.daysAddedForReceiver} days of supply at ${p.toFacility.shortName}.`,
      urgency: p.urgency,
      tab: 'transfers',
      proposal: p,
    });
  }

  const expiryMove = expiries.find((e) => e.actionType === 'transfer_recommended');
  if (expiryMove && expiryMove.transferTargetFacility) {
    actions.push({
      id: `act-exp-${expiryMove.batch.id}`,
      kind: 'expiry_transfer',
      headline: `Move ${expiryMove.batch.quantity} ${expiryMove.medicine.unit} of ${expiryMove.medicine.name} from ${expiryMove.facility.shortName} to ${expiryMove.transferTargetFacility.shortName}.`,
      reason: `Batch ${expiryMove.batch.batchNumber} expires in ${expiryMove.daysUntilExpiry} days and ${expiryMove.transferTargetFacility.shortName} uses it fast enough to avoid waste.`,
      urgency: 'moderate',
      tab: 'expiry',
      expiry: expiryMove,
    });
  }

  const topPo = procurements.find(
    (po) => !proposals.some((p) => p.medicine.id === po.medicine.id && p.toFacility.id === po.facility.id)
  ) ?? procurements[0];

  if (topPo) {
    actions.push({
      id: `act-po-${topPo.key}`,
      kind: 'procurement',
      headline: `Order ${topPo.suggestedQuantity} ${topPo.medicine.unit} of ${topPo.medicine.name} for ${topPo.facility.shortName}.`,
      reason: `Replenishes ${topPo.facility.shortName} to a ${topPo.targetCoverDays}-day buffer ahead of its ${topPo.leadTimeDays}-day supplier lead time.`,
      urgency: topPo.urgency === 'critical' ? 'critical' : 'high',
      tab: 'procurement',
      procurement: topPo,
    });
  }

  return actions.slice(0, 4);
}
