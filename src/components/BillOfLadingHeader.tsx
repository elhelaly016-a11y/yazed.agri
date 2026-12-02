import {ReactNode} from 'react';
import {Anchor, Sprout} from 'lucide-react';
import {ACCENT_COLORS, AccentColorKey, SenderProfile} from '../types/invoice';

interface BillOfLadingHeaderProps {
  sender: SenderProfile;
  accentColor: AccentColorKey;
  documentTypeAr: string;
  documentTypeEn: string;
  documentNumber: string;
  linkedRefNumber?: string;
  referenceLabel?: string;
  referenceValue?: string;
  isAgroExport?: boolean;
  showEnglishName?: boolean;
  statusBadge?: ReactNode;
  metaRows: Array<{label: string; value: string}>;
  logoError: boolean;
  onLogoError: () => void;
}

export function BillOfLadingHeader({
  sender,
  accentColor,
  documentTypeAr,
  documentTypeEn,
  documentNumber,
  linkedRefNumber,
  referenceLabel,
  referenceValue,
  isAgroExport = false,
  showEnglishName = true,
  statusBadge,
  metaRows,
  logoError,
  onLogoError,
}: BillOfLadingHeaderProps) {
  const accent = ACCENT_COLORS[accentColor] ?? ACCENT_COLORS.maritime;

  return (
    <div
      className="border-2 w-full max-w-full overflow-hidden"
      style={{borderColor: accent.hex}}
    >
      {/* Top Ocean Freight Banner Strip */}
      <div
        className="px-3 sm:px-4 py-2 text-white flex flex-wrap items-center justify-between gap-2"
        style={{
          background: `linear-gradient(to left, ${accent.darkHex}, ${accent.hex}, ${accent.secondaryHex})`,
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          {isAgroExport ? (
            <Sprout className="w-4 h-4 text-emerald-200 shrink-0" aria-hidden="true" />
          ) : (
            <Anchor className="w-4 h-4 text-sky-200 shrink-0" aria-hidden="true" />
          )}
          <span className="font-display text-xs sm:text-sm font-bold tracking-wide break-words">
            {documentTypeAr}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {statusBadge}
          <span
            dir="ltr"
            className="font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-sky-100 break-words"
          >
            {documentTypeEn}
          </span>
        </div>
      </div>

      {/* Main Boxed Grid: Shipper/Exporter + Document Control Cell */}
      <div
        className="grid grid-cols-1 sm:grid-cols-12 border-t"
        style={{borderColor: accent.hex}}
      >
        {/* Main Shipper / Exporter Box */}
        <div
          className="sm:col-span-8 p-3 sm:p-4 sm:border-l border-b sm:border-b-0 flex flex-col sm:flex-row items-start gap-3 min-w-0"
          style={{borderColor: `${accent.hex}40`}}
        >
          {sender.logoUrl && !logoError ? (
            <img
              src={sender.logoUrl}
              alt="شعار الشركة"
              referrerPolicy="no-referrer"
              onError={onLogoError}
              className="h-12 sm:h-14 w-auto max-w-[96px] object-contain border border-slate-200 p-0.5 shrink-0 bg-white"
            />
          ) : (
            <div
              className="w-12 h-12 sm:w-13 sm:h-13 flex flex-col items-center justify-center text-white shrink-0 border"
              style={{
                backgroundColor: accent.hex,
                borderColor: accent.secondaryHex,
              }}
              aria-hidden="true"
            >
              {isAgroExport ? (
                <Sprout className="w-5 h-5 text-emerald-200" />
              ) : (
                <Anchor className="w-5 h-5 text-sky-200" />
              )}
              <span className="font-display font-bold text-[9.5px] mt-0.5">
                {isAgroExport ? 'النيل' : 'الوطنية'}
              </span>
            </div>
          )}

          <div className="space-y-1 min-w-0 w-full flex-1">
            <div
              className="text-[10px] font-bold uppercase tracking-wider break-words"
              style={{color: accent.secondaryHex}}
            >
              {isAgroExport
                ? 'المُصدّر الرسمي — مشروع حصاد النيل الأخضر (NILE GREEN HARVEST)'
                : 'المُصدّر / المورّد الرسمي (SHIPPER / SUPPLIER)'}
            </div>
            <h3
              className="font-display text-[13px] sm:text-sm font-bold leading-snug break-words"
              style={{color: accent.darkHex}}
            >
              {sender.businessName}
            </h3>
            {showEnglishName && sender.englishName && (
              <div
                dir="ltr"
                className="text-[10.5px] sm:text-[11px] font-semibold text-slate-700 text-right break-words"
              >
                {sender.englishName}
              </div>
            )}
            <div className="text-[10px] sm:text-[10.5px] text-slate-600 leading-relaxed space-y-0.5 pt-0.5 break-words">
              <div>
                <span className="font-semibold text-slate-800">
                  سجل تجاري:
                </span>{' '}
                <span className="font-mono">{sender.commercialRegister}</span>
                {' | '}
                <span className="font-semibold text-slate-800">
                  بطاقة ضريبية:
                </span>{' '}
                <span dir="ltr" className="font-mono">
                  {sender.taxId}
                </span>
              </div>
              <div>{sender.address}</div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>
                  واتساب / مباشر:{' '}
                  <span dir="ltr" className="font-mono font-medium text-slate-800">
                    {sender.phone}
                  </span>
                </span>
                <span>·</span>
                <span dir="ltr" className="text-slate-700 break-all">
                  {isAgroExport && sender.agroEmail
                    ? `${sender.agroEmail} · ${sender.email}`
                    : sender.email}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Document Control & Sequential Code Cell */}
        <div
          className="sm:col-span-4 flex flex-col divide-y min-w-0"
          style={{
            backgroundColor: accent.softBg,
            borderColor: `${accent.hex}35`,
          }}
        >
          <div className="p-3 min-w-0">
            <div className="text-[10px] font-bold text-slate-500">
              الكود التسلسلي للمستند (SERIAL NO.)
            </div>
            <div
              dir="ltr"
              className="font-mono text-base font-bold text-right mt-0.5 tabular-nums break-all"
              style={{color: accent.hex}}
            >
              {documentNumber}
            </div>
          </div>

          {linkedRefNumber && (
            <div className="px-3 py-2 min-w-0">
              <div className="text-[10px] font-bold text-slate-500">
                مستند مرجعي سابق (LINKED REF.)
              </div>
              <div
                dir="ltr"
                className="font-mono text-xs font-semibold text-slate-800 text-right mt-0.5 break-all"
              >
                {linkedRefNumber}
              </div>
            </div>
          )}

          {referenceValue && (
            <div className="px-3 py-2 min-w-0">
              <div className="text-[10px] font-bold text-slate-500">
                {referenceLabel || 'مرجع البوليصة (B/L REF.)'}
              </div>
              <div
                dir="ltr"
                className="font-mono text-xs font-semibold text-slate-800 text-right mt-0.5 break-all"
              >
                {referenceValue}
              </div>
            </div>
          )}

          <div className="p-3 space-y-1 text-[11px] flex-1 min-w-0">
            {metaRows.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-2 min-w-0"
              >
                <span className="text-slate-500 shrink-0">{row.label}</span>
                <span className="font-semibold text-slate-900 tabular-nums text-left break-words">
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Slogan Strip */}
      {sender.slogan && (
        <div
          className="px-3 py-1.5 border-t text-[10px] sm:text-[10.5px] font-semibold text-center break-words"
          style={{
            borderColor: `${accent.hex}35`,
            backgroundColor: '#FFFFFF',
            color: accent.hex,
          }}
        >
          {sender.slogan}
        </div>
      )}
    </div>
  );
}
