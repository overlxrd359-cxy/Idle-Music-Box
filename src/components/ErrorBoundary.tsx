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
        <div className="max-w-md space-y-4 rounded-3xl border border-white/12 bg-white/5 p-7 backdrop-blur-xl">
          <div className="text-xs font-bold tracking-widest text-rose-300 uppercase">
            UI Render Recovery
          </div>
          <h1 className="text-lg font-bold text-white">界面遇到意外异常</h1>
          <p className="text-xs leading-relaxed text-white/65">
            Rust 后台音频核心不受影响。你可以尝试直接恢复界面或重新加载窗口。
          </p>
          {this.state.errorMessage && (
            <pre className="max-h-28 overflow-auto rounded-xl bg-black/40 p-3 text-left text-[11px] text-rose-200/90">
              {this.state.errorMessage}
            </pre>
          )}
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={this.handleRecover}
              className="cursor-pointer rounded-xl bg-white/12 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              尝试恢复界面
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="cursor-pointer rounded-xl bg-teal-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-teal-300"
            >
              重新加载窗口
            </button>
          </div>
        </div>
      </div>
    );
  }
}
