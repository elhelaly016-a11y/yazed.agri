import {useRef, useState} from 'react';
import {
  ArrowLeft,
  Check,
  CloudUpload,
  Download,
  Printer,
  Sprout,
} from 'lucide-react';
import {
  ACCENT_COLORS,
  AccentColorKey,
  ACTIVITY_CATEGORIES,
  DOCUMENT_TYPES,
  DriveAttachment,
  Invoice,
  PAYMENT_METHODS,
} from '../types/invoice';
import {
  calculateInvoiceTotals,
  calculateLineTotal,
  formatCurrency,
  formatDateShort,
} from '../utils/invoiceMath';
import {uploadPdfToGoogleDrive} from '../utils/googlePicker';
import {exportInvoiceToPdf, exportInvoiceToPdfBlob} from '../utils/pdfExport';
import {BillOfLadingHeader} from './BillOfLadingHeader';
import {DriveConfirmModal} from './DriveConfirmModal';
import {ElectronicSignatureBlock} from './ElectronicSignatureBlock';
import {STATUS_META} from './StatusControl';

interface InvoicePreviewProps {
  invoice: Invoice;
  accessToken: string | null;
  onGoogleSignIn: () => Promise<string | null>;
  onAttachDriveFile: (file: DriveAttachment) => void;
  onPromoteDocument: (sourceId: string) => void;
  onUpdateAppearance: (patch: {
    accentColor?: AccentColorKey;
    showStatusStamp?: boolean;
    showEnglishName?: boolean;
    showElectronicSignature?: boolean;
  }) => void;
}

