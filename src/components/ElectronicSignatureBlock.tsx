import {useEffect, useState} from 'react';
import {ExternalLink, ShieldCheck} from 'lucide-react';
import QRCode from 'qrcode';
import {
  ACCENT_COLORS,
  AccentColorKey,
  ELECTRONIC_SIGNATURE_URL,
  SenderProfile,
} from '../types/invoice';

interface ElectronicSignatureBlockProps {
  sender: SenderProfile;
  accentColor: AccentColorKey;
  showRecipientLine?: boolean;
  recipientLabel?: string;
}

export function ElectronicSignatureBlock({
  sender,
  accentColor,
  showRecipientLine = true,
  recipientLabel = 'توقيع المستلم / الطرف الثاني',
}: ElectronicSignatureBlockProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const accent = ACCENT_COLORS[accentColor] ?? ACCENT_COLORS.maritime;
  const targetUrl = sender.eSignatureUrl || ELECTRONIC_SIGNATURE_URL;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(targetUrl, {
      width: 140,
      margin: 1,
      color: {
        dark: accent.hex,
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [targetUrl, accent.hex]);

  return (
    <div
      className="border rounded-none overflow-hidden bg-white w-full max-w-full"
      style={{borderColor: `${accent.hex}40`}}
    >
      {/* Header strip */}
      <div
        className="px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-white"
        style={{backgroundColor: accent.hex}}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="break-words">
            التوقيع الإلكتروني المعتمد والختم الرسمي للشركة
          </span>
        </div>
        <span className="font-mono text-[9.5px] opacity-90 tracking-wide shrink-0">
          ELECTRONIC SIGNATURE · CR 19132
        </span>
      </div>

      {/* Boxed Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-12 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-300">
        {/* Cell 1: Legal Representative & Calligraphic Signature */}
        <div className="sm:col-span-5 p-3 flex flex-col justify-between gap-2 min-w-0">
          <div>
            <div className="text-[10px] font-bold text-slate-500">
              الممثل القانوني والمدير المسؤول
            </div>
            <div className="text-[11.5px] font-bold text-slate-900 mt-0.5 leading-snug break-words">
              {sender.legalRepresentative}
            </div>
            <div className="text-[9.5px] text-slate-500 mt-0.5 break-words">
              {sender.legalEntity}
            </div>
          </div>

          <div className="pt-1 flex items-center gap-3">
            {sender.eSignatureCustomImage ? (
              <img
                src={sender.eSignatureCustomImage}
                alt="التوقيع الإلكتروني"
                className="h-11 w-auto max-w-[140px] object-contain"
              />
            ) : (
              <svg
                viewBox="0 0 210 56"
                className="h-11 w-36 max-w-full"
                aria-label="التوقيع الإلكتروني — م. مصطفى شعبان الهلالي"
              >
                <path
                  d="M18 39 C28 19, 44 12, 52 29 C57 39, 45 45, 68 31 C86 20, 96 15, 101 28 C105 38, 120 18, 134 23 C145 27, 138 39, 156 31 C172 24, 185 17, 198 21"
                  fill="none"
                  stroke={accent.hex}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M26 44 Q 95 36 184 41"
                  fill="none"
                  stroke={accent.secondaryHex}
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  opacity="0.7"
                />
                <text
                  x="105"
                  y="53"
                  textAnchor="middle"
                  fontSize="8"
                  fill="#475569"
                  fontFamily="monospace"
                >
                  Eng. Mostafa El-Helaly · Digital Sign
                </text>
              </svg>
            )}
          </div>
        </div>

        {/* Cell 2: Official Maritime Seal + Recipient Signature */}
        <div className="sm:col-span-4 p-3 flex flex-col justify-between items-center text-center gap-2 bg-slate-50/50 min-w-0">
          <svg
            viewBox="0 0 110 110"
            className="w-20 h-20 shrink-0"
            aria-label="ختم الشركة الوطنية اللوجيستية"
          >
            <circle
              cx="55"
              cy="55"
              r="50"
              fill="none"
              stroke={accent.hex}
              strokeWidth="2.2"
            />
            <circle
              cx="55"
              cy="55"
              r="44"
              fill="none"
              stroke={accent.borderHex}
              strokeWidth="0.9"
              strokeDasharray="3 2"
            />
            <circle
              cx="55"
              cy="55"
              r="28"
              fill={accent.softBg}
              stroke={accent.hex}
              strokeWidth="1"
            />
            <text
              x="55"
              y="22"
              textAnchor="middle"
              fontSize="7.5"
              fontWeight="700"
              fill={accent.hex}
            >
              الشركة الوطنية اللوجيستية
            </text>
            <text
              x="55"
              y="52"
              textAnchor="middle"
              fontSize="8"
              fontWeight="700"
              fill={accent.darkHex}
            >
              معتمدة إلكترونياً
            </text>
            <text
              x="55"
              y="63"
              textAnchor="middle"
              fontSize="6.5"
              fontFamily="monospace"
              fill={accent.secondaryHex}
            >
              CR: 19132
            </text>
            <text
              x="55"
              y="93"
              textAnchor="middle"
              fontSize="6.5"
              fontFamily="monospace"
              fill={accent.hex}
            >
              TAX: 758-995-527
            </text>
          </svg>

          {showRecipientLine && (
            <div className="w-full pt-1 border-t border-dashed border-slate-300">
              <div className="text-[9.5px] font-semibold text-slate-500">
                {recipientLabel}
              </div>
              <div className="h-4" />
            </div>
          )}
        </div>

        {/* Cell 3: Interactive Digital Business Card QR & Link */}
        <div
          className="sm:col-span-3 p-3 flex flex-col items-center justify-center text-center gap-1.5 min-w-0"
          style={{backgroundColor: accent.softBg}}
        >
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="رمز التحقق من التوقيع الإلكتروني"
              className="w-20 h-20 border border-slate-200 bg-white p-0.5"
            />
          ) : (
            <div className="w-20 h-20 border border-slate-200 bg-white flex items-center justify-center text-[9px] text-slate-400">
              QR
            </div>
          )}

          <div
            className="text-[9.5px] font-bold leading-tight"
            style={{color: accent.darkHex}}
          >
            امسح للتحقق والتوقيع الرقمي
          </div>

          <a
            href={targetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="no-print inline-flex items-center gap-1 text-[9.5px] font-semibold underline hover:opacity-80"
            style={{color: accent.secondaryHex}}
          >
            <span>بطاقة التوقيع التفاعلية</span>
            <ExternalLink className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
