import type { BusinessRules } from '../types/domain';

/** Default business rules. Illustrative prototype assumptions requiring domain-expert validation. */
export const DEFAULT_RULES: BusinessRules = {
  targetMargin: 0.2,
  riskReserveMultiplier: 0.5,
  offerValidityDays: 7,
  salesHandlingPct: 0.06,
  salesFixedPerPartEUR: 4,
  otherDirectCostEUR: 15,
  conditionPriceFactors: {
    unverified: 0.7,
    excellent: 1,
    good: 0.85,
    fair: 0.62,
    damaged: 0.3,
    nonfunctional: 0.15,
    missing: 0,
  },
  conditionSellFactors: {
    unverified: 0.75,
    excellent: 1,
    good: 0.95,
    fair: 0.8,
    damaged: 0.45,
    nonfunctional: 0.3,
    missing: 0,
  },
  recoveryYields: {
    steel: 0.92,
    aluminium: 0.9,
    copper: 0.85,
    lead: 0.95,
    platinum: 0.95,
    palladium: 0.95,
    rhodium: 0.9,
    gold: 0.9,
    silver: 0.9,
    battery_nimh: 0.9,
    battery_nmc: 0.9,
    battery_lfp: 0.9,
  },
  unverifiedPresenceProbability: 0.85,
  unverifiedUncertaintyAdd: 0.25,
  costUncertainty: 0.08,
  residualUncertainty: 0.08,
  hybridMinIncrementEUR: 15,
  hybridSetupEUR: 25,
  partOutSetupEUR: 60,
  fullDismantleLabourFactor: 0.8,
  strippedShellGradeFactor: 1.12,
  hulkStorageDays: { scrap: 5, hybrid: 12, partout: 30 },
  negotiationBandPct: 0.25,
  minConfidence: 40,
  criticalVerificationValueEUR: 150,
};

/** Storage size class of a residual hulk. */
export const HULK_STORAGE_UNITS = 20;
