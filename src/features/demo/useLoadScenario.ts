import { useNavigate } from 'react-router-dom';
import { getDemoVehicle } from '../../data/demo-vehicles';
import { useValuations } from '../../store/valuations';
import { useLiveSnapshot } from '../../store/market';
import { useUI } from '../../store/ui';
import { useI18n } from '../../i18n/useI18n';
import { newValuation } from '../../services/valuation-engine/valuation-factory';
import { uid } from '../../utils/random';

/** Creates a draft valuation for a demo profile and opens the inspection. */
export function useLoadScenario() {
  const add = useValuations((s) => s.add);
  const market = useLiveSnapshot();
  const navigate = useNavigate();
  const toast = useUI((s) => s.toast);
  const setCtx = useUI((s) => s.setCopilotContext);
  const { t } = useI18n();
  return (profileKey: string) => {
    const vehicle = getDemoVehicle(profileKey);
    if (!vehicle) return;
    const v = newValuation(vehicle, market, { id: uid('val'), now: new Date(), method: 'demo' });
    add(v);
    setCtx(v.id);
    toast(t('toast.demoLoaded'), 'info');
    navigate(`/valuations/${v.id}/inspection`);
  };
}
