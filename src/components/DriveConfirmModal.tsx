import {AlertTriangle, CloudUpload, X} from 'lucide-react';

interface DriveConfirmModalProps {
  open: boolean;
  mode: 'upload' | 'delete';
  title: string;
  description: string;
  targetName: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DriveConfirmModal({
  open,
  mode,
  title,
  description,
  targetName,
  busy = false,
  onConfirm,
  onCancel,
}: DriveConfirmModalProps) {
  if (!open) return null;

  const isDelete = mode === 'delete';

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drive-confirm-title"
    >
      <div
        dir="rtl"
        className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {isDelete ? (
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
            ) : (
              <CloudUpload className="w-5 h-5 text-[#0B2545] shrink-0" />
            )}
            <h3
              id="drive-confirm-title"
              className="font-display text-sm sm:text-base font-bold text-slate-900 truncate"
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="إغلاق"
            className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-3 text-sm text-slate-700">
          <p className="leading-relaxed">{description}</p>
          <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono text-xs text-slate-900 break-all">
            {targetName}
          </div>
          {isDelete && (
            <p className="text-xs text-red-600 font-medium">
              ملاحظة: سيتم حذف الملف من Google Drive نفسه ولا يمكن التراجع عن
              هذا الإجراء.
            </p>
          )}
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer disabled:opacity-60"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`px-4 py-2 text-xs font-semibold text-white rounded-lg cursor-pointer disabled:opacity-60 ${
              isDelete
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[#0B2545] hover:bg-[#13315C]'
            }`}
          >
            {busy
              ? 'جاري التنفيذ…'
              : isDelete
                ? 'تأكيد الحذف من Drive'
                : 'تأكيد الحفظ في Drive'}
          </button>
        </div>
      </div>
    </div>
  );
}
