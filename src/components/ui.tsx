import React, { useEffect, useId, useRef } from 'react';
import { X, Info, ChevronDown, ChevronUp } from 'lucide-react';
import { QuietExplanation } from '../types/supply';

export type PillTone = 'healthy' | 'warning' | 'critical' | 'info' | 'neutral';

const PILL_STYLES: Record<
  PillTone,
  { bg: string; text: string; border: string; dot: string }
> = {
  healthy: {
    bg: 'bg-[#E6F0E9]',
    text: 'text-[#24543F]',
    border: 'border-[#C9DED0]',
    dot: 'bg-[#477B61]',
  },
  warning: {
    bg: 'bg-[#FDF5E7]',
    text: 'text-[#7A4F0C]',
    border: 'border-[#E9B96E]/60',
    dot: 'bg-[#C48B2E]',
  },
  critical: {
    bg: 'bg-[#FBEDED]',
    text: 'text-[#8C2F2F]',
    border: 'border-[#D97777]/55',
    dot: 'bg-[#C85656]',
  },
  info: {
    bg: 'bg-[#DCECEB]',
    text: 'text-[#24543F]',
    border: 'border-[#B9D2C0]',
    dot: 'bg-[#477B61]',
  },
  neutral: {
    bg: 'bg-[#F3F6F3]',
    text: 'text-[#53655B]',
    border: 'border-[#E3EAE4]',
    dot: 'bg-[#7A8D82]',
  },
};

export const StatusPill: React.FC<{
  tone: PillTone;
  label: string;
  showDot?: boolean;
}> = ({ tone, label, showDot = true }) => {
  const s = PILL_STYLES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${s.bg} ${s.text} ${s.border}`}
    >
      {showDot && (
        <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden="true" />
      )}
      {label}
    </span>
  );
};

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`rounded-xl border border-[#E3EAE4] bg-white shadow-[0_1px_2px_rgba(36,84,63,0.04)] ${className}`}
  >
    {children}
  </div>
);

export const QuietInsightPanel: React.FC<{
  explanation: QuietExplanation;
  defaultOpen?: boolean;
}> = ({ explanation, defaultOpen = false }) => {
  const [open, setOpen] = React.useState(defaultOpen);
  const panelId = useId();

  return (
    <div className="rounded-lg border border-[#E3EAE4] bg-[#F7FAF7]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-3.5 py-2 text-left text-xs font-medium text-[#24543F] hover:bg-[#EDF4EF] rounded-lg transition-colors"
      >
        <span className="inline-flex items-center gap-1.5">
          <Info className="h-3.5 w-3.5 text-[#477B61]" aria-hidden="true" />
          Why we recommend this
        </span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5 text-[#53655B]" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-[#53655B]" aria-hidden="true" />
        )}
      </button>
      {open && (
        <div
          id={panelId}
          className="grid gap-2.5 border-t border-[#E3EAE4] px-3.5 py-3 text-xs text-[#293B32] sm:grid-cols-2"
        >
          <div>
            <p className="font-medium text-[#53655B]">What we noticed</p>
            <p className="mt-0.5 leading-relaxed">{explanation.identified}</p>
          </div>
          <div>
            <p className="font-medium text-[#53655B]">Why it matters</p>
            <p className="mt-0.5 leading-relaxed">{explanation.whyItMatters}</p>
          </div>
          <div>
            <p className="font-medium text-[#53655B]">What you can do</p>
            <p className="mt-0.5 leading-relaxed">{explanation.whatUserCanDo}</p>
          </div>
          <div>
            <p className="font-medium text-[#53655B]">If no action is taken</p>
            <p className="mt-0.5 leading-relaxed">{explanation.ifNoAction}</p>
          </div>
        </div>
      )}
    </div>
  );
};

function useDialogFocusTrap(
  open: boolean,
  containerRef: React.RefObject<HTMLDivElement | null>,
  onClose: () => void
) {
  useEffect(() => {
    if (!open) return;
    const previousActive = document.activeElement as HTMLElement | null;
    const container = containerRef.current;

    const getFocusable = (): HTMLElement[] => {
      if (!container) return [];
      return Array.from(
        container.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );
    };

    const focusTimer = window.setTimeout(() => {
      const items = getFocusable();
      if (items.length > 0) {
        items[0].focus();
      } else {
        container?.focus();
      }
    }, 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === 'Tab') {
        const items = getFocusable();
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      if (previousActive && typeof previousActive.focus === 'function') {
        previousActive.focus();
      }
    };
  }, [open, containerRef, onClose]);
}

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, onClose, title, subtitle, children, maxWidthClass = 'max-w-lg' }) => {
  const titleId = useId();
  const subtitleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(open, dialogRef, onClose);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24543F]/20 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={subtitle ? subtitleId : undefined}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-xl border border-[#E3EAE4] bg-white shadow-lg`}
      >
        <div className="flex items-start justify-between border-b border-[#E3EAE4] px-6 py-4">
          <div>
            <h2 id={titleId} className="text-base font-semibold text-[#293B32]">
              {title}
            </h2>
            {subtitle && (
              <p id={subtitleId} className="mt-0.5 text-sm text-[#53655B]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#53655B] hover:bg-[#F7FAF7] hover:text-[#293B32]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
};

export const SlideDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, children }) => {
  const titleId = useId();
  const subtitleId = useId();
  const drawerRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(open, drawerRef, onClose);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#24543F]/20"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={subtitle ? subtitleId : undefined}
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        ref={drawerRef}
        tabIndex={-1}
        className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-[#E3EAE4] bg-white shadow-xl"
      >
        <div className="flex items-start justify-between border-b border-[#E3EAE4] px-6 py-5">
          <div>
            <h2 id={titleId} className="text-lg font-semibold text-[#293B32]">
              {title}
            </h2>
            {subtitle && (
              <p id={subtitleId} className="mt-0.5 text-sm text-[#53655B]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="rounded-lg p-1.5 text-[#53655B] hover:bg-[#F7FAF7] hover:text-[#293B32]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
};

export const CareIllustration: React.FC<{ className?: string }> = ({
  className = 'h-16 w-16',
}) => (
  <svg
    viewBox="0 0 80 80"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="40" cy="40" r="36" fill="#DCECEB" />
    <path
      d="M40 16C40 16 25 26 25 41C25 50.5 31.8 57 40 57C48.2 57 55 50.5 55 41C55 26 40 16 40 16Z"
      fill="#E6F0E9"
      stroke="#477B61"
      strokeWidth="2"
    />
    <path
      d="M40 27V49M31 38H49"
      stroke="#24543F"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <circle cx="57" cy="24" r="5" fill="#B9D2C0" />
    <circle cx="22" cy="54" r="3.5" fill="#E9B96E" fillOpacity="0.65" />
  </svg>
);
