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
    return {
      hasError: true,
      message: error.message || 'Something went wrong. Please refresh the app.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-light-surface text-light-on-surface p-6">
          <div className="max-w-md w-full rounded-[24px] bg-light-surface-container-lowest border border-light-outline-variant p-6 flex flex-col gap-3">
            <h1 className="font-headline text-[22px] font-bold">SwarRiyaz encountered an error</h1>
            <p className="text-[14px] text-light-on-surface-variant break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-2 min-h-[44px] px-5 rounded-full bg-light-primary text-light-on-primary text-[14px] font-semibold cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
