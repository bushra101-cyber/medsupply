import {
  ConsumptionDay,
  Facility,
  InventoryRule,
  Medicine,
  MedicineBatch,
  MedSupplyState,
  ProcurementOrder,
  TransferRecord,
} from '../types/supply';
import { addDaysISO, getTodayISO, pairKey } from '../utils/dateUtils';

export const FACILITIES: Facility[] = [
  {
    id: 'fac-stjude',
    name: 'St. Jude Regional Hospital',
    shortName: 'St. Jude Regional',
    type: 'Regional Hospital',
    location: 'Central District',
    coldChainCapable: true,
    transitHoursTo: {
      'fac-mercy': 3,
      'fac-northside': 4,
      'fac-oakwood': 7,
      'fac-harborview': 3,
    },
  },
  {
    id: 'fac-mercy',
    name: 'Mercy Community Clinic',
    shortName: 'Mercy Clinic',
    type: 'Community Clinic',
    location: 'Eastside Neighborhood',
    coldChainCapable: true,
    transitHoursTo: {
      'fac-stjude': 3,
      'fac-northside': 5,
      'fac-oakwood': 8,
      'fac-harborview': 4,
    },
  },
  {
    id: 'fac-northside',
    name: 'Northside Medical Center',
    shortName: 'Northside Medical',
    type: 'District Hospital',
    location: 'North Corridor',
    coldChainCapable: true,
    transitHoursTo: {
      'fac-stjude': 4,
      'fac-mercy': 5,
      'fac-oakwood': 6,
      'fac-harborview': 5,
    },
  },
  {
    id: 'fac-oakwood',
    name: 'Oakwood Rural Health Post',
    shortName: 'Oakwood Rural',
    type: 'Rural Health Post',
    location: 'Oakwood Valley',
    coldChainCapable: true,
    transitHoursTo: {
      'fac-stjude': 7,
      'fac-mercy': 8,
      'fac-northside': 6,
      'fac-harborview': 9,
    },
  },
  {
    id: 'fac-harborview',
    name: 'Harborview Maternity & Pediatrics',
    shortName: 'Harborview',
    type: 'Specialty Hospital',
    location: 'Harborfront',
    coldChainCapable: true,
    transitHoursTo: {
      'fac-stjude': 3,
      'fac-mercy': 4,
      'fac-northside': 5,
      'fac-oakwood': 9,
    },
  },
];