export function InvoicePreview({
  invoice,
  accessToken,
  onGoogleSignIn,
  onAttachDriveFile,
  onPromoteDocument,
  onUpdateAppearance,
}: InvoicePreviewProps) {
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState(false);
  const [confirmSaveDrive, setConfirmSaveDrive] = useState(false);
  const [savingDrive, setSavingDrive] = useState(false);
  const [savedDrive, setSavedDrive] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);
  const sheetRef = useRef<HTMLElement>(null);

  const totals = calculateInvoiceTotals(invoice);
  const accent = ACCENT_COLORS[invoice.accentColor] ?? ACCENT_COLORS.maritime;
  const statusMeta = STATUS_META[invoice.status];
  const activity = ACTIVITY_CATEGORIES[invoice.activityCategory];
  const docMeta = DOCUMENT_TYPES[invoice.docType ?? 'invoice'];
  const ed = invoice.exportDetails;
  const isAgroExport =
    invoice.activityCategory === 'agro' ||
    invoice.brandSector.includes('Nile Green Harvest') ||
    Boolean(
      ed?.hsCode ||
        ed?.packagingSpec ||
        ed?.containerTemp ||
        ed?.netWeightKg ||
        ed?.destinationCountry
    );

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      await exportInvoiceToPdf(invoice, sheetRef.current);
      setExported(true);
      setTimeout(() => setExported(false), 2000);
    } finally {
      setExporting(false);
    }
  };

  const handleRequestSaveToDrive = async () => {
    setDriveError(null);
    let token = accessToken;
    if (!token) {
      token = await onGoogleSignIn();
      if (!token) return;
    }
    setConfirmSaveDrive(true);
  };

  const handleConfirmSaveToDrive = async () => {
    setDriveError(null);
    let token = accessToken;
    if (!token) {
      token = await onGoogleSignIn();
      if (!token) {
        setConfirmSaveDrive(false);
        return;
      }
    }

    setSavingDrive(true);
    try {
      const {blob, fileName} = await exportInvoiceToPdfBlob(
        invoice,
        sheetRef.current
      );
      const uploaded = await uploadPdfToGoogleDrive({
        accessToken: token,
        blob,
        fileName,
        description: `${docMeta.labelAr} (${invoice.invoiceNumber}) — ${invoice.client.name || 'عميل'}`,
      });
      onAttachDriveFile(uploaded);
      setConfirmSaveDrive(false);
      setSavedDrive(true);
      setTimeout(() => setSavedDrive(false), 2500);
    } catch (err) {
      setDriveError(
        err instanceof Error
          ? err.message
          : 'تعذّر حفظ المستند في Google Drive.'
      );
      setConfirmSaveDrive(false);
    } finally {
      setSavingDrive(false);
    }
  };

  return (
    <div className="flex flex-col lg:h-full min-w-0 max-w-full">
      {/* Contextual Preview Toolbar (hidden when printing) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-200/90">
        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex items-center gap-1.5"
            role="group"
            aria-label="ألوان ترويسة بوالص الشحن البحري"
          >
            {(Object.keys(ACCENT_COLORS) as AccentColorKey[]).map((key) => {
              const color = ACCENT_COLORS[key];
              const active = invoice.accentColor === key;
              return (
                <button
                  key={key}
                  type="button"
                  title={color.name}
                  aria-label={`اختيار لون ${color.name}`}
                  onClick={() => onUpdateAppearance({accentColor: key})}
                  className={`w-5 h-5 rounded-full transition-transform cursor-pointer flex items-center justify-center ${
                    active
                      ? 'ring-2 ring-offset-2 ring-[#0B2545] scale-105'
                      : 'hover:scale-105'
                  }`}
                  style={{backgroundColor: color.hex}}
                />
              );
            })}
          </div>

          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={invoice.showStatusStamp}
              onChange={(e) =>
                onUpdateAppearance({showStatusStamp: e.target.checked})
              }
              className="w-3.5 h-3.5 rounded border-slate-300 accent-[#0B2545]"
            />
            <span>ختم الحالة</span>
          </label>

          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={invoice.showEnglishName}
              onChange={(e) =>
                onUpdateAppearance({showEnglishName: e.target.checked})
              }
              className="w-3.5 h-3.5 rounded border-slate-300 accent-[#0B2545]"
            />
            <span>الاسم بالإنجليزية</span>
          </label>

          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={invoice.showElectronicSignature}
              onChange={(e) =>
                onUpdateAppearance({showElectronicSignature: e.target.checked})
              }
              className="w-3.5 h-3.5 rounded border-slate-300 accent-[#0B2545]"
            />
            <span>التوقيع الإلكتروني</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {docMeta.nextType && docMeta.nextButtonLabel && (
            <button
              type="button"
              onClick={() => onPromoteDocument(invoice.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#052E16] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{docMeta.nextButtonLabel}</span>
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>طباعة</span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#0B2545] rounded-lg hover:bg-[#13315C] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {exported ? (
              <>
                <Check className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                <span>تم تحميل PDF</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{exporting ? 'جاري التصدير…' : 'تصدير PDF'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              void handleRequestSaveToDrive();
            }}
            disabled={savingDrive}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0B2545] bg-[#EFF4F9] border border-[#1D4E89]/30 rounded-lg hover:bg-sky-100 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {savedDrive ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span className="text-emerald-800">حُفظ في Drive</span>
              </>
            ) : (
              <>
                <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>حفظ في Drive</span>
              </>
            )}
          </button>
        </div>
      </div>

      {driveError && (
        <div className="no-print mb-3 px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
          {driveError}
        </div>
      )}

      <DriveConfirmModal
        open={confirmSaveDrive}
        mode="upload"
        title="تأكيد الحفظ في Google Drive"
        description="هل تريد إنشاء وحفظ نسخة PDF من هذا المستند داخل حساب Google Drive الخاص بك؟"
        targetName={`${invoice.invoiceNumber || docMeta.prefix}.pdf`}
        busy={savingDrive}
        onConfirm={() => {
          void handleConfirmSaveToDrive();
        }}
        onCancel={() => {
          if (!savingDrive) setConfirmSaveDrive(false);
        }}
      />

      {/* Maritime Bill-of-Lading Paper Sheet */}
      <div className="print-only-container lg:flex-1 lg:overflow-y-auto min-w-0 max-w-full">
        <article
          ref={sheetRef}
          dir="rtl"
          className="invoice-paper-sheet relative bg-white border border-slate-300 shadow-[0_2px_10px_rgba(11,37,69,0.06),0_20px_48px_-12px_rgba(11,37,69,0.14)] mx-auto w-full max-w-[794px] lg:min-h-[980px] flex flex-col justify-between p-3.5 sm:p-8"
          aria-label="معاينة المستند بنموذج بوليصة الشحن البحري"
        >
          <div className="space-y-4 min-w-0">
            {/* 1. Maritime Bill-of-Lading Boxed Header */}
            <BillOfLadingHeader
              sender={invoice.sender}
              accentColor={invoice.accentColor}
              documentTypeAr={docMeta.labelAr}
              documentTypeEn={docMeta.labelEn}
              documentNumber={invoice.invoiceNumber || `${docMeta.prefix}-2026-01`}
              linkedRefNumber={invoice.linkedRefNumber}
              referenceLabel="مرجع الشحنة / البوليصة (B/L REF.)"
              referenceValue={invoice.blReference}
              isAgroExport={isAgroExport}
              showEnglishName={invoice.showEnglishName}
              statusBadge={
                invoice.showStatusStamp ? (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] font-semibold rounded border ${statusMeta.textClass} ${statusMeta.bgClass} ${statusMeta.borderClass}`}
                  >
                    {statusMeta.label}
                  </span>
                ) : null
              }
              metaRows={[
                {label: 'تاريخ الإصدار', value: formatDateShort(invoice.issueDate)},
                {
                  label:
                    invoice.docType === 'quote' || invoice.docType === 'rfq'
                      ? 'صالح حتى'
                      : 'تاريخ الاستحقاق',
                  value: formatDateShort(invoice.dueDate),
                },
                ...(invoice.status === 'paid' && invoice.paidDate
                  ? [{label: 'تاريخ السداد', value: formatDateShort(invoice.paidDate)}]
                  : []),
                {label: 'مركز التكلفة', value: activity.costCenterCode},
              ]}
              logoError={logoError}
              onLogoError={() => setLogoError(true)}
            />

            {/* 2. Boxed Consignee + Shipping/Delivery Grid */}
            <div
              className="border grid grid-cols-1 sm:grid-cols-12 overflow-hidden"
              style={{borderColor: `${accent.hex}55`}}
            >
              {/* Consignee / Client Cell */}
              <div
                className="sm:col-span-6 p-3.5 sm:border-l border-b sm:border-b-0 space-y-1 min-w-0"
                style={{borderColor: `${accent.hex}35`}}
              >
                <div
                  className="text-[10px] font-bold uppercase tracking-wider"
                  style={{color: accent.secondaryHex}}
                >
                  المُرسَل إليه / العميل (CONSIGNEE / CLIENT)
                </div>
                <div className="font-display text-sm font-bold text-slate-900 break-words">
                  {invoice.client.name || 'اسم العميل أو الجهة'}
                </div>
                <div className="text-[11px] text-slate-600 leading-relaxed space-y-0.5 break-words">
                  {invoice.client.contactPerson && (
                    <div>عناية: {invoice.client.contactPerson}</div>
                  )}
                  {invoice.client.taxId && (
                    <div>
                      سجل / رقم ضريبي:{' '}
                      <span dir="ltr" className="font-mono text-slate-800">
                        {invoice.client.taxId}
                      </span>
                    </div>
                  )}
                  {invoice.client.address && (
                    <div className="whitespace-pre-line">
                      {invoice.client.address}
                    </div>
                  )}
                  {invoice.client.email && (
                    <div dir="ltr" className="text-right break-all">
                      {invoice.client.email}
                    </div>
                  )}
                </div>
              </div>

              {/* Port of Loading, Delivery Site, Vessel & Incoterms Grid */}
              <div className="sm:col-span-6 grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-x sm:divide-x-reverse divide-slate-200 text-[11px] min-w-0">
                <div className="p-2.5 min-w-0">
                  <div className="text-[9.5px] font-bold text-slate-500">
                    جهة / ميناء التحميل (PORT OF LOADING)
                  </div>
                  <div className="font-semibold text-slate-900 mt-0.5 break-words">
                    {invoice.portOfLoading || '—'}
                  </div>
                </div>
                <div className="p-2.5 min-w-0">
                  <div className="text-[9.5px] font-bold text-slate-500">
                    موقع الوصول / التسليم (DISCHARGE)
                  </div>
                  <div className="font-semibold text-slate-900 mt-0.5 break-words">
                    {invoice.deliveryLocation || '—'}
                  </div>
                </div>
                <div className="p-2.5 min-w-0">
                  <div className="text-[9.5px] font-bold text-slate-500">
                    الوسيلة / الناقل (VESSEL / CARRIER)
                  </div>
                  <div className="font-medium text-slate-800 mt-0.5 break-words">
                    {invoice.carrierOrVessel || '—'}
                  </div>
                </div>
                <div className="p-2.5 min-w-0">
                  <div className="text-[9.5px] font-bold text-slate-500">
                    شروط التسليم (INCOTERMS)
                  </div>
                  <div className="font-medium text-slate-800 mt-0.5 break-words">
                    {invoice.incoterms || '—'}
                  </div>
                </div>
                <div className="sm:col-span-2 p-2.5 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
                  <div className="min-w-0">
                    <span className="text-slate-500">النشاط: </span>
                    <span className="font-semibold text-slate-800 break-words">
                      {activity.shortLabel} ({invoice.brandSector})
                    </span>
                  </div>
                  <div className="text-left">
                    <span className="text-slate-500">السداد: </span>
                    <span className="font-semibold text-slate-800">
                      {PAYMENT_METHODS[invoice.paymentMethod]}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 2B. Nile Green Harvest Agro-Export Boxed Grid */}
            {isAgroExport && ed && (
              <div
                className="border overflow-hidden"
                style={{borderColor: '#14532D55', backgroundColor: '#F8FBF9'}}
              >
                <div className="bg-[#14532D] text-white px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold">
                  <div className="flex items-center gap-1.5">
                    <Sprout className="w-3.5 h-3.5 text-emerald-200 shrink-0" aria-hidden="true" />
                    <span>بيانات التصدير الزراعي — مشروع حصاد النيل الأخضر</span>
                  </div>
                  <span dir="ltr" className="font-mono text-[9.5px] text-emerald-100">
                    NILE GREEN HARVEST · AGRO-EXPORT MANIFEST
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 p-3 text-[11px]">
                  <div className="min-w-0">
                    <div className="text-[9.5px] text-slate-500 font-semibold">
                      التعريفة الجمركية (HS Code)
                    </div>
                    <div dir="ltr" className="font-mono font-bold text-slate-900 text-right mt-0.5">
                      {ed.hsCode || '—'}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[9.5px] text-slate-500 font-semibold">
                      دولة الوجهة المستوردة
                    </div>
                    <div className="font-bold text-slate-900 mt-0.5 break-words">
                      {ed.destinationCountry || '—'}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[9.5px] text-slate-500 font-semibold">
                      تبريد الحاوية (Cold Chain)
                    </div>
                    <div dir="ltr" className="font-mono font-semibold text-[#14532D] text-right mt-0.5">
                      {ed.containerTemp || '—'}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[9.5px] text-slate-500 font-semibold">
                      الوزن الصافي / القائم
                    </div>
                    <div dir="ltr" className="font-mono font-semibold text-slate-900 text-right mt-0.5">
                      {ed.netWeightKg || '—'} / {ed.grossWeightKg || '—'}
                    </div>
                  </div>
                  <div className="sm:col-span-2 min-w-0">
                    <div className="text-[9.5px] text-slate-500 font-semibold">
                      المزرعة / محطة الفرز والتعبئة
                    </div>
                    <div className="font-medium text-slate-800 mt-0.5 break-words">
                      {ed.originFarmOrPackhouse || '—'}
                    </div>
                  </div>
                  <div className="sm:col-span-2 min-w-0">
                    <div className="text-[9.5px] text-slate-500 font-semibold">
                      مواصفات التعبئة والتغليف
                    </div>
                    <div className="font-medium text-slate-800 mt-0.5 break-words">
                      {ed.packagingSpec || '—'}
                    </div>
                  </div>
                  <div className="sm:col-span-4 pt-1.5 border-t border-emerald-900/15 text-[10.5px]">
                    <span className="text-slate-500 font-semibold">
                      الشهادات المرفقة:{' '}
                    </span>
                    <span className="font-semibold text-[#14532D]">
                      {ed.certificates || '—'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {invoice.projectTitle && (
              <div
                className="px-3 py-2 border text-xs flex flex-wrap items-center justify-between gap-2"
                style={{
                  borderColor: `${accent.hex}35`,
                  backgroundColor: accent.softBg,
                }}
              >
                <div className="min-w-0">
                  <span className="font-bold" style={{color: accent.hex}}>
                    موضوع التعاقد / البيان:{' '}
                  </span>
                  <span className="font-medium text-slate-900 break-words">
                    {invoice.projectTitle}
                  </span>
                </div>
                <div
                  className="shrink-0 font-mono text-xs font-bold"
                  style={{color: accent.hex}}
                >
                  {invoice.status === 'paid' ? 'مدفوع' : 'الإجمالي'}:{' '}
                  <span dir="ltr">
                    {formatCurrency(totals.total, invoice.currency)}
                  </span>
                </div>
              </div>
            )}

            {/* 3. Freight Manifest Style Line Items Table */}
            <div
              className="border overflow-x-auto max-w-full"
              style={{borderColor: `${accent.hex}45`}}
            >
              <table className="w-full min-w-[540px] border-collapse text-right">
                <thead>
                  <tr
                    className="text-white text-[10.5px] font-bold"
                    style={{backgroundColor: accent.hex}}
                  >
                    <th className="py-2 pr-2.5 pl-2 w-[13%] border-l border-white/20">
                      الكود
                    </th>
                    <th className="py-2 px-2 w-[37%] border-l border-white/20">
                      وصف البضاعة / الخدمة والمواصفات
                    </th>
                    <th className="py-2 px-1.5 text-center w-[10%] border-l border-white/20">
                      الوحدة
                    </th>
                    <th className="py-2 px-1.5 text-left w-[10%] border-l border-white/20">
                      الكمية
                    </th>
                    <th className="py-2 px-1.5 text-left w-[14%] border-l border-white/20">
                      السعر
                    </th>
                    <th className="py-2 pr-2 pl-2.5 text-left w-[16%]">
                      الإجمالي
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {invoice.items.map((item) => {
                    const lineTotal = calculateLineTotal(
                      item.quantity,
                      item.rate
                    );
                    return (
                      <tr key={item.id} className="align-top">
                        <td
                          dir="ltr"
                          className="py-2.5 pr-2.5 pl-2 font-mono text-[11px] text-slate-600 text-right border-l border-slate-200"
                        >
                          {item.code || '—'}
                        </td>
                        <td className="py-2.5 px-2 border-l border-slate-200">
                          <div className="font-semibold text-slate-900">
                            {item.description || 'صنف بدون عنوان'}
                          </div>
                          {item.details && (
                            <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                              {item.details}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-1.5 text-center text-slate-700 border-l border-slate-200">
                          {item.unit || 'وحدة'}
                        </td>
                        <td
                          dir="ltr"
                          className="py-2.5 px-1.5 text-left font-mono text-slate-700 tabular-nums border-l border-slate-200"
                        >
                          {item.quantity}
                        </td>
                        <td
                          dir="ltr"
                          className="py-2.5 px-1.5 text-left font-mono text-slate-700 tabular-nums border-l border-slate-200"
                        >
                          {formatCurrency(item.rate, invoice.currency)}
                        </td>
                        <td
                          dir="ltr"
                          className="py-2.5 pr-2 pl-2.5 text-left font-mono font-semibold text-slate-900 tabular-nums"
                        >
                          {formatCurrency(lineTotal, invoice.currency)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* 3B. Meal Components Table & Daily Supply Quantities (if defined) */}
            {invoice.mealComponents && invoice.mealComponents.length > 0 && (
              <div
                className="border overflow-hidden"
                style={{borderColor: `${accent.hex}45`}}
              >
                <div
                  className="px-3 py-1.5 text-white text-[10.5px] font-bold flex flex-wrap items-center justify-between gap-2"
                  style={{backgroundColor: accent.secondaryHex}}
                >
                  <span>أولاً: تفاصيل ومكونات الوجبة اليومية</span>
                  <span dir="ltr" className="font-mono text-[9.5px] opacity-90">
                    DAILY MEAL SPECIFICATION
                  </span>
                </div>
                <table className="w-full border-collapse text-right text-xs">
                  <thead>
                    <tr
                      className="text-[10.5px] font-bold border-b"
                      style={{
                        backgroundColor: accent.softBg,
                        color: accent.hex,
                        borderColor: `${accent.hex}35`,
                      }}
                    >
                      <th className="py-1.5 px-2.5 w-12 text-center border-l border-slate-200">
                        م
                      </th>
                      <th className="py-1.5 px-3 border-l border-slate-200">
                        الصنف الغذائي
                      </th>
                      <th className="py-1.5 px-3 w-[38%]">الوزن / الكمية</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {invoice.mealComponents.map((comp, idx) => (
                      <tr key={comp.id}>
                        <td className="py-1.5 px-2.5 text-center font-mono text-slate-600 border-l border-slate-200">
                          {idx + 1}
                        </td>
                        <td className="py-1.5 px-3 font-semibold text-slate-900 border-l border-slate-200">
                          {comp.item || '—'}
                        </td>
                        <td className="py-1.5 px-3 font-medium text-slate-800">
                          {comp.quantityOrWeight || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {invoice.supplyScheduleNote && (
                  <div
                    className="px-3 py-2 border-t text-[11px] font-medium text-slate-800"
                    style={{
                      borderColor: `${accent.hex}35`,
                      backgroundColor: accent.softBg,
                    }}
                  >
                    <span className="font-bold" style={{color: accent.hex}}>
                      ثانياً: الكميات ودورية التوريد:{' '}
                    </span>
                    <span>{invoice.supplyScheduleNote}</span>
                  </div>
                )}
              </div>
            )}

            {!invoice.mealComponents?.length && invoice.supplyScheduleNote && (
              <div
                className="px-3 py-2 border text-[11px] font-medium text-slate-800"
                style={{
                  borderColor: `${accent.hex}35`,
                  backgroundColor: accent.softBg,
                }}
              >
                <span className="font-bold" style={{color: accent.hex}}>
                  بيان الكميات ودورية التوريد:{' '}
                </span>
                <span>{invoice.supplyScheduleNote}</span>
              </div>
            )}

            {/* 4. Totals & Payment Instructions Split Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
              <div
                className="sm:col-span-7 border p-3 text-[11px] text-slate-600 space-y-2 min-w-0"
                style={{borderColor: `${accent.hex}35`}}
              >
                {invoice.paymentTerms && (
                  <div>
                    <div
                      className="font-bold text-[10px] mb-0.5"
                      style={{color: accent.hex}}
                    >
                      شروط السداد والحسابات البنكية المعتمدة
                    </div>
                    <p className="whitespace-pre-line leading-relaxed break-words">
                      {invoice.paymentTerms}
                    </p>
                  </div>
                )}
                {invoice.notes && (
                  <div className="pt-1.5 border-t border-slate-200">
                    <div
                      className="font-bold text-[10px] mb-0.5"
                      style={{color: accent.hex}}
                    >
                      ملاحظات الشحن والتوريد
                    </div>
                    <p className="whitespace-pre-line leading-relaxed break-words">
                      {invoice.notes}
                    </p>
                  </div>
                )}
              </div>

              <div
                className="sm:col-span-5 border p-3.5 space-y-2 text-xs min-w-0"
                style={{
                  borderColor: `${accent.hex}45`,
                  backgroundColor: accent.softBg,
                }}
              >
                <div className="flex items-center justify-between text-slate-600">
                  <span>المجموع الفرعي</span>
                  <span
                    dir="ltr"
                    className="font-mono tabular-nums text-slate-900"
                  >
                    {formatCurrency(totals.subtotal, invoice.currency)}
                  </span>
                </div>

                {totals.discountAmount > 0 && (
                  <div className="flex items-center justify-between text-slate-600">
                    <span>
                      الخصم
                      {invoice.discountType === 'percent'
                        ? ` (${invoice.discountValue}%)`
                        : ''}
                    </span>
                    <span
                      dir="ltr"
                      className="font-mono tabular-nums text-emerald-700"
                    >
                      −{formatCurrency(totals.discountAmount, invoice.currency)}
                    </span>
                  </div>
                )}

                {(invoice.taxRate > 0 || totals.taxAmount > 0) && (
                  <div className="flex items-center justify-between text-slate-600">
                    <span>
                      {invoice.taxLabel || 'الضريبة'} ({invoice.taxRate}% ·{' '}
                      {invoice.taxMode === 'inclusive' ? 'شامل' : 'غير شامل'})
                    </span>
                    <span
                      dir="ltr"
                      className="font-mono tabular-nums text-slate-900"
                    >
                      {formatCurrency(totals.taxAmount, invoice.currency)}
                    </span>
                  </div>
                )}

                <div
                  className="pt-2.5 mt-1 border-t-2 flex items-center justify-between gap-2"
                  style={{borderColor: accent.hex}}
                >
                  <span className="font-display text-sm font-bold text-slate-900">
                    {invoice.status === 'paid'
                      ? 'الإجمالي المدفوع'
                      : invoice.docType === 'quote'
                        ? 'إجمالي العرض التجاري'
                        : 'الإجمالي النهائي'}
                  </span>
                  <span
                    dir="ltr"
                    className="font-mono text-base font-bold tabular-nums"
                    style={{color: accent.hex}}
                  >
                    {formatCurrency(totals.total, invoice.currency)}
                  </span>
                </div>

                {invoice.vatExclusionNote && (
                  <div className="pt-1.5 border-t border-slate-300/70 text-[10.5px] font-semibold text-amber-900">
                    {invoice.vatExclusionNote}
                  </div>
                )}
              </div>
            </div>

            {/* 4B. Supplier Commitments & Closing Statement */}
            {((invoice.supplierCommitments &&
              invoice.supplierCommitments.length > 0) ||
              invoice.closingStatement) && (
              <div
                className="border overflow-hidden"
                style={{borderColor: `${accent.hex}45`}}
              >
                {invoice.supplierCommitments &&
                  invoice.supplierCommitments.length > 0 && (
                    <div className="p-3 space-y-1.5 bg-white">
                      <div
                        className="text-[11px] font-bold"
                        style={{color: accent.hex}}
                      >
                        رابعاً: التزامات الشركة الموردة
                      </div>
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-slate-800">
                        {invoice.supplierCommitments.map((c, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <span
                              className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-100 text-[#14532D] font-bold text-[10px] shrink-0 mt-0.5"
                              aria-hidden="true"
                            >
                              ✓
                            </span>
                            <span>{c}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                {invoice.closingStatement && (
                  <div
                    className="px-3 py-2 border-t text-[11px] font-semibold text-center leading-relaxed"
                    style={{
                      borderColor: `${accent.hex}35`,
                      backgroundColor: accent.softBg,
                      color: accent.darkHex,
                    }}
                  >
                    «{invoice.closingStatement}»
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 5. Electronic Signature & QR Verification Block */}
          {invoice.showElectronicSignature && (
            <div className="mt-5">
              <ElectronicSignatureBlock
                sender={invoice.sender}
                accentColor={invoice.accentColor}
                recipientLabel="ختم وتوقيع المستلم / المراجعة"
              />
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
