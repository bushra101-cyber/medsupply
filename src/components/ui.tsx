import React from 'react';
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
    text: 'text-[#875912]',
    border: 'border-[#E9B96E]/55',
    dot: 'bg-[#E9B96E]',
  },
  critical: {
    bg: 'bg-[#FBEDED]',
    text: 'text-[#963C3C]',
    border: 'border-[#D97777]/50',
    dot: 'bg-[#D97777]',
  },
  info: {
    bg: 'bg-[#DCECEB]',
    text: 'text-[#24543F]',
    border: 'border-[#B9D2C0]',
    dot: 'bg-[#477B61]',
  },
  neutral: {
    bg: 'bg-[#F3F6F3]',
    text: 'text-[#64756B]',
    border: 'border-[#E3EAE4]',
    dot: 'bg-[#8FA095]',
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
      {showDot && <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />}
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

  return (
    <div className="rounded-lg border border-[#E3EAE4] bg-[#F7FAF7]">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-3.5 py-2 text-left text-xs font-medium text-[#24543F] hover:bg-[#EDF4EF] rounded-lg transition-colors"
      >
        <span className="inline-flex items-center gap-1.5">
          <Info className="h-3.5 w-3.5 text-[#477B61]" />
          Why we recommend this
        </span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5 text-[#64756B]" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-[#64756B]" />
        )}
      </button>
      {open && (
        <div className="grid gap-2.5 border-t border-[#E3EAE4] px-3.5 py-3 text-xs text-[#293B32] sm:grid-cols-2">
          <div>
            <p className="font-medium text-[#64756B]">What we noticed</p>
            <p className="mt-0.5 leading-relaxed">{explanation.identified}</p>
          </div>
          <div>
            <p className="font-medium text-[#64756B]">Why it matters</p>
            <p className="mt-0.5 leading-relaxed">{explanation.whyItMatters}</p>
          </div>
          <div>
            <p className="font-medium text-[#64756B]">What you can do</p>
            <p className="mt-0.5 leading-relaxed">{explanation.whatUserCanDo}</p>
          </div>
          <div>
            <p className="font-medium text-[#64756B]">If no action is taken</p>
            <p className="mt-0.5 leading-relaxed">{explanation.ifNoAction}</p>
          </div>
        </div>
      )}
    </div>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, onClose, title, subtitle, children, maxWidthClass = 'max-w-lg' }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24543F]/20 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-xl border border-[#E3EAE4] bg-white shadow-lg`}
      >
        <div className="flex items-start justify-between border-b border-[#E3EAE4] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#293B32]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-[#64756B]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#64756B] hover:bg-[#F7FAF7] hover:text-[#293B32]"
          >
            <X className="h-4 w-4" />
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
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#24543F]/20" role="dialog" aria-modal="true">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-[#E3EAE4] bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-[#E3EAE4] px-6 py-5">
          <div>
            <h2 className="text-lg font-semibold text-[#293B32]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-[#64756B]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="rounded-lg p-1.5 text-[#64756B] hover:bg-[#F7FAF7] hover:text-[#293B32]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
};

export const CareIllustration: React.FC<{ className?: string }> = ({ className = 'h-16 w-16' }) => (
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