export const MEDICINES: Medicine[] = [
  {
    id: 'med-insulin',
    name: 'Insulin Glargine 100 U/mL',
    genericName: 'Insulin glargine (3 mL pen)',
    category: 'Diabetes & Endocrine',
    unit: 'pens',
    coldChainRequired: true,
    supplierName: 'NovoCare Pharma Supply',
    supplierLeadDays: 5,
    unitCost: 24.5,
  },
  {
    id: 'med-amox',
    name: 'Amoxicillin 500mg',
    genericName: 'Amoxicillin trihydrate',
    category: 'Antibiotics',
    unit: 'capsules',
    coldChainRequired: false,
    supplierName: 'MedCore Generics',
    supplierLeadDays: 4,
    unitCost: 0.45,
  },
  {
    id: 'med-ceftriaxone',
    name: 'Ceftriaxone 1g IV',
    genericName: 'Ceftriaxone sodium',
    category: 'Antibiotics',
    unit: 'vials',
    coldChainRequired: false,
    supplierName: 'BioBridge Hospital Supply',
    supplierLeadDays: 6,
    unitCost: 3.8,
  },
  {
    id: 'med-epinephrine',
    name: 'Epinephrine 1mg/mL',
    genericName: 'Adrenaline injection',
    category: 'Emergency Care',
    unit: 'ampoules',
    coldChainRequired: false,
    supplierName: 'VitalLine Medical',
    supplierLeadDays: 5,
    unitCost: 4.2,
  },
  {
    id: 'med-salbutamol',
    name: 'Salbutamol Inhaler 100mcg',
    genericName: 'Albuterol HFA MDI',
    category: 'Respiratory',
    unit: 'inhalers',
    coldChainRequired: false,
    supplierName: 'RespiraHealth Distributors',
    supplierLeadDays: 6,
    unitCost: 7.5,
  },
  {
    id: 'med-metformin',
    name: 'Metformin 500mg',
    genericName: 'Metformin hydrochloride',
    category: 'Diabetes & Endocrine',
    unit: 'tablets',
    coldChainRequired: false,
    supplierName: 'MedCore Generics',
    supplierLeadDays: 4,
    unitCost: 0.18,
  },
  {
    id: 'med-amlodipine',
    name: 'Amlodipine 5mg',
    genericName: 'Amlodipine besylate',
    category: 'Cardiovascular',
    unit: 'tablets',
    coldChainRequired: false,
    supplierName: 'CardioPlus Supply',
    supplierLeadDays: 5,
    unitCost: 0.22,
  },
  {
    id: 'med-oxytocin',
    name: 'Oxytocin 10 IU/mL',
    genericName: 'Oxytocin injection',
    category: 'Maternal & Pediatric',
    unit: 'ampoules',
    coldChainRequired: true,
    supplierName: 'VitalLine Medical',
    supplierLeadDays: 5,
    unitCost: 2.9,
  },
  {
    id: 'med-paracetamol-iv',
    name: 'Paracetamol IV 1g/100mL',
    genericName: 'Acetaminophen infusion',
    category: 'Pain & Supportive',
    unit: 'bottles',
    coldChainRequired: false,
    supplierName: 'BioBridge Hospital Supply',
    supplierLeadDays: 4,
    unitCost: 2.4,
  },
  {
    id: 'med-azithromycin',
    name: 'Azithromycin 250mg',
    genericName: 'Azithromycin dihydrate',
    category: 'Antibiotics',
    unit: 'tablets',
    coldChainRequired: false,
    supplierName: 'MedCore Generics',
    supplierLeadDays: 5,
    unitCost: 0.85,
  },
  {
    id: 'med-heparin',
    name: 'Heparin Sodium 5000 IU',
    genericName: 'Heparin sodium injection',
    category: 'Cardiovascular',
    unit: 'vials',
    coldChainRequired: false,
    supplierName: 'CardioPlus Supply',
    supplierLeadDays: 6,
    unitCost: 5.4,
  },
  {
    id: 'med-ors',
    name: 'Oral Rehydration Salts (ORS)',
    genericName: 'WHO Low-osmolarity ORS',
    category: 'Maternal & Pediatric',
    unit: 'sachets',
    coldChainRequired: false,
    supplierName: 'CommunityCare Logistics',
    supplierLeadDays: 3,
    unitCost: 0.35,
  },
  {
    id: 'med-omeprazole',
    name: 'Omeprazole 20mg',
    genericName: 'Omeprazole delayed-release',
    category: 'Gastrointestinal',
    unit: 'capsules',
    coldChainRequired: false,
    supplierName: 'MedCore Generics',
    supplierLeadDays: 4,
    unitCost: 0.28,
  },
  {
    id: 'med-ondansetron',
    name: 'Ondansetron 4mg IV',
    genericName: 'Ondansetron hydrochloride',
    category: 'Pain & Supportive',
    unit: 'ampoules',
    coldChainRequired: false,
    supplierName: 'VitalLine Medical',
    supplierLeadDays: 5,
    unitCost: 3.1,
  },
];

interface PairBlueprint {
  facilityId: string;
  medicineId: string;
  dailyBase: number;
  trendFactor: number; // >1 means recent days increased, <1 easing, 1 steady
  safetyStock: number;
  batches: Array<{
    batchNumber: string;
    quantity: number;
    expiryOffsetDays: number;
    receivedOffsetDays: number;
  }>;
}

