import { Component, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Catches rendering errors thrown inside the log table so a bad row can't
 * blank the whole app — the header and upload controls stay usable, and the
 * fallback offers a "Try Again" that simply re-renders the children.
 * (Error boundaries must be class components — React has no hook equivalent.)
 */
class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    console.error(
      '[error-boundary] caught error:',
      error,
      info.componentStack,
    );
  }

  reset = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return (
        <div className="lv-error-fallback">
          <div className="lv-error-fallback-title">
            An error occurred while rendering the log table.
          </div>
          <div className="lv-error-fallback-detail">
            {this.state.error.message}
          </div>
          <button className="lv-btn lv-btn-primary" onClick={this.reset}>
            Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
