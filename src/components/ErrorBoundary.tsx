import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'حدث خطأ غير متوقع في التطبيق.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('New Shoes ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#F3F6FC] dark:bg-zinc-950 flex items-center justify-center p-6 text-[#0F172A] dark:text-zinc-100"
        >
          <div className="max-w-md w-full glass-card rounded-2xl p-8 text-center space-y-5">
            <div className="w-12 h-12 rounded-full bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold font-display">تعذر تحميل الصفحة</h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                حدث خطأ غير متوقع أثناء الاتصال بالبيانات. يمكنك إعادة تحميل المتجر للمتابعة.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-brown-cta text-white dark:text-[#0B101B] text-sm font-medium rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>إعادة تحميل المتجر</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
