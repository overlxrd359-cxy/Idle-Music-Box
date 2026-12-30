import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: "",
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "渲染层发生未知异常",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Uncaught React render error:", error, info.componentStack);
  }

  handleRecover = () => {
    this.setState({ hasError: false, errorMessage: "" });
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#060913] px-6 text-center text-white">
        <div className="max-w-md space-y-4 rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl">
          <h1 className="text-base font-bold text-white">界面遇到意外异常</h1>
          <p className="text-xs leading-relaxed text-white/60">
            后台音频播放不受影响，可尝试恢复或重载窗口。
          </p>
          {this.state.errorMessage && (
            <pre className="max-h-28 overflow-auto rounded-lg bg-black/40 p-3 text-left text-[11px] text-rose-200/90">
              {this.state.errorMessage}
            </pre>
          )}
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleRecover}
              className="cursor-pointer rounded-lg bg-white/12 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              尝试恢复
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="cursor-pointer rounded-lg bg-white px-4 py-2 text-xs font-bold text-slate-950 transition hover:opacity-90"
            >
              重新加载
            </button>
          </div>
        </div>
      </div>
    );
  }
}
