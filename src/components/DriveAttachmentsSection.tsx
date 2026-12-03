import {useState} from 'react';
import {User} from 'firebase/auth';
import {
  ExternalLink,
  FileText,
  FolderOpen,
  LogOut,
  Trash2,
  Unlink,
} from 'lucide-react';
import {DriveAttachment} from '../types/invoice';
import {
  deleteDriveFile,
  openGooglePicker,
  sanitizeExternalDriveUrl,
} from '../utils/googlePicker';
import {DriveConfirmModal} from './DriveConfirmModal';
import {GoogleSignInButton} from './GoogleSignInButton';

interface DriveAttachmentsSectionProps {
  attachments: DriveAttachment[];
  googleUser: User | null;
  accessToken: string | null;
  isSigningIn: boolean;
  onSignIn: () => Promise<string | null>;
  onSignOut: () => Promise<void>;
  onChangeAttachments: (next: DriveAttachment[]) => void;
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DriveAttachmentsSection({
  attachments,
  googleUser,
  accessToken,
  isSigningIn,
  onSignIn,
  onSignOut,
  onChangeAttachments,
}: DriveAttachmentsSectionProps) {
  const [picking, setPicking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<DriveAttachment | null>(
    null
  );
  const [deletingDrive, setDeletingDrive] = useState(false);

  const handleOpenPicker = async () => {
    setErrorMsg(null);
    let token = accessToken;
    if (!token) {
      token = await onSignIn();
      if (!token) return;
    }

    setPicking(true);
    try {
      const picked = await openGooglePicker(token, {multiSelect: true});
      if (picked.length > 0) {
        const existingIds = new Set(attachments.map((a) => a.id));
        const uniquePicked = picked.filter((item) => !existingIds.has(item.id));
        if (uniquePicked.length > 0) {
          onChangeAttachments([...attachments, ...uniquePicked]);
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'تعذّر فتح أداة Google Picker، يرجى إعادة المحاولة.'
      );
    } finally {
      setPicking(false);
    }
  };

  const handleUnlinkLocal = (id: string) => {
    onChangeAttachments(attachments.filter((item) => item.id !== id));
  };

  const handleConfirmDeleteFromDrive = async () => {
    if (!pendingDelete) return;
    setErrorMsg(null);
    let token = accessToken;
    if (!token) {
      token = await onSignIn();
      if (!token) {
        setPendingDelete(null);
        return;
      }
    }

    setDeletingDrive(true);
    try {
      await deleteDriveFile(token, pendingDelete.id);
      onChangeAttachments(
        attachments.filter((item) => item.id !== pendingDelete.id)
      );
      setPendingDelete(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'تعذّر حذف الملف من Google Drive.'
      );
    } finally {
      setDeletingDrive(false);
    }
  };

  return (
    <section
      aria-labelledby="section-drive-attachments"
      className="p-3.5 sm:p-4 bg-[#F8FAFC] border border-slate-200 rounded-xl space-y-3 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="section-drive-attachments"
            className="text-sm font-bold text-[#0B2545]"
          >
            مستندات وشهادات Google Drive (Google Picker)
          </h2>
          <p className="text-[11px] text-slate-600 mt-0.5">
            إرفاق بوالص الشحن أو شهادات الصحة النباتية أو أوامر الشراء مباشرة
            من Google Drive
          </p>
        </div>

        {accessToken && googleUser ? (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenPicker}
              disabled={picking}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0B2545] rounded-lg hover:bg-[#13315C] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FolderOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {picking ? 'جاري فتح Picker…' : 'اختيار ملف من Google Drive'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                void onSignOut();
              }}
              title="تسجيل الخروج من حساب Google"
              aria-label="تسجيل الخروج من حساب Google"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>خروج</span>
            </button>
          </div>
        ) : (
          <GoogleSignInButton
            onClick={() => {
              void onSignIn();
            }}
            loading={isSigningIn}
            compact
          />
        )}
      </div>

      {accessToken && googleUser && (
        <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-1.5">
          <span>متصل بحساب:</span>
          <span className="font-semibold text-slate-900">
            {googleUser.displayName || googleUser.email}
          </span>
          {googleUser.email && (
            <span dir="ltr" className="font-mono text-slate-500">
              ({googleUser.email})
            </span>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
          {errorMsg}
        </div>
      )}

      {attachments.length === 0 ? (
        <div className="px-3 py-3 text-xs text-slate-500 bg-white border border-dashed border-slate-200 rounded-lg text-center">
          لا توجد ملفات مرفقة من Google Drive لهذا المستند بعد.
        </div>
      ) : (
        <ul className="space-y-2">
          {attachments.map((file) => {
            const safeUrl = sanitizeExternalDriveUrl(file.url);
            const sizeLabel = formatFileSize(file.sizeBytes);
            return (
              <li
                key={file.id}
                className="px-3 py-2 bg-white border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-2 min-w-0"
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <FileText
                    className="w-4 h-4 text-[#1D4E89] shrink-0"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    {safeUrl ? (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-[#0B2545] hover:underline inline-flex items-center gap-1 max-w-full truncate"
                      >
                        <span className="truncate">{file.name}</span>
                        <ExternalLink
                          className="w-3 h-3 shrink-0"
                          aria-hidden="true"
                        />
                      </a>
                    ) : (
                      <span className="text-xs font-semibold text-slate-900 truncate block">
                        {file.name}
                      </span>
                    )}
                    <div className="text-[10.5px] text-slate-500 flex items-center gap-2">
                      <span dir="ltr" className="font-mono truncate">
                        {file.mimeType}
                      </span>
                      {sizeLabel && (
                        <span dir="ltr" className="font-mono shrink-0">
                          · {sizeLabel}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleUnlinkLocal(file.id)}
                    title="فك ربط الملف من المستند فقط"
                    aria-label={`فك ربط ${file.name}`}
                    className="p-1.5 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-100 cursor-pointer"
                  >
                    <Unlink className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(file)}
                    title="حذف الملف من Google Drive"
                    aria-label={`حذف ${file.name} من Google Drive`}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <DriveConfirmModal
        open={Boolean(pendingDelete)}
        mode="delete"
        title="تأكيد حذف ملف من Google Drive"
        description="هل أنت متأكد من رغبتك في حذف هذا الملف نهائياً من حساب Google Drive الخاص بك وفك ارتباطه بالمستند؟"
        targetName={pendingDelete?.name || ''}
        busy={deletingDrive}
        onConfirm={() => {
          void handleConfirmDeleteFromDrive();
        }}
        onCancel={() => {
          if (!deletingDrive) setPendingDelete(null);
        }}
      />
    </section>
  );
}
