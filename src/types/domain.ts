/**
 * ScrapIQ core domain model.
 * All monetary values are EUR unless a CurrencyCode says otherwise.
 * All weights are kilograms unless the field name says otherwise.
 * All timestamps are ISO-8601 strings (UTC).
 */

export type CountryCode = 'LV' | 'LT' | 'EE';
export type CurrencyCode = 'EUR' | 'USD';
export type Language = 'en' | 'lv' | 'lt' | 'et';
export type ThemeMode = 'dark' | 'light';
export type ISODate = string;

/* ------------------------------------------------------------------ */
/* Conditions                                                          */
/* ------------------------------------------------------------------ */

export type ComponentCondition =
  | 'unverified'
  | 'excellent'
  | 'good'
  | 'fair'
  | 'damaged'
  | 'nonfunctional'
  | 'missing';

export const CONDITIONS: ComponentCondition[] = [
  'unverified',
  'excellent',
  'good',
  'fair',
  'damaged',
  'nonfunctional',
  'missing',
];

export type PresenceStatus = 'present' | 'unknown' | 'missing';

/* ------------------------------------------------------------------ */
/* Materials and commodities                                           */
/* ------------------------------------------------------------------ */

export type CommodityId =
  | 'platinum'
  | 'palladium'
  | 'rhodium'
  | 'gold'
  | 'silver'
  | 'copper'
  | 'aluminium'
  | 'steel'
  | 'lead'
  | 'battery_nimh'
  | 'battery_nmc'
  | 'battery_lfp';

/** Materials that a vehicle component can contain. Same identifiers as commodities. */
export type MaterialId = CommodityId;

export type CommodityUnit = 'EUR/ozt' | 'EUR/kg' | 'EUR/t';
export type QuantityUnit = 'g' | 'kg';

export interface MaterialQuantity {
  material: MaterialId;
  quantity: number;
  unit: QuantityUnit;
}

/** Material composition of a component (estimated quantities, not assays). */
export type MaterialComposition = MaterialQuantity[];

export interface CommodityPrice {
  id: CommodityId;
  /** Reference price in the reference unit (simulated). */
  price: number;
  unit: CommodityUnit;
  changePct24h: number;
  timestamp: ISODate;
  source: 'simulated';
}

export type MarketScenarioId =
  | 'stable'
  | 'precious_rally'
  | 'palladium_correction'
  | 'industrial_downturn'
  | 'strong_parts'
  | 'weak_parts';

export interface MarketSnapshot {
  id: string;
  takenAt: ISODate;
  scenario: MarketScenarioId;
  prices: Record<CommodityId, CommodityPrice>;
  /** USD per 1 EUR (simulated). */
  usdPerEur: number;
  /** Used-parts market price index (1 = baseline). */
  partsPriceIndex: number;
  /** Used-parts sell-through index (1 = baseline). */
  partsSellThroughIndex: number;
  source: 'simulated';
}

/* ------------------------------------------------------------------ */
/* Vehicles and components                                             */
/* ------------------------------------------------------------------ */

export type ComponentType =
  | 'engine'
  | 'transmission'
  | 'catalytic_converter'
  | 'exhaust'
  | 'battery_12v'
  | 'hv_battery'
  | 'drive_motor'
  | 'wheels'
  | 'wiring'
  | 'ecu'
  | 'doors'
  | 'headlights'
  | 'body_panels'
  | 'interior';

export type ComponentCategory = 'drivetrain' | 'emissions' | 'electrical' | 'chassis' | 'body' | 'interior';

export interface ResaleProfile {
  /** Typical resale price for an excellent-condition unit set, EUR, before country demand. */
  basePriceEUR: number;
  /** Base probability of sale within the planning horizon (0..1). */
  baseSellThrough: number;
  /** Expected days to sale at baseline demand. */
  baseDaysToSale: number;
}

export interface VehicleComponent {
  id: string;
  vehicleId: string;
  type: ComponentType;
  category: ComponentCategory;
  /** Number of physical units (e.g. 4 wheels). */
  units: number;
  /** Default condition in the demo scenario. */
  condition: ComponentCondition;
  /** Total estimated weight of the component (all units), kg. */
  weightKg: number;
  materials: MaterialComposition;
  /** Null when the component has no realistic reuse market. */
  resale: ResaleProfile | null;
  /** Labour hours to remove the component for resale. */
  removalHours: number;
  /** Labour hours to remove the component for separate material recovery (0 = stays in the hulk). */
  scrapRemovalHours: number;
  /** Cleaning, testing and labelling when sold as a part, EUR. */
  partProcessingCostEUR: number;
  /** Cost to route an unsold part to material recovery, EUR. */
  fallbackHandlingCostEUR: number;
  /** Storage size class (1 = small box). */
  storageUnits: number;
  /** Base relative valuation uncertainty (0..1). */
  uncertainty: number;
  /** Component requires qualified handling (e.g. high-voltage battery). */
  hazardous?: boolean;
  /** Battery chemistry for HV batteries. */
  chemistry?: 'nimh' | 'nmc' | 'lfp';
}

