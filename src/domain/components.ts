import type { ComponentCategory, ComponentCondition, ComponentType, PresenceStatus } from '../types/domain';

export const COMPONENT_CATEGORY: Record<ComponentType, ComponentCategory> = {
  engine: 'drivetrain',
  transmission: 'drivetrain',
  drive_motor: 'drivetrain',
  catalytic_converter: 'emissions',
  exhaust: 'emissions',
  battery_12v: 'electrical',
  hv_battery: 'electrical',
  wiring: 'electrical',
  ecu: 'electrical',
  wheels: 'chassis',
  doors: 'body',
  headlights: 'body',
  body_panels: 'body',
  interior: 'interior',
};

export const COMPONENT_ORDER: ComponentType[] = [
  'engine',
  'transmission',
  'drive_motor',
  'hv_battery',
  'catalytic_converter',
  'exhaust',
  'battery_12v',
  'wiring',
  'ecu',
  'wheels',
  'doors',
  'headlights',
  'body_panels',
  'interior',
];

export function presenceOf(condition: ComponentCondition): PresenceStatus {
  if (condition === 'missing') return 'missing';
  if (condition === 'unverified') return 'unknown';
  return 'present';
}

/** Conditions where a part can still be offered for reuse. */
export function isResaleCondition(condition: ComponentCondition): boolean {
  return condition !== 'missing' && condition !== 'nonfunctional';
}
