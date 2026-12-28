import { Component, createRef, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/** 렌더링 오류 시 백지 화면 대신 복구 안내를 표시한다. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };
  private alertRef = createRef<HTMLDivElement>();

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidMount(): void {
    this.focusAlert();
  }

  componentDidUpdate(_prevProps: ErrorBoundaryProps, prevState: ErrorBoundaryState): void {
    if (this.state.hasError && !prevState.hasError) {
      this.focusAlert();
    }
  }

  componentDidCatch(error: Error): void {
    console.error(error);
  }

  private focusAlert(): void {
    if (this.state.hasError) {
      this.alertRef.current?.focus({ preventScroll: true });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="glass-panel state-card" style={{ margin: '15vh auto', maxWidth: 420 }}>
          <div ref={this.alertRef} className="state-card-alert" role="alert" tabIndex={-1}>
            <h1 className="state-title">화면을 표시하지 못했습니다</h1>
            <div className="state-desc">일시적인 오류가 발생했습니다. 다시 시도해 주세요.</div>
            <button type="button" className="glass-btn-primary" onClick={() => window.location.reload()}>
              새로고침
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