export type FuelType = 'diesel' | 'petrol' | 'hybrid' | 'electric';
export type BodyStyle = 'sedan' | 'hatchback' | 'liftback' | 'estate' | 'van';
export type DiagramType = 'car' | 'hybrid' | 'ev' | 'van';

export interface VehicleSpecification {
  make: string;
  model: string;
  modelYear: number;
  engine: string;
  fuelType: FuelType;
  transmission: 'manual' | 'automatic';
  bodyStyle: BodyStyle;
  curbWeightKg: number;
}

export interface Vehicle {
  id: string;
  profileKey: string;
  vin: string;
  spec: VehicleSpecification;
  diagram: DiagramType;
  /** Paint colour for the illustration. */
  color: string;
  /** Visual damage overlay for the illustration. */
  damage?: 'severe' | 'stripped';
  components: VehicleComponent[];
  /** Composition of the residual hulk (shell, frame, unlisted parts), share of residual weight. */
  residual: { steelShare: number; aluminiumShare: number; copperShare: number };
  demo: {
    purposeKey: string;
    intendedOutcomeKey: string;
    suggestedAskingPriceEUR: number;
    recognitionConfidence: number;
    defaultCountry: CountryCode;
    defaultSupplierId: string;
    mileageKm: number;
    uncertaintyKeys: string[];
    /** Identity fields not verified by the simulated identification. */
    unverifiedFields: (keyof VehicleSpecification)[];
  };
}

/* ------------------------------------------------------------------ */
/* Country, parts market, suppliers, rules                             */
/* ------------------------------------------------------------------ */

export interface CountryPolicy {
  /** Absolute purchase price cap per vehicle, EUR. */
  maxPurchaseCapEUR: number;
  /** Policy deduction applied to the economic ceiling (0..1), e.g. a negotiation buffer. */
  ceilingDeductionPct: number;
  /** Require physical inspection above this offer price, EUR. */
  inspectionAboveEUR: number;
}

export interface CountryProfile {
  code: CountryCode;
  currency: CurrencyCode;
  /** Local realization factor applied to commodity reference prices (grade, purity, deductions). */
  realization: Record<MaterialId, number>;
  labourRatePerHour: number;
  depollutionCostEUR: number;
  hvBatteryHandlingEUR: number;
  hulkProcessingPerTonneEUR: number;
  storagePerUnitDayEUR: number;
  transportCostEUR: number;
  /** Used-parts price factor for the country. */
  partsPriceFactor: number;
  /** Multiplier on expected days to sale. */
  daysToSaleFactor: number;
  /** Popularity index of makes (1 = average). */
  makePopularity: Record<string, number>;
  /** Demand index per component category (1 = average). */
  categoryDemand: Record<ComponentCategory, number>;
  policy: CountryPolicy;
}

export type DemandLevel = 'very_high' | 'high' | 'medium' | 'low';

export interface PartsMarketData {
  country: CountryCode;
  make: string;
  model: string;
  category: ComponentCategory;
  demandLevel: DemandLevel;
  /** Multiplier applied to resale price. */
  priceFactor: number;
  /** Multiplier applied to probability of sale. */
  sellThroughFactor: number;
  /** Multiplier applied to days to sale. */
  daysFactor: number;
  source: 'simulated';
}

export interface Supplier {
  id: string;
  name: string;
  country: CountryCode;
  contactName: string;
  email: string;
  phone: string;
  terms: string;
  /** Adjustment to the purchase ceiling, percent (negative = stricter). */
  priceAdjustmentPct: number;
  /** Fixed amount deducted from the ceiling, EUR. */
  fixedDiscountEUR: number;
  transport: 'we_collect' | 'supplier_delivers';
  notes: string;
  /** Internal score (confidential, never shown to suppliers). */
  internalScore: number;
}

