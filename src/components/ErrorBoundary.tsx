import { Component, createRef, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

type Language = 'en' | 'ko';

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

  private getMessages(lang: Language) {
    if (lang === 'en') {
      return {
        title: 'Something went wrong',
        desc: 'An unexpected error occurred. Please refresh the page.',
        retry: 'Try again',
      };
    }
    return {
      title: '문제가 발생했습니다',
      desc: '예기치 않은 오류가 발생했습니다. 페이지를 새로고침해 주세요.',
      retry: '다시 시도',
    };
  }

  private getLang(): Language {
    return document.documentElement.lang === 'en' ? 'en' : 'ko';
  }

  render() {
    if (this.state.hasError) {
      const lang = this.getLang();
      const { title, desc, retry } = this.getMessages(lang);
      return (
        <main className="glass-panel state-card state-card--error">
          <div ref={this.alertRef} className="state-card-alert" role="alert" tabIndex={-1}>
            <h1 className="state-title">{title}</h1>
            <div className="state-desc">{desc}</div>
            <button type="button" className="glass-btn-primary" onClick={() => window.location.reload()}>
              {retry}
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
