"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

/**
 * Contains a crash to one part of the page (a 3D scene, the intro) so the
 * rest keeps working. `fallback` gets a retry function that remounts the part.
 */
export class ErrorBoundary extends Component<
  { children: ReactNode; fallback: (retry: () => void) => ReactNode; onError?: (error: unknown) => void },
  { failed: boolean; attempt: number }
> {
  state = { failed: false, attempt: 0 };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error("[bhautiki] a part of the page failed and was replaced:", error, info.componentStack);
    this.props.onError?.(error);
  }

  retry = () => this.setState((s) => ({ failed: false, attempt: s.attempt + 1 }));

  render() {
    if (this.state.failed) return this.props.fallback(this.retry);
    // A new key on retry remounts the children from scratch
    return <ErrorBoundaryKey key={this.state.attempt}>{this.props.children}</ErrorBoundaryKey>;
  }
}

function ErrorBoundaryKey({ children }: { children: ReactNode }) {
  return children;
}
