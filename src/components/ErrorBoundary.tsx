import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = 'Something went wrong while connecting to the storefront.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed?.error) {
        if (String(parsed.error).includes('Quota exceeded')) {
          readable =
            'Daily database quota reached. Access will reset automatically at midnight Pacific.';
        } else if (String(parsed.error).includes('Missing or insufficient permissions')) {
          readable = 'You do not have permission for that operation.';
        } else {
          readable = String(parsed.error);
        }
      }
    } catch {
      if (error?.message) {
        readable = error.message;
      }
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0b0b0a] text-[#f2e8d4] flex items-center justify-center px-6">
          <div className="max-w-md w-full bg-[#12100d] border border-[#403522] p-7 rounded-sm space-y-4 text-center">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#c6a15b]">
              BERBIECLOSET
            </p>
            <h1 className="font-serif text-2xl text-[#f2e8d4]">
              Unable to complete request
            </h1>
            <p className="text-xs text-[#b3a17f] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="bc-button bc-button-dark justify-center w-full"
            >
              Reload Storefront
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