export interface BusinessRules {
  /** Target contribution margin as share of expected revenue (0..1). */
  targetMargin: number;
  /** Multiplier on the valuation spread used as an uncertainty reserve. */
  riskReserveMultiplier: number;
  offerValidityDays: number;
  salesHandlingPct: number;
  salesFixedPerPartEUR: number;
  otherDirectCostEUR: number;
  /** Factors applied to resale price by condition. */
  conditionPriceFactors: Record<ComponentCondition, number>;
  /** Factors applied to probability of sale by condition. */
  conditionSellFactors: Record<ComponentCondition, number>;
  /** Default material recovery yields. */
  recoveryYields: Record<MaterialId, number>;
  /** Probability that an unverified component is present. */
  unverifiedPresenceProbability: number;
  /** Uncertainty added to unverified components. */
  unverifiedUncertaintyAdd: number;
  /** Relative uncertainty applied to operating costs. */
  costUncertainty: number;
  /** Relative uncertainty of residual hulk value. */
  residualUncertainty: number;
  /** Minimum incremental contribution for hybrid selection, EUR. */
  hybridMinIncrementEUR: number;
  hybridSetupEUR: number;
  partOutSetupEUR: number;
  /** Labour efficiency for a complete dismantle (multiplier on hours). */
  fullDismantleLabourFactor: number;
  /** Realization uplift for clean stripped shells (part-out). */
  strippedShellGradeFactor: number;
  hulkStorageDays: Record<RecoveryStrategyId, number>;
  /** Purchases may be negotiated when asking price is within this band above the ceiling. */
  negotiationBandPct: number;
  /** Minimum confidence score to give any purchase recommendation (0..100). */
  minConfidence: number;
  /** Unverified components worth more than this need inspection, EUR. */
  criticalVerificationValueEUR: number;
}

/* ------------------------------------------------------------------ */
/* Valuation                                                           */
/* ------------------------------------------------------------------ */

export type RecoveryStrategyId = 'scrap' | 'partout' | 'hybrid';
export const STRATEGIES: RecoveryStrategyId[] = ['scrap', 'hybrid', 'partout'];

export type IdentificationMethod = 'photo' | 'vin_scan' | 'vin_manual' | 'demo';

export interface ComponentState {
  condition: ComponentCondition;
  /** Manual override of PGM content for catalytic converters, grams. */
  pgmOverride?: { platinum: number; palladium: number; rhodium: number };
}

/** What-if overrides. Multipliers are relative to the baseline (1 = unchanged). */
export interface ScenarioOverrides {
  purchasePriceEUR?: number;
  targetMargin?: number;
  labourRatePerHour?: number;
  commodityMultipliers?: Partial<Record<CommodityId, number>>;
  batteryValueMultiplier?: number;
  resalePriceMultiplier?: number;
  sellThroughMultiplier?: number;
  storageMultiplier?: number;
  transportCostEUR?: number;
  riskReserveMultiplier?: number;
}

export interface ValuationAssumptions {
  country: CountryCode;
  countryProfile: CountryProfile;
  rules: BusinessRules;
  supplier: Supplier | null;
  overrides: ScenarioOverrides;
}

export interface ValuationInput {
  vehicle: Vehicle;
  componentStates: Record<string, ComponentState>;
  market: MarketSnapshot;
  assumptions: ValuationAssumptions;
  askingPriceEUR: number;
  recognitionConfidence: number;
  identityCompleteness: number;
}

export type HybridReason =
  | 'selected_positive'
  | 'below_threshold'
  | 'negative_increment'
  | 'missing'
  | 'no_market'
  | 'safety'
  | 'below_setup';

export interface MaterialLine {
  material: MaterialId;
  /** Recovered quantity after yield, in the quantity unit. */
  quantity: number;
  unit: QuantityUnit;
  referencePrice: number;
  referenceUnit: CommodityUnit;
  /** Local realization price per quantity unit, EUR. */
  localPricePerUnit: number;
  value: number;
}

export interface ComponentValuation {
  componentId: string;
  type: ComponentType;
  category: ComponentCategory;
  condition: ComponentCondition;
  presence: PresenceStatus;
  presenceFactor: number;
  weightKg: number;
  materialLines: MaterialLine[];
  /** Expected material revenue if recovered as scrap. */
  materialValue: number;
  scrapSeparateCost: number;
  resaleEligible: boolean;
  adjustedResale: number;
  sellProbability: number;
  daysToSale: number;
  netFallback: number;
  expectedPartRevenue: number;
  partCosts: { labour: number; processing: number; storage: number; salesHandling: number; total: number };
  partContribution: number;
  scrapContribution: number;
  incremental: number;
  hybridSelected: boolean;
  hybridReason: HybridReason;
  demandLevel: DemandLevel;
  uncertainty: number;
  confidence: number;
}

