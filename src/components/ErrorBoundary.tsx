import React from 'react';
import { RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected application error' };
  }

  componentDidCatch(error: Error) {
    console.error('Arab Street UI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#031E19] text-[#F8F2E4] flex items-center justify-center p-6 text-center">
          <div className="max-w-md space-y-4 rounded-3xl p-8 border border-[#D4AF5A]/40 bg-[#073D33]">
            <h1 className="font-display text-2xl text-[#F0D58C] uppercase tracking-wider">
              Something Went Wrong
            </h1>
            <p className="text-sm text-[#E9DFC8]/80">
              We encountered a display error. Your saved orders and customer records remain safe.
            </p>
            <p className="text-xs font-mono text-[#C8BEAA] bg-black/25 p-2 rounded-lg break-words">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#D4AF5A] text-[#031E19] font-bold text-xs uppercase tracking-widest cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" /> Reload Website
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
