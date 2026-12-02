import {CheckCircle2, FileEdit, Send} from 'lucide-react';
import {InvoiceStatus} from '../types/invoice';

export const STATUS_META: Record<
  InvoiceStatus,
  {
    label: string;
    textClass: string;
    bgClass: string;
    borderClass: string;
    Icon: typeof FileEdit;
  }
> = {
  draft: {
    label: 'مسودة',
    textClass: 'text-slate-700',
    bgClass: 'bg-slate-100',
    borderClass: 'border-slate-200',
    Icon: FileEdit,
  },
  sent: {
    label: 'مُرسلة',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200/80',
    Icon: Send,
  },
  paid: {
    label: 'مدفوعة',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200/80',
    Icon: CheckCircle2,
  },
};

export function StatusIndicator({status}: {status: InvoiceStatus}) {
  const meta = STATUS_META[status];
  const Icon = meta.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded border whitespace-nowrap shrink-0 ${meta.textClass} ${meta.bgClass} ${meta.borderClass}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

export function StatusSegmentedControl({
  value,
  onChange,
}: {
  value: InvoiceStatus;
  onChange: (next: InvoiceStatus) => void;
}) {
  const statuses: InvoiceStatus[] = ['draft', 'sent', 'paid'];
  return (
    <div
      className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/70"
      role="group"
      aria-label="حالة الفاتورة"
    >
      {statuses.map((st) => {
        const active = value === st;
        const meta = STATUS_META[st];
        const Icon = meta.Icon;
        return (
          <button
            key={st}
            type="button"
            onClick={() => onChange(st)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              active
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{meta.label}</span>
          </button>
        );
      })}
    </div>
  );
}