export interface RevenueBreakdown {
  parts: number;
  componentMaterials: number;
  residual: number;
  total: number;
}

export interface CostBreakdown {
  labour: number;
  processing: number;
  depollution: number;
  storage: number;
  transport: number;
  salesHandling: number;
  other: number;
  total: number;
}

export interface FinancialSummary {
  expectedRevenue: number;
  operatingCosts: number;
  purchasePrice: number;
  uncertaintyReserve: number;
  expectedContribution: number;
  riskAdjustedContribution: number;
  contributionMargin: number | null;
  riskAdjustedMargin: number | null;
  targetMargin: number;
  maxPurchasePrice: number;
  viable: boolean;
}

export interface RecoveryStrategy {
  id: RecoveryStrategyId;
  eligible: boolean;
  partedComponentIds: string[];
  revenue: RevenueBreakdown;
  costs: CostBreakdown;
  residualWeightKg: number;
  spread: number;
  financials: FinancialSummary;
  /** Ceiling after country and supplier policies. */
  policyCeiling: number;
  range: { low: number; base: number; high: number };
  recoveryDays: number;
}

export interface StrategyComparison {
  strategies: Record<RecoveryStrategyId, RecoveryStrategy>;
  bestId: RecoveryStrategyId;
  ranking: RecoveryStrategyId[];
}

export type DecisionStatus =
  | 'recommended'
  | 'inspection'
  | 'negotiate'
  | 'insufficient_info'
  | 'not_recommended';

export type WarningCode =
  | 'ev_safety'
  | 'critical_unverified'
  | 'converter_missing'
  | 'converter_estimate'
  | 'not_viable'
  | 'asking_above_ceiling'
  | 'low_confidence'
  | 'severe_damage'
  | 'many_missing';

export interface DecisionCheck {
  key: 'margin' | 'price' | 'verification' | 'safety' | 'policy';
  passed: boolean;
}

export interface PurchaseRecommendation {
  strategyId: RecoveryStrategyId;
  status: DecisionStatus;
  economicCeiling: number;
  policyCeiling: number;
  askingPrice: number;
  checks: DecisionCheck[];
  warnings: WarningCode[];
  confidence: number;
  confidenceFactors: { recognition: number; verification: number; completeness: number; certainty: number };
}

export interface ValuationResult {
  components: ComponentValuation[];
  residualMaterialLines: MaterialLine[];
  residualWeightKg: number;
  comparison: StrategyComparison;
  recommendation: PurchaseRecommendation;
}

export type ValuationStatus = 'draft' | 'saved' | 'offered' | 'accepted' | 'archived';

export interface SavedScenario {
  id: string;
  name: string;
  createdAt: ISODate;
  overrides: ScenarioOverrides;
}

export interface Valuation {
  id: string;
  createdAt: ISODate;
  updatedAt: ISODate;
  status: ValuationStatus;
  vehicleProfileKey: string;
  /** Identity as confirmed/corrected by the user. */
  identity: VehicleSpecification & { vin: string };
  identificationMethod: IdentificationMethod;
  recognitionConfidence: number;
  identityCompleteness: number;
  componentStates: Record<string, ComponentState>;
  country: CountryCode;
  supplierId: string | null;
  askingPriceEUR: number;
  /** Persisted market snapshot. Saved valuations never change it implicitly. */
  market: MarketSnapshot;
  /** Persisted rules and country assumptions at save time (null for drafts = follow live settings). */
  frozenAssumptions: { rules: BusinessRules; countryProfile: CountryProfile; supplier: Supplier | null } | null;
  overrides: ScenarioOverrides;
  scenarios: SavedScenario[];
  notes: string;
}

/* ------------------------------------------------------------------ */
/* Purchasing                                                          */
/* ------------------------------------------------------------------ */

export type TransactionStatus =
  | 'draft'
  | 'offered'
  | 'negotiating'
  | 'accepted'
  | 'rejected'
  | 'expired'
  | 'cancelled';

export interface PurchaseOffer {
  id: string;
  offerNumber: string;
  offerPriceEUR: number;
  offerDate: ISODate;
  validUntil: ISODate;
  conditionKeys: string[];
  customConditions: string;
}

