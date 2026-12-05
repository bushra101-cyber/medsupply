export type FacilityType =
  | 'Regional Hospital'
  | 'Community Clinic'
  | 'District Hospital'
  | 'Rural Health Post'
  | 'Specialty Hospital';

export interface Facility {
  id: string;
  name: string;
  shortName: string;
  type: FacilityType;
  location: string;
  coldChainCapable: boolean;
  /** Transit time in hours from this facility to another facility ID */
  transitHoursTo: Record<string, number>;
}

export type MedicineCategory =
  | 'Diabetes & Endocrine'
  | 'Antibiotics'
  | 'Emergency Care'
  | 'Respiratory'
  | 'Cardiovascular'
  | 'Maternal & Pediatric'
  | 'Pain & Supportive'
  | 'Gastrointestinal';

export interface Medicine {
  id: string;
  name: string;
  genericName: string;
  category: MedicineCategory;
  unit: string;
  coldChainRequired: boolean;
  supplierName: string;
  supplierLeadDays: number;
  unitCost: number;
}

export interface MedicineBatch {
  id: string;
  batchNumber: string;
  facilityId: string;
  medicineId: string;
  quantity: number;
  /** ISO YYYY-MM-DD */
  expiryDate: string;
  /** ISO YYYY-MM-DD */
  receivedDate: string;
  quarantined?: boolean;
}

export interface ConsumptionDay {
  date: string;
  units: number;
}

export interface InventoryRule {
  facilityId: string;
  medicineId: string;
  safetyStock: number;
}

export type TransferStatus = 'approved' | 'in_transit' | 'completed' | 'declined';

export interface TransferRecord {
  id: string;
  medicineId: string;
  fromFacilityId: string;
  toFacilityId: string;
  quantity: number;
  batchId: string;
  batchNumber: string;
  batchExpiryDate: string;
  transitHours: number;
  status: TransferStatus;
  createdAt: string;
  updatedAt: string;
  notes?: string;
  proposalKey?: string;
}

export type ProcurementStatus = 'ordered' | 'received' | 'cancelled';

export interface ProcurementOrder {
  id: string;
  medicineId: string;
  facilityId: string;
  quantity: number;
  supplierName: string;
  leadTimeDays: number;
  unitCost: number;
  status: ProcurementStatus;
  createdAt: string;
  expectedArrivalDate: string;
  notes?: string;
}

export interface UserProfile {
  name: string;
  role: string;
  email: string;
  primaryFacilityId: string;
}

export interface AppSettings {
  targetCoverDays: number;
  nearExpiryWarningDays: number;
  shortageAlertDays: number;
}

export interface MedSupplyState {
  seedAnchorDate: string;
  facilities: Facility[];
  medicines: Medicine[];
  batches: MedicineBatch[];
  /** Keyed by `${facilityId}::${medicineId}` */
  consumptionHistory: Record<string, ConsumptionDay[]>;
  /** Keyed by `${facilityId}::${medicineId}` */
  rules: Record<string, InventoryRule>;
  transfers: TransferRecord[];
  declinedProposalKeys: string[];
  procurementOrders: ProcurementOrder[];
  profile: UserProfile;
  settings: AppSettings;
}

export type StockHealthStatus = 'critical' | 'low' | 'watch' | 'healthy';

export interface QuietExplanation {
  identified: string;
  whyItMatters: string;
  whatUserCanDo: string;
  ifNoAction: string;
}

export interface InventoryItemSummary {
  key: string;
  facility: Facility;
  medicine: Medicine;
  usableStock: number;
  expiredStock: number;
  quarantinedStock: number;
  nearExpiryStock: number;
  incomingStock: number;
  safetyStock: number;
  avgDailyConsumption: number;
  recent7DayAvg: number;
  baseline14DayAvg: number;
  consumptionTrend: 'rising' | 'steady' | 'easing';
  daysRemaining: number | null;
  projectedStockoutDate: string | null;
  earliestUsableExpiryDate: string | null;
  earliestUsableExpiryDays: number | null;
  status: StockHealthStatus;
  batches: Array<
    MedicineBatch & {
      daysUntilExpiry: number;
      isExpired: boolean;
      isNearExpiry: boolean;
      fefoRank: number | null;
    }
  >;
  history: ConsumptionDay[];
}

export type ForecastRiskLevel = 'Critical' | 'High' | 'Moderate' | 'Low';

export interface ForecastItem {
  key: string;
  facility: Facility;
  medicine: Medicine;
  currentStock: number;
  incomingStock: number;
  safetyStock: number;
  avgDailyConsumption: number;
  consumptionTrend: 'rising' | 'steady' | 'easing';
  estimatedDaysRemaining: number | null;
  projectedStockoutDate: string | null;
  riskLevel: ForecastRiskLevel;
  reason: string;
  recommendedNextStep: string;
  actionType: 'transfer' | 'procure' | 'monitor';
  projectionSeries: Array<{
    dayLabel: string;
    projectedStock: number;
    safetyStock: number;
    historicalUsage?: number;
  }>;
}

export interface TransferProposal {
  proposalKey: string;
  medicine: Medicine;
  fromFacility: Facility;
  toFacility: Facility;
  selectedBatch: MedicineBatch;
  remainingShelfLifeDays: number;
  transitHours: number;
  transitDays: number;
  sourceUsableStock: number;
  sourceSafetyStock: number;
  targetUsableStock: number;
  targetSafetyStock: number;
  targetDailyConsumption: number;
  targetDaysRemaining: number | null;
  maxSafeQuantity: number;
  recommendedQuantity: number;
  daysAddedForReceiver: number;
  receiverConsumesBeforeExpiry: boolean;
  urgency: 'critical' | 'high' | 'moderate';
  headline: string;
  subtext: string;
  explanation: QuietExplanation;
}

export interface ProcurementSuggestion {
  key: string;
  medicine: Medicine;
  facility: Facility;
  currentStock: number;
  incomingOrders: number;
  safetyStock: number;
  avgDailyConsumption: number;
  leadTimeDays: number;
  targetCoverDays: number;
  targetStockLevel: number;
  suggestedQuantity: number;
  estimatedCost: number;
  urgency: 'critical' | 'recommended';
  reason: string;
  explanation: QuietExplanation;
}

export type ExpiryActionType =
  | 'use_locally'
  | 'transfer_recommended'
  | 'clinical_review'
  | 'quarantine_expired';

export interface ExpiryBatchAnalysis {
  batch: MedicineBatch;
  medicine: Medicine;
  facility: Facility;
  daysUntilExpiry: number;
  facilityDailyConsumption: number;
  daysToConsumeLocally: number | null;
  canConsumeLocally: boolean;
  fefoPriority: number;
  actionType: ExpiryActionType;
  actionLabel: string;
  reason: string;
  transferTargetFacility?: Facility;
  transferTransitDays?: number;
  transferableQty?: number;
  explanation: QuietExplanation;
}

export interface AttentionAlert {
  id: string;
  severity: 'critical' | 'warning';
  title: string;
  detail: string;
  medicineId: string;
  facilityId: string;
  actionLabel: string;
  targetTab: 'transfers' | 'procurement' | 'inventory' | 'expiry';
  proposalKey?: string;
}
