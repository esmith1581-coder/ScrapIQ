import type { CountryCode, CountryProfile } from '../types/domain';

/** Synthetic country profiles. Not verified market research. */
export const DEFAULT_COUNTRY_PROFILES: Record<CountryCode, CountryProfile> = {
  LV: {
    code: 'LV',
    currency: 'EUR',
    realization: {
      steel: 0.62, aluminium: 0.55, copper: 0.6, lead: 0.45,
      platinum: 0.72, palladium: 0.72, rhodium: 0.68, gold: 0.7, silver: 0.6,
      battery_nimh: 0.6, battery_nmc: 0.55, battery_lfp: 0.5,
    },
    labourRatePerHour: 17,
    depollutionCostEUR: 45,
    hvBatteryHandlingEUR: 120,
    hulkProcessingPerTonneEUR: 22,
    storagePerUnitDayEUR: 0.05,
    transportCostEUR: 55,
    partsPriceFactor: 1,
    daysToSaleFactor: 1,
    makePopularity: {
      Volkswagen: 1.25, Toyota: 0.85, BMW: 1.1, Tesla: 0.6, 'Mercedes-Benz': 1.05, Škoda: 1.15, Opel: 1.0,
    },
    categoryDemand: { drivetrain: 1.1, emissions: 0.7, electrical: 0.9, chassis: 1.0, body: 0.85, interior: 0.65 },
    policy: { maxPurchaseCapEUR: 9000, ceilingDeductionPct: 0.03, inspectionAboveEUR: 5000 },
  },
  LT: {
    code: 'LT',
    currency: 'EUR',
    realization: {
      steel: 0.65, aluminium: 0.57, copper: 0.62, lead: 0.47,
      platinum: 0.73, palladium: 0.73, rhodium: 0.69, gold: 0.71, silver: 0.6,
      battery_nimh: 0.6, battery_nmc: 0.56, battery_lfp: 0.5,
    },
    labourRatePerHour: 16,
    depollutionCostEUR: 42,
    hvBatteryHandlingEUR: 115,
    hulkProcessingPerTonneEUR: 20,
    storagePerUnitDayEUR: 0.045,
    transportCostEUR: 60,
    partsPriceFactor: 1.05,
    daysToSaleFactor: 0.85,
    makePopularity: {
      Volkswagen: 1.3, Toyota: 0.9, BMW: 1.25, Tesla: 0.5, 'Mercedes-Benz': 1.15, Škoda: 1.1, Opel: 1.05,
    },
    categoryDemand: { drivetrain: 1.2, emissions: 0.7, electrical: 0.95, chassis: 1.05, body: 0.95, interior: 0.7 },
    policy: { maxPurchaseCapEUR: 10000, ceilingDeductionPct: 0.02, inspectionAboveEUR: 6000 },
  },
  EE: {
    code: 'EE',
    currency: 'EUR',
    realization: {
      steel: 0.6, aluminium: 0.54, copper: 0.6, lead: 0.44,
      platinum: 0.72, palladium: 0.72, rhodium: 0.68, gold: 0.7, silver: 0.6,
      battery_nimh: 0.62, battery_nmc: 0.57, battery_lfp: 0.52,
    },
    labourRatePerHour: 21,
    depollutionCostEUR: 50,
    hvBatteryHandlingEUR: 130,
    hulkProcessingPerTonneEUR: 24,
    storagePerUnitDayEUR: 0.06,
    transportCostEUR: 70,
    partsPriceFactor: 1.08,
    daysToSaleFactor: 1.15,
    makePopularity: {
      Volkswagen: 1.1, Toyota: 1.2, BMW: 1.05, Tesla: 0.8, 'Mercedes-Benz': 1.0, Škoda: 1.2, Opel: 0.9,
    },
    categoryDemand: { drivetrain: 1.05, emissions: 0.7, electrical: 0.95, chassis: 1.0, body: 0.8, interior: 0.6 },
    policy: { maxPurchaseCapEUR: 9000, ceilingDeductionPct: 0.03, inspectionAboveEUR: 5000 },
  },
};

export const COUNTRY_CODES: CountryCode[] = ['LV', 'LT', 'EE'];
