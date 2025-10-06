import * as React from 'react';

interface ErrorBoundaryProps {
  fallback: React.ReactNode;
  // Made children optional to resolve a 'Property 'children' is missing' error when the component is used without children.
  children?: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  // FIX: Replaced the constructor with modern class property syntax for state initialization. This resolves compilation errors related to accessing `this.state` and `this.props`.
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(_error: Error): ErrorBoundaryState {
    // Update state so the next render will show the fallback UI.
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // Log the error to the console for debugging purposes.
    // In a production app, you might send this to an error reporting service.
    console.error("Uncaught error in component:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      // Render the custom fallback UI if an error has occurred.
      return this.props.fallback;
    }

    // A component must not return undefined from render.
    // If no children are provided, return null instead.
    return this.props.children ?? null;
  }
}

export default ErrorBoundary;