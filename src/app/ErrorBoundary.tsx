import { Component, type ReactNode } from 'react';
import { translate } from '../i18n';
import { usePrefs } from '../store/prefs';

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error('ScrapIQ error', error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    const lang = usePrefs.getState().language;
    return (
      <div className="min-h-full flex items-center justify-center p-6">
        <div className="card card-pad max-w-sm text-center space-y-3">
          <h1 className="font-semibold">{translate(lang, 'err.title')}</h1>
          <p className="text-sm text-muted">{translate(lang, 'err.text')}</p>
          <button className="h-10 px-4 rounded-xl bg-accent text-onaccent font-medium" onClick={() => location.reload()}>
            {translate(lang, 'err.reload')}
          </button>
        </div>
      </div>
    );
  }
}
