import type {
  ComponentCondition,
  ComponentType,
  MaterialQuantity,
  ResaleProfile,
  Vehicle,
  VehicleComponent,
} from '../types/domain';
import { COMPONENT_CATEGORY } from '../domain/components';

/**
 * Synthetic demonstration vehicles.
 * All identifiers are fictional (VINs start with "DEM"), all quantities and prices are
 * illustrative estimates for demonstration, not assays, specifications or market research.
 */

type CompSpec = {
  condition: ComponentCondition;
  weightKg?: number;
  units?: number;
  materials?: MaterialQuantity[];
  resale?: ResaleProfile | null;
  removalHours?: number;
  scrapRemovalHours?: number;
  partProcessingCostEUR?: number;
  fallbackHandlingCostEUR?: number;
  storageUnits?: number;
  uncertainty?: number;
  chemistry?: 'nimh' | 'nmc' | 'lfp';
};

const kg = (material: MaterialQuantity['material'], quantity: number): MaterialQuantity => ({ material, quantity, unit: 'kg' });
const g = (material: MaterialQuantity['material'], quantity: number): MaterialQuantity => ({ material, quantity, unit: 'g' });
const rs = (basePriceEUR: number, baseSellThrough: number, baseDaysToSale: number): ResaleProfile => ({
  basePriceEUR,
  baseSellThrough,
  baseDaysToSale,
});

/** Generic per-type defaults for a mid-size passenger car. */
const DEFAULTS: Record<ComponentType, Omit<CompSpec, 'condition'>> = {
  engine: {
    weightKg: 150, units: 1, materials: [kg('aluminium', 55), kg('steel', 85), kg('copper', 2)],
    resale: rs(1200, 0.6, 45), removalHours: 4.5, scrapRemovalHours: 0, partProcessingCostEUR: 40,
    fallbackHandlingCostEUR: 20, storageUnits: 6, uncertainty: 0.25,
  },
  transmission: {
    weightKg: 55, units: 1, materials: [kg('aluminium', 22), kg('steel', 30), kg('copper', 0.5)],
    resale: rs(550, 0.55, 40), removalHours: 3, scrapRemovalHours: 0, partProcessingCostEUR: 25,
    fallbackHandlingCostEUR: 10, storageUnits: 3, uncertainty: 0.25,
  },
  drive_motor: {
    weightKg: 80, units: 1, materials: [kg('copper', 12), kg('aluminium', 25), kg('steel', 35)],
    resale: rs(1800, 0.45, 60), removalHours: 4, scrapRemovalHours: 1.5, partProcessingCostEUR: 60,
    fallbackHandlingCostEUR: 20, storageUnits: 4, uncertainty: 0.3,
  },
  hv_battery: {
    weightKg: 45, units: 1, materials: [kg('battery_nimh', 40)], resale: rs(450, 0.3, 60),
    removalHours: 2, scrapRemovalHours: 1.5, partProcessingCostEUR: 60, fallbackHandlingCostEUR: 30,
    storageUnits: 6, uncertainty: 0.4, chemistry: 'nimh',
  },
  catalytic_converter: {
    weightKg: 6, units: 1, materials: [kg('steel', 5), g('platinum', 1), g('palladium', 2), g('rhodium', 0.3)],
    resale: null, removalHours: 0.5, scrapRemovalHours: 0.5, partProcessingCostEUR: 0,
    fallbackHandlingCostEUR: 0, storageUnits: 1, uncertainty: 0.35,
  },
  exhaust: {
    weightKg: 18, units: 1, materials: [kg('steel', 16)], resale: rs(60, 0.3, 60), removalHours: 1,
    scrapRemovalHours: 0, partProcessingCostEUR: 5, fallbackHandlingCostEUR: 5, storageUnits: 3, uncertainty: 0.3,
  },
  battery_12v: {
    weightKg: 16, units: 1, materials: [kg('lead', 9)], resale: rs(35, 0.5, 20), removalHours: 0.2,
    scrapRemovalHours: 0.2, partProcessingCostEUR: 3, fallbackHandlingCostEUR: 0, storageUnits: 1, uncertainty: 0.3,
  },
  wiring: {
    weightKg: 22, units: 1, materials: [kg('copper', 9), kg('aluminium', 1)], resale: null, removalHours: 1,
    scrapRemovalHours: 1, partProcessingCostEUR: 0, fallbackHandlingCostEUR: 0, storageUnits: 2, uncertainty: 0.2,
  },
  ecu: {
    weightKg: 2, units: 3, materials: [kg('copper', 0.2), kg('aluminium', 0.6), g('gold', 0.15), g('silver', 0.6)],
    resale: rs(180, 0.45, 50), removalHours: 0.6, scrapRemovalHours: 0, partProcessingCostEUR: 10,
    fallbackHandlingCostEUR: 2, storageUnits: 1, uncertainty: 0.35,
  },
  wheels: {
    weightKg: 60, units: 4, materials: [kg('aluminium', 36)], resale: rs(320, 0.55, 35), removalHours: 0.8,
    scrapRemovalHours: 0, partProcessingCostEUR: 15, fallbackHandlingCostEUR: 8, storageUnits: 4, uncertainty: 0.2,
  },
  doors: {
    weightKg: 100, units: 4, materials: [kg('steel', 85), kg('aluminium', 2), kg('copper', 1.5)],
    resale: rs(280, 0.4, 70), removalHours: 1.6, scrapRemovalHours: 0, partProcessingCostEUR: 20,
    fallbackHandlingCostEUR: 10, storageUnits: 10, uncertainty: 0.3,
  },
  headlights: {
    weightKg: 8, units: 2, materials: [kg('aluminium', 0.5), kg('copper', 0.3)], resale: rs(260, 0.55, 40),
    removalHours: 0.5, scrapRemovalHours: 0, partProcessingCostEUR: 8, fallbackHandlingCostEUR: 2, storageUnits: 2,
    uncertainty: 0.25,
  },
  body_panels: {
    weightKg: 70, units: 1, materials: [kg('steel', 60), kg('aluminium', 5)], resale: rs(220, 0.35, 80),
    removalHours: 2, scrapRemovalHours: 0, partProcessingCostEUR: 20, fallbackHandlingCostEUR: 10, storageUnits: 12,
    uncertainty: 0.35,
  },
  interior: {
    weightKg: 70, units: 1, materials: [kg('steel', 25), kg('copper', 1.5)], resale: rs(200, 0.3, 90),
    removalHours: 2.5, scrapRemovalHours: 0, partProcessingCostEUR: 15, fallbackHandlingCostEUR: 10, storageUnits: 10,
    uncertainty: 0.35,
  },
};

