import React from "react";
import { CheckCircle2, Info, AlertCircle, X } from "lucide-react";
import { ToastMessage } from "../types/memory";

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 md:bottom-6 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)]"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.variant === "success"
            ? CheckCircle2
            : toast.variant === "error"
            ? AlertCircle
            : Info;
        const iconColor =
          toast.variant === "success"
            ? "text-[#6B785F]"
            : toast.variant === "error"
            ? "text-[#B44A2D]"
            : "text-[#C66B43]";

        return (
          <div
            key={toast.id}
            className="flex items-start gap-3 bg-white border border-[#E9D9C7] rounded-xl px-4 py-3.5 shadow-[0_8px_24px_rgba(41,34,30,0.08)]"
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#29221E] leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-[#82776E] mt-0.5 leading-relaxed">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="text-[#82776E] hover:text-[#29221E] transition-colors shrink-0 p-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