/** Supplier-facing offer document. Only whitelisted, non-confidential fields. */
export interface SupplierOfferDocument {
  offerNumber: string;
  offerDate: ISODate;
  validUntil: ISODate;
  offerPriceEUR: number;
  currency: CurrencyCode;
  vehicle: { make: string; model: string; modelYear: number; vin: string; bodyStyle: string; fuelType: string };
  supplier: { name: string; contactName: string; email: string; phone: string; country: CountryCode };
  company: { name: string; address: string; email: string; phone: string; registrationNo: string };
  conditionKeys: string[];
  customConditions: string;
}

/** Frozen internal financial baseline at acceptance. */
export interface FinancialBaseline {
  capturedAt: ISODate;
  strategyId: RecoveryStrategyId;
  expectedRevenue: number;
  operatingCosts: number;
  costs: CostBreakdown;
  purchasePrice: number;
  uncertaintyReserve: number;
  expectedContribution: number;
  contributionMargin: number | null;
  marketSnapshotId: string;
  componentEstimates: { componentId: string; type: ComponentType; route: 'part' | 'scrap'; estimatedRevenue: number }[];
}

export type RecoveryStage =
  | 'not_started'
  | 'processing'
  | 'components_recovered'
  | 'parts_selling'
  | 'completed';

export interface ActualComponentResult {
  componentId: string;
  type: ComponentType;
  recovered: boolean;
  sold: boolean;
  actualRevenueEUR: number;
}

export type VarianceReason =
  | 'parts_price'
  | 'sell_through'
  | 'labour_overrun'
  | 'hidden_damage'
  | 'commodity_move'
  | 'converter_assay'
  | 'storage_time'
  | 'transport';

export interface ActualRecoveryResult {
  stage: RecoveryStage;
  startedAt: ISODate | null;
  completedAt: ISODate | null;
  components: ActualComponentResult[];
  materialsRevenueEUR: number;
  labourCostEUR: number;
  processingCostEUR: number;
  transportCostEUR: number;
  storageCostEUR: number;
  otherCostEUR: number;
  varianceReasons: VarianceReason[];
  lessonsLearned: string;
}

export interface TransactionEvent {
  at: ISODate;
  type: string;
  note?: string;
}

export interface PurchaseTransaction {
  id: string;
  valuationId: string;
  supplierId: string;
  status: TransactionStatus;
  createdAt: ISODate;
  updatedAt: ISODate;
  offer: PurchaseOffer;
  agreedPriceEUR: number | null;
  /** Snapshot of the vehicle identity at offer time. */
  vehicleLabel: string;
  baseline: FinancialBaseline | null;
  recovery: ActualRecoveryResult | null;
  events: TransactionEvent[];
}

export interface RecoveryVariance {
  estimatedRevenue: number;
  actualRevenue: number;
  revenueVariance: number;
  estimatedCosts: number;
  actualCosts: number;
  costVariance: number;
  expectedContribution: number;
  realizedContribution: number;
  contributionVariance: number;
  expectedMargin: number | null;
  realizedMargin: number | null;
  marginVariancePts: number | null;
  componentErrors: { componentId: string; type: ComponentType; estimated: number; actual: number; errorPct: number | null }[];
}

/* ------------------------------------------------------------------ */
/* Copilot and preferences                                             */
/* ------------------------------------------------------------------ */

export type CopilotIntent =
  | 'why_strategy'
  | 'commodity_change'
  | 'asking_price'
  | 'recover_first'
  | 'component_value'
  | 'component_missing'
  | 'confidence'
  | 'country_compare'
  | 'improve_margin'
  | 'break_even'
  | 'labour_change'
  | 'strategy_diff'
  | 'unsupported';

export interface CopilotMetric {
  labelKey: string;
  value: number;
  format: 'eur' | 'pct' | 'num';
  delta?: number;
}

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  at: ISODate;
  text: string;
  intent?: CopilotIntent;
  metrics?: CopilotMetric[];
  bars?: { label: string; value: number }[];
  applyOverrides?: ScenarioOverrides;
  applyComponentChange?: { componentId: string; condition: ComponentCondition };
  followUps?: string[];
}

export interface CopilotConversation {
  valuationId: string;
  messages: CopilotMessage[];
}

export interface CompanyProfile {
  name: string;
  address: string;
  email: string;
  phone: string;
  registrationNo: string;
  country: CountryCode;
  currency: CurrencyCode;
}

export interface UserPreferences {
  theme: ThemeMode;
  language: Language;
  demoMode: boolean;
}
