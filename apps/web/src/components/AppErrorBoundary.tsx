import React from 'react';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
  onRetry?: () => void;
  resetKey?: string;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  retryKey: number;
}

/** Keeps a render failure inside the view and offers a clean remount without exposing error details. */
export class AppErrorBoundary extends React.Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { hasError: false, retryKey: 0 };

  static getDerivedStateFromError(): Partial<AppErrorBoundaryState> {
    return { hasError: true };
  }

  componentDidUpdate(previousProps: AppErrorBoundaryProps, previousState: AppErrorBoundaryState) {
    // Healthy navigation preserves the view, including an active Chat stream.
    // Only navigation away from an existing error fallback starts a fresh view.
    if (this.state.hasError && previousState.hasError && previousProps.resetKey !== this.props.resetKey) {
      this.setState(state => ({ hasError: false, retryKey: state.retryKey + 1 }));
    }
  }

  private handleRetry = () => {
    this.props.onRetry?.();
    this.setState(state => ({ hasError: false, retryKey: state.retryKey + 1 }));
  };

  render() {
    if (this.state.hasError) {
      return (
        <main role="alert" aria-live="assertive" className="g-route-notice">
          <h1>This view could not be displayed</h1>
          <p>Your saved work is unchanged. Try loading this view again.</p>
          <button type="button" onClick={this.handleRetry}>Try again</button>
        </main>
      );
    }

    return <React.Fragment key={this.state.retryKey}>{this.props.children}</React.Fragment>;
  }
}