const BLUEPRINTS: PairBlueprint[] = [
  // 1. Insulin Glargine — Mercy critically low (4 days left), St. Jude surplus
  {
    facilityId: 'fac-stjude',
    medicineId: 'med-insulin',
    dailyBase: 8,
    trendFactor: 1.0,
    safetyStock: 80,
    batches: [
      { batchNumber: 'INS-2608A', quantity: 110, expiryOffsetDays: 95, receivedOffsetDays: -45 },
      { batchNumber: 'INS-2611B', quantity: 140, expiryOffsetDays: 180, receivedOffsetDays: -12 },
    ],
  },
  {
    facilityId: 'fac-mercy',
    medicineId: 'med-insulin',
    dailyBase: 5,
    trendFactor: 1.15,
    safetyStock: 45,
    batches: [
      { batchNumber: 'INS-2607C', quantity: 21, expiryOffsetDays: 72, receivedOffsetDays: -50 },
    ],
  },
  {
    facilityId: 'fac-northside',
    medicineId: 'med-insulin',
    dailyBase: 6,
    trendFactor: 1.0,
    safetyStock: 60,
    batches: [
      { batchNumber: 'INS-2609D', quantity: 96, expiryOffsetDays: 120, receivedOffsetDays: -30 },
    ],
  },
  {
    facilityId: 'fac-oakwood',
    medicineId: 'med-insulin',
    dailyBase: 2.5,
    trendFactor: 1.0,
    safetyStock: 25,
    batches: [
      { batchNumber: 'INS-2610E', quantity: 48, expiryOffsetDays: 140, receivedOffsetDays: -20 },
    ],
  },
  {
    facilityId: 'fac-harborview',
    medicineId: 'med-insulin',
    dailyBase: 4,
    trendFactor: 1.05,
    safetyStock: 40,
    batches: [
      { batchNumber: 'INS-2610F', quantity: 82, expiryOffsetDays: 155, receivedOffsetDays: -18 },
    ],
  },

  // 2. Amoxicillin 500mg — High usage across network; St. Jude & Northside approaching reorder
  {
    facilityId: 'fac-stjude',
    medicineId: 'med-amox',
    dailyBase: 48,
    trendFactor: 1.18,
    safetyStock: 350,
    batches: [
      { batchNumber: 'AMX-441A', quantity: 190, expiryOffsetDays: 110, receivedOffsetDays: -40 },
      { batchNumber: 'AMX-448B', quantity: 210, expiryOffsetDays: 210, receivedOffsetDays: -14 },
    ],
  },
  {
    facilityId: 'fac-mercy',
    medicineId: 'med-amox',
    dailyBase: 30,
    trendFactor: 1.0,
    safetyStock: 220,
    batches: [
      { batchNumber: 'AMX-442C', quantity: 420, expiryOffsetDays: 165, receivedOffsetDays: -25 },
    ],
  },
  {
    facilityId: 'fac-northside',
    medicineId: 'med-amox',
    dailyBase: 36,
    trendFactor: 1.1,
    safetyStock: 260,
    batches: [
      { batchNumber: 'AMX-440D', quantity: 230, expiryOffsetDays: 130, receivedOffsetDays: -35 },
    ],
  },
  {
    facilityId: 'fac-oakwood',
    medicineId: 'med-amox',
    dailyBase: 16,
    trendFactor: 1.0,
    safetyStock: 140,
    batches: [
      { batchNumber: 'AMX-445E', quantity: 290, expiryOffsetDays: 190, receivedOffsetDays: -20 },
    ],
  },
  {
    facilityId: 'fac-harborview',
    medicineId: 'med-amox',
    dailyBase: 28,
    trendFactor: 1.05,
    safetyStock: 200,
    batches: [
      { batchNumber: 'AMX-446F', quantity: 460, expiryOffsetDays: 220, receivedOffsetDays: -15 },
    ],
  },

  // 3. Ceftriaxone 1g IV — Oakwood critically low (3-4 days), Northside has strong surplus
  {
    facilityId: 'fac-stjude',
    medicineId: 'med-ceftriaxone',
    dailyBase: 11,
    trendFactor: 1.0,
    safetyStock: 90,
    batches: [
      { batchNumber: 'CEF-901A', quantity: 145, expiryOffsetDays: 140, receivedOffsetDays: -30 },
    ],
  },
  {
    facilityId: 'fac-mercy',
    medicineId: 'med-ceftriaxone',
    dailyBase: 5,
    trendFactor: 1.0,
    safetyStock: 45,
    batches: [
      { batchNumber: 'CEF-902B', quantity: 92, expiryOffsetDays: 170, receivedOffsetDays: -22 },
    ],
  },
  {
    facilityId: 'fac-northside',
    medicineId: 'med-ceftriaxone',
    dailyBase: 7,
    trendFactor: 0.95,
    safetyStock: 60,
    batches: [
      { batchNumber: 'CEF-903C', quantity: 80, expiryOffsetDays: 115, receivedOffsetDays: -38 },
      { batchNumber: 'CEF-909D', quantity: 115, expiryOffsetDays: 200, receivedOffsetDays: -10 },
    ],
  },
  {
    facilityId: 'fac-oakwood',
    medicineId: 'med-ceftriaxone',
    dailyBase: 4,
    trendFactor: 1.15,
    safetyStock: 40,
    batches: [
      { batchNumber: 'CEF-898E', quantity: 15, expiryOffsetDays: 88, receivedOffsetDays: -44 },
    ],
  },
  {
    facilityId: 'fac-harborview',
    medicineId: 'med-ceftriaxone',
    dailyBase: 8,
    trendFactor: 1.0,
    safetyStock: 65,
    batches: [
      { batchNumber: 'CEF-904F', quantity: 128, expiryOffsetDays: 160, receivedOffsetDays: -26 },
    ],
  },

  // 4. Epinephrine 1mg/mL — Mercy low (5 days), Northside has surplus
  {
    facilityId: 'fac-stjude',
    medicineId: 'med-epinephrine',
    dailyBase: 4,
    trendFactor: 1.0,
    safetyStock: 40,
    batches: [
      { batchNumber: 'EPI-301A', quantity: 84, expiryOffsetDays: 185, receivedOffsetDays: -20 },
    ],
  },
  {
    facilityId: 'fac-mercy',
    medicineId: 'med-epinephrine',
    dailyBase: 2.2,
    trendFactor: 1.1,
    safetyStock: 25,
    batches: [
      { batchNumber: 'EPI-299B', quantity: 11, expiryOffsetDays: 102, receivedOffsetDays: -42 },
    ],
  },
  {
    facilityId: 'fac-northside',
    medicineId: 'med-epinephrine',
    dailyBase: 3,
    trendFactor: 1.0,
    safetyStock: 30,
    batches: [
      { batchNumber: 'EPI-305C', quantity: 94, expiryOffsetDays: 195, receivedOffsetDays: -15 },
    ],
  },
  {
    facilityId: 'fac-oakwood',
    medicineId: 'med-epinephrine',
    dailyBase: 1.5,
    trendFactor: 1.0,
    safetyStock: 20,
    batches: [
      { batchNumber: 'EPI-302D', quantity: 36, expiryOffsetDays: 150, receivedOffsetDays: -28 },
    ],
  },
  {
    facilityId: 'fac-harborview',
    medicineId: 'med-epinephrine',
    dailyBase: 2.5,
    trendFactor: 1.0,
    safetyStock: 30,
    batches: [
      { batchNumber: 'EPI-303E', quantity: 58, expiryOffsetDays: 175, receivedOffsetDays: -21 },
    ],
  },

  // 5. Salbutamol Inhaler 100mcg — Harborview rising demand (6-7 days), St. Jude & others moderate
  {
    facilityId: 'fac-stjude',
    medicineId: 'med-salbutamol',
    dailyBase: 6,
    trendFactor: 1.1,
    safetyStock: 55,
    batches: [
      { batchNumber: 'SAL-511A', quantity: 78, expiryOffsetDays: 210, receivedOffsetDays: -19 },
    ],
  },
  {
    facilityId: 'fac-mercy',
    medicineId: 'med-salbutamol',
    dailyBase: 5,
    trendFactor: 1.05,
    safetyStock: 45,
    batches: [
      { batchNumber: 'SAL-512B', quantity: 88, expiryOffsetDays: 190, receivedOffsetDays: -24 },
    ],
  },
  {
    facilityId: 'fac-northside',
    medicineId: 'med-salbutamol',
    dailyBase: 5.5,
    trendFactor: 1.0,
    safetyStock: 50,
    batches: [
      { batchNumber: 'SAL-514C', quantity: 102, expiryOffsetDays: 230, receivedOffsetDays: -12 },
    ],
  },
  {
    facilityId: 'fac-oakwood',
    medicineId: 'med-salbutamol',
    dailyBase: 3,
    trendFactor: 1.0,
    safetyStock: 30,
    batches: [
      { batchNumber: 'SAL-510D', quantity: 54, expiryOffsetDays: 175, receivedOffsetDays: -30 },
    ],
  },
  {
    facilityId: 'fac-harborview',
    medicineId: 'med-salbutamol',
    dailyBase: 6.5,
    trendFactor: 1.25,
    safetyStock: 60,
    batches: [
      { batchNumber: 'SAL-509E', quantity: 42, expiryOffsetDays: 140, receivedOffsetDays: -36 },
    ],
  },

  // 6. Metformin 500mg — Steady chronic care supply across network
  {
    facilityId: 'fac-stjude',
    medicineId: 'med-metformin',
    dailyBase: 60,
    trendFactor: 1.0,
    safetyStock: 500,
    batches: [
      { batchNumber: 'MET-701A', quantity: 1420, expiryOffsetDays: 240, receivedOffsetDays: -22 },
    ],
  },
  {
    facilityId: 'fac-mercy',
    medicineId: 'med-metformin',
    dailyBase: 45,
    trendFactor: 1.05,
    safetyStock: 360,
    batches: [
      { batchNumber: 'MET-702B', quantity: 980, expiryOffsetDays: 210, receivedOffsetDays: -28 },
    ],
  },
  {
    facilityId: 'fac-northside',
    medicineId: 'med-metformin',
    dailyBase: 40,
    trendFactor: 1.0,
    safetyStock: 350,
    batches: [
      { batchNumber: 'MET-703C', quantity: 890, expiryOffsetDays: 260, receivedOffsetDays: -16 },
    ],
  },
  {
    facilityId: 'fac-oakwood',
    medicineId: 'med-metformin',
    dailyBase: 22,
    trendFactor: 1.0,
    safetyStock: 180,
    batches: [
      { batchNumber: 'MET-704D', quantity: 470, expiryOffsetDays: 195, receivedOffsetDays: -31 },
    ],
  },
  {
    facilityId: 'fac-harborview',
    medicineId: 'med-metformin',
    dailyBase: 14,
    trendFactor: 1.0,
    safetyStock: 120,
    batches: [
      { batchNumber: 'MET-705E', quantity: 320, expiryOffsetDays: 225, receivedOffsetDays: -25 },
    ],
  },

  // 7. Amlodipine 5mg — Healthy except Oakwood watching
  {
    facilityId: 'fac-stjude',
    medicineId: 'med-amlodipine',
    dailyBase: 42,
    trendFactor: 1.0,
    safetyStock: 350,
    batches: [
      { batchNumber: 'AML-120A', quantity: 1050, expiryOffsetDays: 250, receivedOffsetDays: -18 },
    ],
  },
  {
    facilityId: 'fac-mercy',
    medicineId: 'med-amlodipine',
    dailyBase: 32,
    trendFactor: 1.0,
    safetyStock: 260,
    batches: [
      { batchNumber: 'AML-121B', quantity: 690, expiryOffsetDays: 215, receivedOffsetDays: -24 },
    ],
  },
  {
    facilityId: 'fac-northside',
    medicineId: 'med-amlodipine',
    dailyBase: 30,
    trendFactor: 1.0,
    safetyStock: 250,
    batches: [
      { batchNumber: 'AML-122C', quantity: 720, expiryOffsetDays: 235, receivedOffsetDays: -20 },
    ],
  },
  {
    facilityId: 'fac-oakwood',
    medicineId: 'med-amlodipine',
    dailyBase: 18,
    trendFactor: 1.08,
    safetyStock: 160,
    batches: [
      { batchNumber: 'AML-119D', quantity: 195, expiryOffsetDays: 145, receivedOffsetDays: -35 },
    ],
  },
  {
    facilityId: 'fac-harborview',
    medicineId: 'med-amlodipine',
    dailyBase: 12,
    trendFactor: 1.0,
    safetyStock: 100,
    batches: [
      { batchNumber: 'AML-123E', quantity: 280, expiryOffsetDays: 205, receivedOffsetDays: -22 },
    ],
  },

  // 8. Oxytocin 10 IU/mL — Harborview critically low (4 days), St. Jude surplus
  {
    facilityId: 'fac-stjude',
    medicineId: 'med-oxytocin',
    dailyBase: 5,
    trendFactor: 1.0,
    safetyStock: 50,
    batches: [
      { batchNumber: 'OXY-811A', quantity: 185, expiryOffsetDays: 135, receivedOffsetDays: -25 },
    ],
  },
  {
    facilityId: 'fac-mercy',
    medicineId: 'med-oxytocin',
    dailyBase: 1.5,
    trendFactor: 1.0,
    safetyStock: 15,
    batches: [
      { batchNumber: 'OXY-812B', quantity: 40, expiryOffsetDays: 150, receivedOffsetDays: -20 },
    ],
  },
  {
    facilityId: 'fac-northside',
    medicineId: 'med-oxytocin',
    dailyBase: 4,
    trendFactor: 1.0,
    safetyStock: 40,
    batches: [
      { batchNumber: 'OXY-813C', quantity: 96, expiryOffsetDays: 160, receivedOffsetDays: -18 },
    ],
  },
  {
    facilityId: 'fac-oakwood',
    medicineId: 'med-oxytocin',
    dailyBase: 1.8,
    trendFactor: 1.0,
    safetyStock: 18,
    batches: [
      { batchNumber: 'OXY-814D', quantity: 44, expiryOffsetDays: 140, receivedOffsetDays: -22 },
    ],
  },
  {
    facilityId: 'fac-harborview',
    medicineId: 'med-oxytocin',
    dailyBase: 8,
    trendFactor: 1.15,
    safetyStock: 75,
    batches: [
      { batchNumber: 'OXY-809E', quantity: 32, expiryOffsetDays: 90, receivedOffsetDays: -40 },
    ],
  },

  // 9. Paracetamol IV 1g/100mL — Oakwood low, needs procurement or top-up
  {
    facilityId: 'fac-stjude',
    medicineId: 'med-paracetamol-iv',
    dailyBase: 22,
    trendFactor: 1.0,
    safetyStock: 180,
    batches: [
      { batchNumber: 'PAR-601A', quantity: 440, expiryOffsetDays: 200, receivedOffsetDays: -20 },
    ],
  },
  {
    facilityId: 'fac-mercy',
    medicineId: 'med-paracetamol-iv',
    dailyBase: 10,
    trendFactor: 1.0,
    safetyStock: 85,
    batches: [
      { batchNumber: 'PAR-602B', quantity: 175, expiryOffsetDays: 180, receivedOffsetDays: -26 },
    ],
  },
  {
    facilityId: 'fac-northside',
    medicineId: 'med-paracetamol-iv',
    dailyBase: 16,
    trendFactor: 1.0,
    safetyStock: 140,
    batches: [
      { batchNumber: 'PAR-603C', quantity: 265, expiryOffsetDays: 190, receivedOffsetDays: -22 },
    ],
  },
  {
    facilityId: 'fac-oakwood',
    medicineId: 'med-paracetamol-iv',
    dailyBase: 6,
    trendFactor: 1.1,
    safetyStock: 55,
    batches: [
      { batchNumber: 'PAR-599D', quantity: 45, expiryOffsetDays: 130, receivedOffsetDays: -34 },
    ],
  },
  {
    facilityId: 'fac-harborview',
    medicineId: 'med-paracetamol-iv',
    dailyBase: 14,
    trendFactor: 1.0,
    safetyStock: 120,
    batches: [
      { batchNumber: 'PAR-604E', quantity: 295, expiryOffsetDays: 215, receivedOffsetDays: -15 },
    ],
  },

  // 10. Azithromycin 250mg — Oakwood has near-expiry batch (18 days) that exceeds local usage; St. Jude uses fast enough!
  {
    facilityId: 'fac-stjude',
    medicineId: 'med-azithromycin',
    dailyBase: 14,
    trendFactor: 1.1,
    safetyStock: 120,
    batches: [
      { batchNumber: 'AZI-201A', quantity: 135, expiryOffsetDays: 140, receivedOffsetDays: -30 },
    ],
  },
  {
    facilityId: 'fac-mercy',
    medicineId: 'med-azithromycin',
    dailyBase: 9,
    trendFactor: 1.0,
    safetyStock: 80,
    batches: [
      { batchNumber: 'AZI-202B', quantity: 180, expiryOffsetDays: 175, receivedOffsetDays: -22 },
    ],
  },
  {
    facilityId: 'fac-northside',
    medicineId: 'med-azithromycin',
    dailyBase: 10,
    trendFactor: 1.0,
    safetyStock: 90,
    batches: [
      { batchNumber: 'AZI-203C', quantity: 210, expiryOffsetDays: 165, receivedOffsetDays: -25 },
    ],
  },
  {
    facilityId: 'fac-oakwood',
    medicineId: 'med-azithromycin',
    dailyBase: 2,
    trendFactor: 0.9,
    safetyStock: 30,
    batches: [
      // 72 tablets expiring in 18 days at 2/day = 36 days to consume locally -> transfer candidate to St. Jude!
      { batchNumber: 'AZI-192D', quantity: 72, expiryOffsetDays: 18, receivedOffsetDays: -160 },
      { batchNumber: 'AZI-204E', quantity: 60, expiryOffsetDays: 185, receivedOffsetDays: -18 },
    ],
  },
  {
    facilityId: 'fac-harborview',
    medicineId: 'med-azithromycin',
    dailyBase: 6,
    trendFactor: 1.0,
    safetyStock: 55,
    batches: [
      { batchNumber: 'AZI-205F', quantity: 120, expiryOffsetDays: 195, receivedOffsetDays: -14 },
    ],
  },

  // 11. Heparin Sodium 5000 IU — Northside has near-expiry batch (25 days) that CAN be consumed locally with FEFO
  {
    facilityId: 'fac-stjude',
    medicineId: 'med-heparin',
    dailyBase: 9,
    trendFactor: 1.0,
    safetyStock: 80,
    batches: [
      { batchNumber: 'HEP-310A', quantity: 210, expiryOffsetDays: 170, receivedOffsetDays: -20 },
    ],
  },
  {
    facilityId: 'fac-mercy',
    medicineId: 'med-heparin',
    dailyBase: 2,
    trendFactor: 1.0,
    safetyStock: 20,
    batches: [
      { batchNumber: 'HEP-311B', quantity: 48, expiryOffsetDays: 150, receivedOffsetDays: -24 },
    ],
  },
  {
    facilityId: 'fac-northside',
    medicineId: 'med-heparin',
    dailyBase: 5,
    trendFactor: 1.0,
    safetyStock: 50,
    batches: [
      { batchNumber: 'HEP-298C', quantity: 40, expiryOffsetDays: 25, receivedOffsetDays: -145 },
      { batchNumber: 'HEP-312D', quantity: 95, expiryOffsetDays: 185, receivedOffsetDays: -15 },
    ],
  },
  {
    facilityId: 'fac-oakwood',
    medicineId: 'med-heparin',
    dailyBase: 1.5,
    trendFactor: 1.0,
    safetyStock: 18,
    batches: [
      { batchNumber: 'HEP-313E', quantity: 36, expiryOffsetDays: 160, receivedOffsetDays: -28 },
    ],
  },
  {
    facilityId: 'fac-harborview',
    medicineId: 'med-heparin',
    dailyBase: 3.5,
    trendFactor: 1.0,
    safetyStock: 35,
    batches: [
      { batchNumber: 'HEP-314F', quantity: 82, expiryOffsetDays: 190, receivedOffsetDays: -16 },
    ],
  },

  // 12. Oral Rehydration Salts (ORS) — Healthy overall, Harborview has slight watch
  {
    facilityId: 'fac-stjude',
    medicineId: 'med-ors',
    dailyBase: 25,
    trendFactor: 1.0,
    safetyStock: 200,
    batches: [
      { batchNumber: 'ORS-101A', quantity: 620, expiryOffsetDays: 270, receivedOffsetDays: -15 },
    ],
  },
  {
    facilityId: 'fac-mercy',
    medicineId: 'med-ors',
    dailyBase: 30,
    trendFactor: 1.05,
    safetyStock: 240,
    batches: [
      { batchNumber: 'ORS-102B', quantity: 580, expiryOffsetDays: 245, receivedOffsetDays: -22 },
    ],
  },
  {
    facilityId: 'fac-northside',
    medicineId: 'med-ors',
    dailyBase: 20,
    trendFactor: 1.0,
    safetyStock: 160,
    batches: [
      { batchNumber: 'ORS-103C', quantity: 490, expiryOffsetDays: 260, receivedOffsetDays: -18 },
    ],
  },
  {
    facilityId: 'fac-oakwood',
    medicineId: 'med-ors',
    dailyBase: 22,
    trendFactor: 1.0,
    safetyStock: 180,
    batches: [
      { batchNumber: 'ORS-104D', quantity: 410, expiryOffsetDays: 220, receivedOffsetDays: -25 },
    ],
  },
  {
    facilityId: 'fac-harborview',
    medicineId: 'med-ors',
    dailyBase: 34,
    trendFactor: 1.12,
    safetyStock: 280,
    batches: [
      { batchNumber: 'ORS-105E', quantity: 360, expiryOffsetDays: 210, receivedOffsetDays: -29 },
    ],
  },

  // 13. Omeprazole 20mg — Oakwood has a small expired batch (requires quarantine, never transfer!)
  {
    facilityId: 'fac-stjude',
    medicineId: 'med-omeprazole',
    dailyBase: 35,
    trendFactor: 1.0,
    safetyStock: 280,
    batches: [
      { batchNumber: 'OME-401A', quantity: 820, expiryOffsetDays: 230, receivedOffsetDays: -20 },
    ],
  },
  {
    facilityId: 'fac-mercy',
    medicineId: 'med-omeprazole',
    dailyBase: 24,
    trendFactor: 1.0,
    safetyStock: 200,
    batches: [
      { batchNumber: 'OME-402B', quantity: 510, expiryOffsetDays: 200, receivedOffsetDays: -25 },
    ],
  },
  {
    facilityId: 'fac-northside',
    medicineId: 'med-omeprazole',
    dailyBase: 22,
    trendFactor: 1.0,
    safetyStock: 190,
    batches: [
      { batchNumber: 'OME-403C', quantity: 480, expiryOffsetDays: 215, receivedOffsetDays: -22 },
    ],
  },
  {
    facilityId: 'fac-oakwood',
    medicineId: 'med-omeprazole',
    dailyBase: 12,
    trendFactor: 1.0,
    safetyStock: 100,
    batches: [
      { batchNumber: 'OME-382X', quantity: 14, expiryOffsetDays: -3, receivedOffsetDays: -195 },
      { batchNumber: 'OME-404D', quantity: 240, expiryOffsetDays: 190, receivedOffsetDays: -24 },
    ],
  },
  {
    facilityId: 'fac-harborview',
    medicineId: 'med-omeprazole',
    dailyBase: 10,
    trendFactor: 1.0,
    safetyStock: 90,
    batches: [
      { batchNumber: 'OME-405E', quantity: 230, expiryOffsetDays: 220, receivedOffsetDays: -19 },
    ],
  },

  // 14. Ondansetron 4mg IV — Mercy has 18 ampoules expiring in 5 days (too tight to transfer safely, clinical review)
  {
    facilityId: 'fac-stjude',
    medicineId: 'med-ondansetron',
    dailyBase: 8,
    trendFactor: 1.0,
    safetyStock: 70,
    batches: [
      { batchNumber: 'OND-501A', quantity: 165, expiryOffsetDays: 185, receivedOffsetDays: -18 },
    ],
  },
  {
    facilityId: 'fac-mercy',
    medicineId: 'med-ondansetron',
    dailyBase: 2.5,
    trendFactor: 1.0,
    safetyStock: 25,
    batches: [
      { batchNumber: 'OND-488B', quantity: 18, expiryOffsetDays: 5, receivedOffsetDays: -175 },
      { batchNumber: 'OND-502C', quantity: 48, expiryOffsetDays: 165, receivedOffsetDays: -20 },
    ],
  },
  {
    facilityId: 'fac-northside',
    medicineId: 'med-ondansetron',
    dailyBase: 6,
    trendFactor: 1.0,
    safetyStock: 55,
    batches: [
      { batchNumber: 'OND-503D', quantity: 130, expiryOffsetDays: 175, receivedOffsetDays: -21 },
    ],
  },
  {
    facilityId: 'fac-oakwood',
    medicineId: 'med-ondansetron',
    dailyBase: 2,
    trendFactor: 1.0,
    safetyStock: 20,
    batches: [
      { batchNumber: 'OND-504E', quantity: 46, expiryOffsetDays: 155, receivedOffsetDays: -26 },
    ],
  },
  {
    facilityId: 'fac-harborview',
    medicineId: 'med-ondansetron',
    dailyBase: 5,
    trendFactor: 1.0,
    safetyStock: 45,
    batches: [
      { batchNumber: 'OND-505F', quantity: 112, expiryOffsetDays: 195, receivedOffsetDays: -14 },
    ],
  },
];

