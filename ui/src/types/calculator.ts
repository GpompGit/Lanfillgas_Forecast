// Valid waste composition keys matching DOC_VALUES in the calculator
export const WASTE_TYPES = [
  'food_organic',
  'paper_cardboard',
  'wood',
  'textiles',
  'garden_park',
  'nappies',
  'rubber_leather',
  'inert',
] as const;

export type WasteType = (typeof WASTE_TYPES)[number];

export const WASTE_TYPE_LABELS: Record<WasteType, string> = {
  food_organic: 'Food / Organic',
  paper_cardboard: 'Paper / Cardboard',
  wood: 'Wood',
  textiles: 'Textiles',
  garden_park: 'Garden / Park',
  nappies: 'Nappies',
  rubber_leather: 'Rubber / Leather',
  inert: 'Inert',
};

export interface WasteComposition {
  food_organic: number;
  paper_cardboard: number;
  wood: number;
  textiles: number;
  garden_park: number;
  nappies: number;
  rubber_leather: number;
  inert: number;
}

export interface WasteDeposit {
  year: number;
  amount: number;
  composition: WasteComposition;
}

export interface LocationData {
  name: string;
  country: string;
  latitude: number;
  longitude: number;
  meanAnnualTemperature: number;
  annualPrecipitation: number;
}

export type ManagementClassification =
  | 'managed_anaerobic'
  | 'managed_semi_aerobic'
  | 'unmanaged_deep'
  | 'unmanaged_shallow';

export const MANAGEMENT_OPTIONS: { value: ManagementClassification; label: string; mcf: number }[] = [
  { value: 'managed_anaerobic', label: 'Managed - Anaerobic', mcf: 1.0 },
  { value: 'managed_semi_aerobic', label: 'Managed - Semi-aerobic', mcf: 0.5 },
  { value: 'unmanaged_deep', label: 'Unmanaged - Deep (>5m)', mcf: 0.8 },
  { value: 'unmanaged_shallow', label: 'Unmanaged - Shallow (<5m)', mcf: 0.4 },
];

export const GWP_OPTIONS = [
  { value: 25, label: 'IPCC AR4 (25)' },
  { value: 28, label: 'IPCC AR5 (28)' },
  { value: 27.9, label: 'IPCC AR6 (27.9)' },
];

export interface CollectionSystem {
  degreeCollectionPc: number;
  startCollectionYear: number;
  engineEfficiency: number;
  ch4Fraction: number;
  flareAvailability: number;
  flareCombustionEfficiency: number;
}

export interface EnergySystem {
  energyGeneration: boolean;
  engineAvailability: number;
  startYearElectricityProduction: number;
  gridMixGreyEmissions: number;
}

export interface CreditingPeriod {
  start: number;
  end: number;
}

export interface CalculatorInput {
  location: LocationData;
  managementClassification: ManagementClassification;
  ch4GWP: number;
  wasteData: WasteDeposit[];
  projectionYears: number;
  collectionSystem: CollectionSystem;
  energySystem: EnergySystem;
  creditingPeriod: CreditingPeriod;
}

// Results summary returned from /api/calculate
export interface AnnualResult {
  year: number;
  waste_deposited_tonnes: number;
  lfg_generated_nm3h: number;
  collectable_lfg_nm3h: number;
  flared_lfg_nm3h: number;
  unflared_lfg_nm3h: number;
  power_potential_kW: number;
  blower_power_kW: number;
  electricity_potential_kWh: number;
}

export interface CalculatorResults {
  metadata: {
    climateZone: string;
    MCFName: string;
    MCF: number;
    ch4GWP: number;
    collectionEfficiency_pc: number;
    engineEfficiency_pc: number;
    engineAvailability_pc: number;
    startYearElectricityProduction: number;
    blowerDeltaPressure_mbar: number;
    gridMixGreyEmissions_gCO2kWh: number;
  };
  totals: {
    total_ch4_tonnes: number;
    total_collectable_ch4_tonnes: number;
    total_electricity_MWh: number;
    total_blower_energy_kWh: number;
    total_blower_emissions_tCO2eq: number;
  };
  annual_results: AnnualResult[];
  carbonCredits: {
    totalRawCredits: number;
    totalINDAadjustment: number;
    totalGrossCredits: number;
    totalNetCredits: number;
    avgAnnualCredits: number;
    indaApplied: boolean;
  };
  flareConfig: {
    totalCapacity: number;
    averageCoverage: number;
    flares: { capacity: number; minFlow: number; activeYears: number[] }[];
  };
}

// Default values matching Mar del Plata configuration
export const DEFAULT_COMPOSITION: WasteComposition = {
  food_organic: 40,
  paper_cardboard: 10,
  wood: 15,
  textiles: 5,
  garden_park: 0,
  nappies: 0,
  rubber_leather: 0,
  inert: 30,
};

export function createDefaultInput(): CalculatorInput {
  const composition = { ...DEFAULT_COMPOSITION };
  const wasteData: WasteDeposit[] = [
    { year: 2018, amount: 403200, composition },
    { year: 2019, amount: 411264, composition },
    { year: 2020, amount: 419489, composition },
    { year: 2021, amount: 427879, composition },
    { year: 2022, amount: 436437, composition },
    { year: 2023, amount: 445165, composition },
    { year: 2024, amount: 454069, composition },
    { year: 2025, amount: 504000, composition },
    { year: 2026, amount: 514080, composition },
    { year: 2027, amount: 524362, composition },
    { year: 2028, amount: 534489, composition },
    { year: 2029, amount: 546455, composition },
    { year: 2030, amount: 556457, composition },
    { year: 2031, amount: 567586, composition },
    { year: 2032, amount: 578940, composition },
    { year: 2033, amount: 590519, composition },
    { year: 2034, amount: 602329, composition },
    { year: 2035, amount: 614376, composition },
    { year: 2036, amount: 626663, composition },
    { year: 2037, amount: 639196, composition },
    { year: 2038, amount: 651980, composition },
  ];

  return {
    location: {
      name: 'Polo Ambiental Mar del Plata',
      country: 'Argentina',
      latitude: -38.0,
      longitude: -57.54,
      meanAnnualTemperature: 14.8,
      annualPrecipitation: 865,
    },
    managementClassification: 'managed_anaerobic',
    ch4GWP: 27.9,
    wasteData,
    projectionYears: 20,
    collectionSystem: {
      degreeCollectionPc: 50,
      startCollectionYear: 2027,
      engineEfficiency: 0.35,
      ch4Fraction: 0.5,
      flareAvailability: 0.95,
      flareCombustionEfficiency: 0.90,
    },
    energySystem: {
      energyGeneration: false,
      engineAvailability: 0.75,
      startYearElectricityProduction: 2033,
      gridMixGreyEmissions: 800,
    },
    creditingPeriod: {
      start: 2027,
      end: 2046,
    },
  };
}
