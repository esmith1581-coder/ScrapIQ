import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '../components/ui';
import { useI18n } from '../i18n/useI18n';

export function NotFound() {
  const { t } = useI18n();
  return (
    <EmptyState
      icon={<Compass size={22} />}
      text={t('err.notFound')}
      action={
        <Link to="/" className="text-accent text-sm font-medium">
          {t('err.home')}
        </Link>
      }
    />
  );
}