function build(vehicleId: string, specs: Partial<Record<ComponentType, CompSpec>>): VehicleComponent[] {
  return (Object.keys(specs) as ComponentType[]).map((type) => {
    const s = { ...DEFAULTS[type], ...specs[type]! };
    return {
      id: `${vehicleId}:${type}`,
      vehicleId,
      type,
      category: COMPONENT_CATEGORY[type],
      units: s.units ?? 1,
      condition: s.condition,
      weightKg: s.weightKg ?? 0,
      materials: s.materials ?? [],
      resale: s.resale === undefined ? null : s.resale,
      removalHours: s.removalHours ?? 0,
      scrapRemovalHours: s.scrapRemovalHours ?? 0,
      partProcessingCostEUR: s.partProcessingCostEUR ?? 0,
      fallbackHandlingCostEUR: s.fallbackHandlingCostEUR ?? 0,
      storageUnits: s.storageUnits ?? 1,
      uncertainty: s.uncertainty ?? 0.3,
      hazardous: type === 'hv_battery' ? true : undefined,
      chemistry: s.chemistry,
    };
  });
}

const STD_RESIDUAL = { steelShare: 0.68, aluminiumShare: 0.05, copperShare: 0.006 };

export const DEMO_VEHICLES: Vehicle[] = [
  {
    id: 'veh-passat',
    profileKey: 'passat',
    vin: 'DEMVW3C2015PA0001',
    spec: {
      make: 'Volkswagen', model: 'Passat', modelYear: 2015, engine: '2.0 TDI 110 kW', fuelType: 'diesel',
      transmission: 'manual', bodyStyle: 'estate', curbWeightKg: 1520,
    },
    diagram: 'car',
    color: '#5B6B7F',
    residual: STD_RESIDUAL,
    components: build('veh-passat', {
      engine: { condition: 'good', weightKg: 160, resale: rs(1500, 0.6, 40) },
      transmission: { condition: 'good', resale: rs(520, 0.55, 40) },
      catalytic_converter: {
        condition: 'good', weightKg: 9, materials: [kg('steel', 8), g('platinum', 3.2), g('palladium', 0.9), g('rhodium', 0)],
      },
      exhaust: { condition: 'fair' },
      battery_12v: { condition: 'good' },
      wiring: { condition: 'good' },
      ecu: { condition: 'good', resale: rs(220, 0.5, 45) },
      wheels: { condition: 'good', resale: rs(340, 0.55, 30) },
      doors: { condition: 'fair' },
      headlights: { condition: 'good', resale: rs(300, 0.55, 35) },
      body_panels: { condition: 'fair' },
      interior: { condition: 'fair' },
    }),
    demo: {
      purposeKey: 'demo.purpose.passat',
      intendedOutcomeKey: 'strategy.hybrid',
      suggestedAskingPriceEUR: 650,
      recognitionConfidence: 0.94,
      defaultCountry: 'LV',
      defaultSupplierId: 'sup-private',
      mileageKm: 286000,
      uncertaintyKeys: ['unc.mileage', 'unc.dpf'],
      unverifiedFields: [],
    },
  },
  {
    id: 'veh-prius',
    profileKey: 'prius',
    vin: 'DEMTY3P2010PR0002',
    spec: {
      make: 'Toyota', model: 'Prius', modelYear: 2010, engine: '1.8 VVT-i Hybrid', fuelType: 'hybrid',
      transmission: 'automatic', bodyStyle: 'liftback', curbWeightKg: 1380,
    },
    diagram: 'hybrid',
    color: '#9AA5B1',
    residual: STD_RESIDUAL,
    components: build('veh-prius', {
      engine: { condition: 'fair', weightKg: 110, materials: [kg('aluminium', 50), kg('steel', 50), kg('copper', 1.5)], resale: rs(520, 0.45, 60) },
      transmission: { condition: 'fair', weightKg: 75, materials: [kg('aluminium', 25), kg('steel', 30), kg('copper', 8)], resale: rs(380, 0.35, 70) },
      hv_battery: { condition: 'fair', weightKg: 45, materials: [kg('battery_nimh', 40)], resale: rs(380, 0.25, 75), chemistry: 'nimh' },
      catalytic_converter: {
        condition: 'good', weightKg: 7, materials: [kg('steel', 6), g('platinum', 1.8), g('palladium', 7.5), g('rhodium', 1.3)],
      },
      exhaust: { condition: 'fair' },
      battery_12v: { condition: 'fair', weightKg: 12, materials: [kg('lead', 7)] },
      wiring: { condition: 'good', weightKg: 26, materials: [kg('copper', 11), kg('aluminium', 1)] },
      ecu: { condition: 'good', units: 4, resale: rs(160, 0.3, 70) },
      wheels: { condition: 'fair', resale: rs(180, 0.45, 45) },
      doors: { condition: 'fair', resale: rs(200, 0.3, 90) },
      headlights: { condition: 'fair', resale: rs(160, 0.4, 60) },
      body_panels: { condition: 'fair', resale: rs(160, 0.3, 90) },
      interior: { condition: 'fair', resale: rs(140, 0.25, 100) },
    }),
    demo: {
      purposeKey: 'demo.purpose.prius',
      intendedOutcomeKey: 'strategy.scrap',
      suggestedAskingPriceEUR: 180,
      recognitionConfidence: 0.96,
      defaultCountry: 'LV',
      defaultSupplierId: 'sup-private',
      mileageKm: 341000,
      uncertaintyKeys: ['unc.converter', 'unc.hvbattery'],
      unverifiedFields: [],
    },
  },
  {
    id: 'veh-bmw',
    profileKey: 'bmw320d',
    vin: 'DEMBW8F2017BM0003',
    spec: {
      make: 'BMW', model: '320d', modelYear: 2017, engine: '2.0 B47 140 kW', fuelType: 'diesel',
      transmission: 'automatic', bodyStyle: 'sedan', curbWeightKg: 1540,
    },
    diagram: 'car',
    color: '#1F3B5C',
    residual: STD_RESIDUAL,
    components: build('veh-bmw', {
      engine: { condition: 'excellent', weightKg: 165, resale: rs(2300, 0.65, 35) },
      transmission: { condition: 'excellent', weightKg: 80, materials: [kg('aluminium', 35), kg('steel', 40), kg('copper', 1)], resale: rs(1100, 0.6, 35) },
      catalytic_converter: {
        condition: 'good', weightKg: 9, materials: [kg('steel', 8), g('platinum', 3.5), g('palladium', 1.2), g('rhodium', 0.1)],
      },
      exhaust: { condition: 'good', resale: rs(140, 0.4, 50) },
      battery_12v: { condition: 'good', weightKg: 20, materials: [kg('lead', 11)], resale: rs(60, 0.55, 20) },
      wiring: { condition: 'good' },
      ecu: { condition: 'excellent', units: 4, resale: rs(380, 0.55, 40) },
      wheels: { condition: 'excellent', resale: rs(620, 0.6, 30) },
      doors: { condition: 'good', resale: rs(560, 0.5, 55) },
      headlights: { condition: 'excellent', resale: rs(780, 0.6, 30) },
      body_panels: { condition: 'good', resale: rs(520, 0.45, 60) },
      interior: { condition: 'excellent', resale: rs(720, 0.5, 60) },
    }),
    demo: {
      purposeKey: 'demo.purpose.bmw',
      intendedOutcomeKey: 'strategy.partout',
      suggestedAskingPriceEUR: 1850,
      recognitionConfidence: 0.91,
      defaultCountry: 'LV',
      defaultSupplierId: 'sup-northline',
      mileageKm: 164000,
      uncertaintyKeys: ['unc.software'],
      unverifiedFields: [],
    },
  },
  {
    id: 'veh-golf',
    profileKey: 'golf',
    vin: 'DEMVW1K2012GF0004',
    spec: {
      make: 'Volkswagen', model: 'Golf', modelYear: 2012, engine: '1.4 TSI 90 kW', fuelType: 'petrol',
      transmission: 'manual', bodyStyle: 'hatchback', curbWeightKg: 1270,
    },
    diagram: 'car',
    color: '#8C2F2F',
    residual: STD_RESIDUAL,
    components: build('veh-golf', {
      engine: { condition: 'nonfunctional', weightKg: 120, materials: [kg('aluminium', 30), kg('steel', 80), kg('copper', 1.5)], resale: rs(700, 0.5, 50) },
      transmission: { condition: 'fair', weightKg: 45, materials: [kg('aluminium', 18), kg('steel', 25), kg('copper', 0.4)], resale: rs(260, 0.45, 50) },
      catalytic_converter: {
        condition: 'fair', weightKg: 6, materials: [kg('steel', 5), g('platinum', 0.1), g('palladium', 1.6), g('rhodium', 0.25)],
      },
      exhaust: { condition: 'damaged' },
      battery_12v: { condition: 'fair', resale: rs(25, 0.4, 25) },
      wiring: { condition: 'good', weightKg: 18, materials: [kg('copper', 7), kg('aluminium', 0.8)] },
      ecu: { condition: 'fair', resale: rs(90, 0.4, 60) },
      wheels: { condition: 'fair', weightKg: 48, materials: [kg('steel', 36)], resale: rs(90, 0.45, 50) },
      doors: { condition: 'fair', resale: rs(160, 0.35, 90) },
      headlights: { condition: 'fair', resale: rs(110, 0.45, 50) },
      body_panels: { condition: 'damaged' },
      interior: { condition: 'fair', resale: rs(110, 0.25, 110) },
    }),
    demo: {
      purposeKey: 'demo.purpose.golf',
      intendedOutcomeKey: 'strategy.scrap',
      suggestedAskingPriceEUR: 90,
      recognitionConfidence: 0.95,
      defaultCountry: 'LV',
      defaultSupplierId: 'sup-private',
      mileageKm: 312000,
      uncertaintyKeys: ['unc.engine_fault'],
      unverifiedFields: [],
    },
  },
  {
    id: 'veh-tesla',
    profileKey: 'tesla3',
    vin: 'DEMTS5Y2020TM0005',
    spec: {
      make: 'Tesla', model: 'Model 3', modelYear: 2020, engine: 'Single motor RWD', fuelType: 'electric',
      transmission: 'automatic', bodyStyle: 'sedan', curbWeightKg: 1750,
    },
    diagram: 'ev',
    color: '#D9DEE4',
    residual: { steelShare: 0.6, aluminiumShare: 0.12, copperShare: 0.008 },
    components: build('veh-tesla', {
      hv_battery: {
        condition: 'unverified', weightKg: 480, materials: [kg('battery_nmc', 440), kg('aluminium', 30), kg('copper', 6)],
        resale: rs(6500, 0.35, 90), removalHours: 6, scrapRemovalHours: 5, partProcessingCostEUR: 250,
        fallbackHandlingCostEUR: 150, storageUnits: 20, uncertainty: 0.5, chemistry: 'nmc',
      },
      drive_motor: { condition: 'good', weightKg: 90, resale: rs(2600, 0.5, 50) },
      battery_12v: { condition: 'good', resale: rs(40, 0.5, 20) },
      wiring: { condition: 'good', weightKg: 30, materials: [kg('copper', 14), kg('aluminium', 2)] },
      ecu: { condition: 'unverified', units: 5, resale: rs(700, 0.45, 60) },
      wheels: { condition: 'good', resale: rs(1100, 0.6, 30) },
      doors: { condition: 'good', resale: rs(800, 0.45, 60) },
      headlights: { condition: 'excellent', resale: rs(1100, 0.6, 35) },
      body_panels: { condition: 'good', materials: [kg('steel', 40), kg('aluminium', 20)], resale: rs(700, 0.4, 70) },
      interior: { condition: 'good', resale: rs(900, 0.45, 60) },
    }),
    demo: {
      purposeKey: 'demo.purpose.tesla',
      intendedOutcomeKey: 'decision.inspection',
      suggestedAskingPriceEUR: 950,
      recognitionConfidence: 0.97,
      defaultCountry: 'LV',
      defaultSupplierId: 'sup-northline',
      mileageKm: 121000,
      uncertaintyKeys: ['unc.hv_soh', 'unc.hv_safety'],
      unverifiedFields: [],
    },
  },
  {
    id: 'veh-sprinter',
    profileKey: 'sprinter',
    vin: 'DEMMB9S2016SP0006',
    spec: {
      make: 'Mercedes-Benz', model: 'Sprinter 316 CDI', modelYear: 2016, engine: '2.1 OM651 120 kW', fuelType: 'diesel',
      transmission: 'manual', bodyStyle: 'van', curbWeightKg: 2150,
    },
    diagram: 'van',
    color: '#E8ECEF',
    residual: STD_RESIDUAL,
    components: build('veh-sprinter', {
      engine: { condition: 'good', weightKg: 200, materials: [kg('aluminium', 50), kg('steel', 140), kg('copper', 2.5)], resale: rs(2100, 0.6, 35), removalHours: 5.5 },
      transmission: { condition: 'good', weightKg: 75, materials: [kg('aluminium', 25), kg('steel', 45), kg('copper', 0.6)], resale: rs(850, 0.6, 35) },
      catalytic_converter: {
        condition: 'good', weightKg: 10, materials: [kg('steel', 9), g('platinum', 3.8), g('palladium', 1.0), g('rhodium', 0)],
      },
      exhaust: { condition: 'fair', weightKg: 25, materials: [kg('steel', 22)] },
      battery_12v: { condition: 'good', weightKg: 25, materials: [kg('lead', 14)], resale: rs(70, 0.55, 20) },
      wiring: { condition: 'good', weightKg: 30, materials: [kg('copper', 12), kg('aluminium', 1)] },
      ecu: { condition: 'good', resale: rs(260, 0.5, 45) },
      wheels: { condition: 'good', weightKg: 80, materials: [kg('steel', 55)], resale: rs(260, 0.55, 30) },
      doors: { condition: 'good', weightKg: 140, materials: [kg('steel', 120), kg('aluminium', 2), kg('copper', 2)], resale: rs(780, 0.5, 45) },
      headlights: { condition: 'good', resale: rs(320, 0.6, 30) },
      body_panels: { condition: 'fair', weightKg: 110, materials: [kg('steel', 95), kg('aluminium', 4)], resale: rs(420, 0.4, 70) },
      interior: { condition: 'fair', resale: rs(160, 0.3, 100) },
    }),
    demo: {
      purposeKey: 'demo.purpose.sprinter',
      intendedOutcomeKey: 'strategy.hybrid_or_partout',
      suggestedAskingPriceEUR: 1100,
      recognitionConfidence: 0.92,
      defaultCountry: 'LT',
      defaultSupplierId: 'sup-nemunas',
      mileageKm: 398000,
      uncertaintyKeys: ['unc.mileage'],
      unverifiedFields: [],
    },
  },
  {
    id: 'veh-damaged',
    profileKey: 'octavia_damaged',
    vin: 'DEMSK5E2014KC0007',
    spec: {
      make: 'Škoda', model: 'Octavia', modelYear: 2014, engine: '1.6 TDI 77 kW', fuelType: 'diesel',
      transmission: 'manual', bodyStyle: 'liftback', curbWeightKg: 1330,
    },
    diagram: 'car',
    color: '#3E5E4A',
    damage: 'severe',
    residual: STD_RESIDUAL,
    components: build('veh-damaged', {
      engine: { condition: 'damaged', weightKg: 145, resale: rs(1000, 0.55, 45) },
      transmission: { condition: 'unverified', resale: rs(650, 0.5, 45) },
      catalytic_converter: {
        condition: 'unverified', weightKg: 8, materials: [kg('steel', 7), g('platinum', 2.6), g('palladium', 0.8), g('rhodium', 0)],
      },
      exhaust: { condition: 'damaged' },
      battery_12v: { condition: 'damaged' },
      wiring: { condition: 'unverified' },
      ecu: { condition: 'unverified', resale: rs(180, 0.45, 50) },
      wheels: { condition: 'fair', resale: rs(260, 0.5, 40) },
      doors: { condition: 'damaged', resale: rs(260, 0.4, 70) },
      headlights: { condition: 'damaged', resale: rs(240, 0.55, 40) },
      body_panels: { condition: 'damaged' },
      interior: { condition: 'unverified', resale: rs(180, 0.3, 90) },
    }),
    demo: {
      purposeKey: 'demo.purpose.damaged',
      intendedOutcomeKey: 'decision.inspection_or_reject',
      suggestedAskingPriceEUR: 70,
      recognitionConfidence: 0.62,
      defaultCountry: 'LV',
      defaultSupplierId: 'sup-nemunas',
      mileageKm: 0,
      uncertaintyKeys: ['unc.hidden_damage', 'unc.airbags', 'unc.mileage_unknown'],
      unverifiedFields: ['engine', 'transmission'],
    },
  },
  {
    id: 'veh-incomplete',
    profileKey: 'astra_incomplete',
    vin: 'DEMPL4J2011AS0008',
    spec: {
      make: 'Opel', model: 'Astra', modelYear: 2011, engine: '1.7 CDTI 92 kW', fuelType: 'diesel',
      transmission: 'manual', bodyStyle: 'hatchback', curbWeightKg: 1390,
    },
    diagram: 'car',
    color: '#6E6A5E',
    damage: 'stripped',
    residual: STD_RESIDUAL,
    components: build('veh-incomplete', {
      engine: { condition: 'missing', resale: rs(800, 0.5, 50) },
      transmission: { condition: 'fair', resale: rs(300, 0.45, 50) },
      catalytic_converter: {
        condition: 'missing', weightKg: 8, materials: [kg('steel', 7), g('platinum', 2.4), g('palladium', 0.6), g('rhodium', 0)],
      },
      exhaust: { condition: 'missing' },
      battery_12v: { condition: 'missing' },
      wiring: { condition: 'fair' },
      ecu: { condition: 'missing' },
      wheels: { condition: 'missing' },
      doors: { condition: 'fair', resale: rs(180, 0.35, 90) },
      headlights: { condition: 'missing' },
      body_panels: { condition: 'fair', resale: rs(150, 0.3, 90) },
      interior: { condition: 'fair', resale: rs(120, 0.25, 110) },
    }),
    demo: {
      purposeKey: 'demo.purpose.incomplete',
      intendedOutcomeKey: 'decision.negotiate_or_reject',
      suggestedAskingPriceEUR: 55,
      recognitionConfidence: 0.78,
      defaultCountry: 'LV',
      defaultSupplierId: 'sup-private',
      mileageKm: 0,
      uncertaintyKeys: ['unc.stripped'],
      unverifiedFields: [],
    },
  },
];

export function getDemoVehicle(profileKey: string): Vehicle | undefined {
  return DEMO_VEHICLES.find((v) => v.profileKey === profileKey);
}

export function findVehicleByVin(vin: string): Vehicle | undefined {
  const norm = vin.trim().toUpperCase();
  return DEMO_VEHICLES.find((v) => v.vin === norm);
}