function buildConsumptionHistory(
  anchorISO: string,
  dailyBase: number,
  trendFactor: number,
  seedIndex: number
): ConsumptionDay[] {
  const days: ConsumptionDay[] = [];
  // 14 days historical up to yesterday
  for (let i = 14; i >= 1; i--) {
    const date = addDaysISO(anchorISO, -i);
    // Gentle deterministic clinical variation without randomness on every render
    const wave = Math.sin((i + seedIndex) * 0.9) * 0.14;
    const isRecent = i <= 7;
    const trendMultiplier = isRecent ? trendFactor : 1;
    const raw = dailyBase * trendMultiplier * (1 + wave);
    const units = Math.max(0, Math.round(raw * 10) / 10);
    days.push({ date, units: Math.round(units) || (dailyBase >= 1 ? 1 : 0) });
  }
  return days;
}

export function createSeedState(): MedSupplyState {
  const today = getTodayISO();
  const batches: MedicineBatch[] = [];
  const consumptionHistory: Record<string, ConsumptionDay[]> = {};
  const rules: Record<string, InventoryRule> = {};

  BLUEPRINTS.forEach((bp, idx) => {
    const key = pairKey(bp.facilityId, bp.medicineId);
    rules[key] = {
      facilityId: bp.facilityId,
      medicineId: bp.medicineId,
      safetyStock: bp.safetyStock,
    };
    consumptionHistory[key] = buildConsumptionHistory(
      today,
      bp.dailyBase,
      bp.trendFactor,
      idx + 1
    );
    bp.batches.forEach((b, bIdx) => {
      batches.push({
        id: `batch-${idx + 1}-${bIdx + 1}`,
        batchNumber: b.batchNumber,
        facilityId: bp.facilityId,
        medicineId: bp.medicineId,
        quantity: b.quantity,
        expiryDate: addDaysISO(today, b.expiryOffsetDays),
        receivedDate: addDaysISO(today, b.receivedOffsetDays),
      });
    });
  });

  const transfers: TransferRecord[] = [
    {
      id: 'trf-seed-1',
      medicineId: 'med-ors',
      fromFacilityId: 'fac-stjude',
      toFacilityId: 'fac-harborview',
      quantity: 80,
      batchId: 'batch-seed-ors',
      batchNumber: 'ORS-098A',
      batchExpiryDate: addDaysISO(today, 230),
      transitHours: 3,
      status: 'in_transit',
      createdAt: addDaysISO(today, -1),
      updatedAt: today,
      notes: 'Routine pediatric clinic restock from regional hub.',
    },
    {
      id: 'trf-seed-2',
      medicineId: 'med-metformin',
      fromFacilityId: 'fac-stjude',
      toFacilityId: 'fac-oakwood',
      quantity: 120,
      batchId: 'batch-seed-met',
      batchNumber: 'MET-695A',
      batchExpiryDate: addDaysISO(today, 210),
      transitHours: 7,
      status: 'completed',
      createdAt: addDaysISO(today, -3),
      updatedAt: addDaysISO(today, -2),
      notes: 'Delivered ahead of monthly diabetes clinic.',
    },
  ];

  const procurementOrders: ProcurementOrder[] = [
    {
      id: 'po-seed-1',
      medicineId: 'med-paracetamol-iv',
      facilityId: 'fac-northside',
      quantity: 200,
      supplierName: 'BioBridge Hospital Supply',
      leadTimeDays: 4,
      unitCost: 2.4,
      status: 'ordered',
      createdAt: addDaysISO(today, -2),
      expectedArrivalDate: addDaysISO(today, 2),
      notes: 'Scheduled surgical ward replenishment.',
    },
  ];

  return {
    seedAnchorDate: today,
    facilities: FACILITIES,
    medicines: MEDICINES,
    batches,
    consumptionHistory,
    rules,
    transfers,
    declinedProposalKeys: [],
    procurementOrders,
    profile: {
      name: 'Dr. Hannah Morales',
      role: 'Lead Clinical Pharmacist',
      email: 'h.morales@medsupply-health.org',
      primaryFacilityId: 'fac-stjude',
    },
    settings: {
      targetCoverDays: 30,
      nearExpiryWarningDays: 45,
      shortageAlertDays: 10,
    },
  };
}
