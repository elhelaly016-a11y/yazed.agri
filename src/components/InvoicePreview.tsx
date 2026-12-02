import {useRef, useState} from 'react';
import {ArrowLeft, Check, Download, Printer, Sprout} from 'lucide-react';
import {
  ACCENT_COLORS,
  AccentColorKey,
  ACTIVITY_CATEGORIES,
  DOCUMENT_TYPES,
  Invoice,
  PAYMENT_METHODS,
} from '../types/invoice';
import {
  calculateInvoiceTotals,
  calculateLineTotal,
  formatCurrency,
  formatDateShort,
} from '../utils/invoiceMath';
import {exportInvoiceToPdf} from '../utils/pdfExport';
import {BillOfLadingHeader} from './BillOfLadingHeader';
import {ElectronicSignatureBlock} from './ElectronicSignatureBlock';
import {STATUS_META} from './StatusControl';

interface InvoicePreviewProps {
  invoice: Invoice;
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
  onPromoteDocument,
  onUpdateAppearance,
}: InvoicePreviewProps) {
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState(false);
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
        </div>
      </div>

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
              </div>
            </div>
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
