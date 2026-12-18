import { HashRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { HomePage } from '../features/dashboard/HomePage';
import { ValuationsPage } from '../features/valuation/ValuationsPage';
import { NewValuationPage } from '../features/identification/NewValuationPage';
import { ValuationWorkspace } from '../features/valuation/ValuationWorkspace';
import { MarketsPage } from '../features/markets/MarketsPage';
import { TransactionsPage } from '../features/transactions/TransactionsPage';
import { TransactionDetailPage } from '../features/transactions/TransactionDetailPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { NotFound } from './NotFound';
import { ErrorBoundary } from './ErrorBoundary';

export function App() {
  return (
    <ErrorBoundary>
      <HashRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<HomePage />} />
            <Route path="valuations" element={<ValuationsPage />} />
            <Route path="valuations/new" element={<NewValuationPage />} />
            <Route path="valuations/:id" element={<ValuationWorkspace />} />
            <Route path="valuations/:id/:tab" element={<ValuationWorkspace />} />
            <Route path="markets" element={<MarketsPage />} />
            <Route path="transactions" element={<TransactionsPage />} />
            <Route path="transactions/:id" element={<TransactionDetailPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="settings/:tab" element={<SettingsPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </HashRouter>
    </ErrorBoundary>
  );
}
