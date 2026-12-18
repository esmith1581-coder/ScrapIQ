import { useMemo } from 'react';
import type { ScenarioOverrides, Valuation } from '../../types/domain';
import { useValuations } from '../../store/valuations';
import { useLiveContext } from '../../store/settings';
import { useTransactions } from '../../store/transactions';
import { getDemoVehicle } from '../../data/demo-vehicles';
import { runValuation } from '../../services/valuation-engine';
import { inputForValuation } from '../../services/valuation-engine/build-input';

export function useValuationData(id: string | null | undefined, extraOverrides?: ScenarioOverrides) {
  const valuation = useValuations((s) => s.valuations.find((v) => v.id === id) ?? null);
  const live = useLiveContext();
  const txs = useTransactions((s) => s.transactions);
  return useMemo(() => {
    if (!valuation) return null;
    const vehicle = getDemoVehicle(valuation.vehicleProfileKey);
    if (!vehicle) return null;
    const input = inputForValuation(valuation, vehicle, live, extraOverrides);
    const result = runValuation(input);
    const linkedTx = txs.filter((t) => t.valuationId === valuation.id);
    const readOnly = linkedTx.some((t) => t.status === 'accepted');
    return { valuation, vehicle: input.vehicle, baseVehicle: vehicle, input, result, live, readOnly, linkedTx };
  }, [valuation, live, extraOverrides, txs]);
}

export type ValuationData = NonNullable<ReturnType<typeof useValuationData>>;

/** Lightweight summary for lists (memoised per valuation object). */
type Live = ReturnType<typeof useLiveContext>;
const cache = new WeakMap<Valuation, { live: Live | null; r: ReturnType<typeof runValuation> }>();
export function summarize(v: Valuation, live: Live) {
  const hit = cache.get(v);
  // Frozen valuations do not depend on live settings
  const liveKey = v.frozenAssumptions ? null : live;
  if (hit && (hit.live === liveKey || (hit.live && liveKey && hit.live.rules === liveKey.rules && hit.live.countries === liveKey.countries && hit.live.suppliers === liveKey.suppliers))) return hit.r;
  const vehicle = getDemoVehicle(v.vehicleProfileKey);
  if (!vehicle) return null;
  const r = runValuation(inputForValuation(v, vehicle, live));
  cache.set(v, { live: liveKey, r });
  return r;
}
