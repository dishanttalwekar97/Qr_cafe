import React from 'react';

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Application render failed:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--bg-base)] px-4 py-10 text-[var(--text-primary)]">
          <div className="mx-auto max-w-2xl rounded-2xl border border-[var(--danger)] bg-[var(--bg-card)] p-6 shadow-[0_8px_30px_rgba(58,42,29,0.08)]">
            <h1 className="text-2xl font-semibold">Something went wrong</h1>
            <p className="mt-3 text-sm text-[var(--text-muted)]">
              The app hit a runtime error while rendering this page.
            </p>
            <pre className="mt-4 overflow-x-auto rounded-xl bg-[#1f1a16] p-4 text-sm text-[#fffaf5]">
              {this.state.error?.message || 'Unknown error'}
            </pre>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default AppErrorBoundary;
