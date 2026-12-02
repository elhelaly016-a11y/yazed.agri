import {useMemo, useRef, useState} from 'react';
import {Check, Download, Printer} from 'lucide-react';
import {
  ACCENT_COLORS,
  AccentColorKey,
  ACTIVITY_CATEGORIES,
  ActivityCategory,
  CurrencyCode,
  DOCUMENT_TYPES,
  Invoice,
  OperationalReport,
  PAYMENT_METHODS,
  ReportType,
  SenderProfile,
} from '../types/invoice';
import {
  calculateInvoiceTotals,
  formatCurrency,
  formatDateShort,
} from '../utils/invoiceMath';
import {exportElementToPdf} from '../utils/pdfExport';
import {BillOfLadingHeader} from './BillOfLadingHeader';
import {ElectronicSignatureBlock} from './ElectronicSignatureBlock';
import {StatusIndicator} from './StatusControl';

interface ReportsWorkspaceProps {
  invoices: Invoice[];
  sender: SenderProfile;
  report: OperationalReport;
  onChangeReport: (updated: OperationalReport) => void;
}

const REPORT_TYPES: Record<ReportType, string> = {
  revenue_cost_center: 'تقرير الإيرادات ومراكز التكلفة',
  receivables_status: 'تقرير الدورة التجارية (RFQ / QT / PO / INV)',
  catering_agro_operations: 'تقرير عمليات التوريد وحصاد النيل الأخضر والشحن',
};

const inputBaseClass =
  'w-full max-w-full min-w-0 px-3 py-2 text-base lg:text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/15 focus:border-[#0B2545] transition-colors';

const labelBaseClass = 'block text-xs font-medium text-slate-600 mb-1.5';

function sumByCurrency(
  items: Invoice[]
): Array<{currency: CurrencyCode; amount: number}> {
  const map = new Map<CurrencyCode, number>();
  for (const inv of items) {
    const val = calculateInvoiceTotals(inv).total;
    map.set(inv.currency, (map.get(inv.currency) ?? 0) + val);
  }
  return Array.from(map.entries()).map(([currency, amount]) => ({
    currency,
    amount,
  }));
}

function formatMultiCurrency(
  entries: Array<{currency: CurrencyCode; amount: number}>
): string {
  if (entries.length === 0) return '0.00 ج.م';
  return entries.map((e) => formatCurrency(e.amount, e.currency)).join(' + ');
}

export function ReportsWorkspace({
  invoices,
  sender,
  report,
  onChangeReport,
}: ReportsWorkspaceProps) {
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const sheetRef = useRef<HTMLElement>(null);

  const accent = ACCENT_COLORS[report.accentColor] ?? ACCENT_COLORS.maritime;

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (
        report.activityFilter !== 'all' &&
        inv.activityCategory !== report.activityFilter
      ) {
        return false;
      }
      if (report.periodStart && inv.issueDate < report.periodStart) {
        return false;
      }
      if (report.periodEnd && inv.issueDate > report.periodEnd) {
        return false;
      }
      return true;
    });
  }, [invoices, report.activityFilter, report.periodStart, report.periodEnd]);

  const costCenterRows = useMemo(() => {
    return (Object.keys(ACTIVITY_CATEGORIES) as ActivityCategory[]).map(
      (cat) => {
        const subset = filteredInvoices.filter(
          (i) => i.activityCategory === cat
        );
        const paid = subset.filter((i) => i.status === 'paid');
        const sent = subset.filter((i) => i.status === 'sent');
        return {
          cat,
          meta: ACTIVITY_CATEGORIES[cat],
          count: subset.length,
          paidStr: formatMultiCurrency(sumByCurrency(paid)),
          sentStr: formatMultiCurrency(sumByCurrency(sent)),
          totalStr: formatMultiCurrency(sumByCurrency(subset)),
        };
      }
    );
  }, [filteredInvoices]);

  const handleExportPdf = async () => {
    if (!sheetRef.current) return;
    setExporting(true);
    try {
      await exportElementToPdf(
        sheetRef.current,
        report.reportNumber || 'operational_report'
      );
      setExported(true);
      setTimeout(() => setExported(false), 2000);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="max-w-[1440px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 min-w-0">
      {/* Left Pane: Report Builder Controls */}
      <div className="no-print lg:col-span-5 bg-white lg:border-l border-slate-200 px-3 sm:px-6 lg:px-8 py-6 space-y-6 min-w-0">
        <div>
          <h1 className="font-display text-lg font-bold text-[#0B2545]">
            إعداد التقارير المالية والتشغيلية
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            توليد تقارير رسمية مستخلصة من دورة المستندات ومشروع حصاد النيل
            الأخضر
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2 min-w-0">
            <label htmlFor="rep-type" className={labelBaseClass}>
              نوع التقرير
            </label>
            <select
              id="rep-type"
              value={report.type}
              onChange={(e) => {
                const nextType = e.target.value as ReportType;
                onChangeReport({
                  ...report,
                  type: nextType,
                  title: REPORT_TYPES[nextType],
                });
              }}
              className={inputBaseClass}
            >
              {(Object.keys(REPORT_TYPES) as ReportType[]).map((key) => (
                <option key={key} value={key}>
                  {REPORT_TYPES[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label htmlFor="rep-num" className={labelBaseClass}>
              رقم التقرير
            </label>
            <input
              id="rep-num"
              type="text"
              dir="ltr"
              value={report.reportNumber}
              onChange={(e) =>
                onChangeReport({...report, reportNumber: e.target.value})
              }
              className={`${inputBaseClass} font-mono text-right`}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="rep-sector" className={labelBaseClass}>
              نطاق النشاط (مركز التكلفة)
            </label>
            <select
              id="rep-sector"
              value={report.activityFilter}
              onChange={(e) =>
                onChangeReport({
                  ...report,
                  activityFilter: e.target.value as 'all' | ActivityCategory,
                })
              }
              className={inputBaseClass}
            >
              <option value="all">جميع الأنشطة والقطاعات</option>
              {(Object.keys(ACTIVITY_CATEGORIES) as ActivityCategory[]).map(
                (key) => (
                  <option key={key} value={key}>
                    {ACTIVITY_CATEGORIES[key].shortLabel}
                  </option>
                )
              )}
            </select>
          </div>

          <div className="min-w-0">
            <label htmlFor="rep-start" className={labelBaseClass}>
              من تاريخ
            </label>
            <input
              id="rep-start"
              type="date"
              value={report.periodStart}
              onChange={(e) =>
                onChangeReport({...report, periodStart: e.target.value})
              }
              className={`${inputBaseClass} font-mono`}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="rep-end" className={labelBaseClass}>
              إلى تاريخ
            </label>
            <input
              id="rep-end"
              type="date"
              value={report.periodEnd}
              onChange={(e) =>
                onChangeReport({...report, periodEnd: e.target.value})
              }
              className={`${inputBaseClass} font-mono`}
            />
          </div>

          <div className="sm:col-span-2 min-w-0">
            <label htmlFor="rep-title" className={labelBaseClass}>
              عنوان التقرير
            </label>
            <input
              id="rep-title"
              type="text"
              value={report.title}
              onChange={(e) =>
                onChangeReport({...report, title: e.target.value})
              }
              className={inputBaseClass}
            />
          </div>

          <div className="sm:col-span-2 min-w-0">
            <label htmlFor="rep-summary" className={labelBaseClass}>
              الملخص التنفيذي
            </label>
            <textarea
              id="rep-summary"
              rows={4}
              value={report.executiveSummary}
              onChange={(e) =>
                onChangeReport({...report, executiveSummary: e.target.value})
              }
              className={inputBaseClass}
            />
          </div>

          <div className="sm:col-span-2 min-w-0">
            <label htmlFor="rep-rec" className={labelBaseClass}>
              التوصيات والقرارات التشغيلية
            </label>
            <textarea
              id="rep-rec"
              rows={4}
              value={report.recommendations}
              onChange={(e) =>
                onChangeReport({...report, recommendations: e.target.value})
              }
              className={inputBaseClass}
            />
          </div>
        </div>
      </div>

      {/* Right Pane: Live Print-Ready Report Preview */}
      <div className="print-only-container lg:col-span-7 px-3 sm:px-6 lg:px-8 py-6 min-w-0 max-w-full">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-200/90">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              {(Object.keys(ACCENT_COLORS) as AccentColorKey[]).map((key) => {
                const color = ACCENT_COLORS[key];
                const active = report.accentColor === key;
                return (
                  <button
                    key={key}
                    type="button"
                    title={color.name}
                    onClick={() =>
                      onChangeReport({...report, accentColor: key})
                    }
                    className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                      active
                        ? 'ring-2 ring-offset-2 ring-[#0B2545] scale-105'
                        : 'hover:scale-105'
                    }`}
                    style={{backgroundColor: color.hex}}
                  />
                );
              })}
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={report.showElectronicSignature}
                onChange={(e) =>
                  onChangeReport({
                    ...report,
                    showElectronicSignature: e.target.checked,
                  })
                }
                className="w-3.5 h-3.5 rounded accent-[#0B2545]"
              />
              <span>التوقيع الإلكتروني</span>
            </label>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة</span>
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#0B2545] rounded-lg hover:bg-[#13315C] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {exported ? (
                <>
                  <Check className="w-3.5 h-3.5 text-sky-300" />
                  <span>تم تحميل PDF</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>{exporting ? 'جاري التصدير…' : 'تصدير PDF'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        <article
          ref={sheetRef}
          dir="rtl"
          className="invoice-paper-sheet bg-white border border-slate-300 shadow-[0_2px_10px_rgba(11,37,69,0.06),0_20px_48px_-12px_rgba(11,37,69,0.14)] mx-auto w-full max-w-[794px] lg:min-h-[960px] flex flex-col justify-between p-3.5 sm:p-8"
        >
          <div className="space-y-5 min-w-0">
            <BillOfLadingHeader
              sender={sender}
              accentColor={report.accentColor}
              documentTypeAr="تقرير مالي وتشغيلي رسمي"
              documentTypeEn="OPERATIONAL & FINANCIAL REPORT"
              documentNumber={report.reportNumber}
              referenceLabel="الفترة المشمولة"
              referenceValue={`${formatDateShort(
                report.periodStart
              )} — ${formatDateShort(report.periodEnd)}`}
              isAgroExport={report.activityFilter === 'agro'}
              showEnglishName
              metaRows={[
                {label: 'عدد المستندات', value: String(filteredInvoices.length)},
                {
                  label: 'القطاع',
                  value:
                    report.activityFilter === 'all'
                      ? 'كافة القطاعات'
                      : ACTIVITY_CATEGORIES[report.activityFilter].shortLabel,
                },
              ]}
              logoError={logoError}
              onLogoError={() => setLogoError(true)}
            />

            <div
              className="border p-3.5"
              style={{
                borderColor: `${accent.hex}40`,
                backgroundColor: accent.softBg,
              }}
            >
              <h2
                className="font-display text-base font-bold break-words"
                style={{color: accent.hex}}
              >
                {report.title}
              </h2>
              {report.executiveSummary && (
                <p className="text-xs text-slate-700 leading-relaxed mt-2 whitespace-pre-line break-words">
                  {report.executiveSummary}
                </p>
              )}
            </div>

            {/* Report Table */}
            {report.type === 'revenue_cost_center' && (
              <div
                className="border overflow-x-auto max-w-full"
                style={{borderColor: `${accent.hex}45`}}
              >
                <table className="w-full min-w-[520px] border-collapse text-right text-xs">
                  <thead>
                    <tr
                      className="text-white text-[11px]"
                      style={{backgroundColor: accent.hex}}
                    >
                      <th className="py-2 px-2.5 border-l border-white/20">
                        مركز التكلفة / النشاط
                      </th>
                      <th className="py-2 px-2 text-center border-l border-white/20">
                        المستندات
                      </th>
                      <th className="py-2 px-2 text-left border-l border-white/20">
                        المحصل (مدفوعة)
                      </th>
                      <th className="py-2 px-2 text-left border-l border-white/20">
                        المُرسل (آجل)
                      </th>
                      <th className="py-2 px-2.5 text-left">إجمالي النشاط</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {costCenterRows.map((row) => (
                      <tr key={row.cat}>
                        <td className="py-2.5 px-2.5 border-l border-slate-200">
                          <div className="font-semibold text-slate-900">
                            {row.meta.label}
                          </div>
                          <div className="font-mono text-[10px] text-slate-500">
                            {row.meta.costCenterCode}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono border-l border-slate-200">
                          {row.count}
                        </td>
                        <td
                          dir="ltr"
                          className="py-2.5 px-2 text-left font-mono text-emerald-700 tabular-nums border-l border-slate-200"
                        >
                          {row.paidStr}
                        </td>
                        <td
                          dir="ltr"
                          className="py-2.5 px-2 text-left font-mono text-amber-700 tabular-nums border-l border-slate-200"
                        >
                          {row.sentStr}
                        </td>
                        <td
                          dir="ltr"
                          className="py-2.5 px-2.5 text-left font-mono font-bold text-slate-900 tabular-nums"
                        >
                          {row.totalStr}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {report.type === 'receivables_status' && (
              <div
                className="border overflow-x-auto max-w-full"
                style={{borderColor: `${accent.hex}45`}}
              >
                <table className="w-full min-w-[540px] border-collapse text-right text-xs">
                  <thead>
                    <tr
                      className="text-white text-[11px]"
                      style={{backgroundColor: accent.hex}}
                    >
                      <th className="py-2 px-2 border-l border-white/20">
                        الكود / المرحلة
                      </th>
                      <th className="py-2 px-2 border-l border-white/20">
                        العميل والنشاط
                      </th>
                      <th className="py-2 px-2 border-l border-white/20">
                        الاستحقاق
                      </th>
                      <th className="py-2 px-2 border-l border-white/20">
                        الحالة
                      </th>
                      <th className="py-2 px-2 text-left">القيمة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredInvoices.map((inv) => {
                      const docMeta = DOCUMENT_TYPES[inv.docType ?? 'invoice'];
                      return (
                        <tr key={inv.id}>
                          <td
                            dir="ltr"
                            className="py-2 px-2 font-mono text-[11px] text-right border-l border-slate-200"
                          >
                            <div className="font-semibold text-slate-900">
                              {inv.invoiceNumber}
                            </div>
                            <div className="text-[9.5px] text-slate-500">
                              {docMeta.prefix}
                              {inv.linkedRefNumber
                                ? ` ← ${inv.linkedRefNumber}`
                                : ''}
                            </div>
                          </td>
                          <td className="py-2 px-2 border-l border-slate-200">
                            <div className="font-semibold text-slate-900">
                              {inv.client.name}
                            </div>
                            <div className="text-[10.5px] text-slate-500">
                              {PAYMENT_METHODS[inv.paymentMethod]}
                            </div>
                          </td>
                          <td className="py-2 px-2 text-[11px] border-l border-slate-200">
                            {formatDateShort(inv.dueDate)}
                          </td>
                          <td className="py-2 px-2 border-l border-slate-200">
                            <StatusIndicator status={inv.status} />
                          </td>
                          <td
                            dir="ltr"
                            className="py-2 px-2 text-left font-mono font-semibold tabular-nums"
                          >
                            {formatCurrency(
                              calculateInvoiceTotals(inv).total,
                              inv.currency
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {report.type === 'catering_agro_operations' && (
              <div
                className="border overflow-x-auto max-w-full"
                style={{borderColor: `${accent.hex}45`}}
              >
                <table className="w-full min-w-[540px] border-collapse text-right text-xs">
                  <thead>
                    <tr
                      className="text-white text-[11px]"
                      style={{backgroundColor: accent.hex}}
                    >
                      <th className="py-2 px-2 border-l border-white/20">
                        الكود / البوليصة
                      </th>
                      <th className="py-2 px-2 border-l border-white/20">
                        التحميل والتسليم
                      </th>
                      <th className="py-2 px-2 border-l border-white/20">
                        الناقل / التبريد
                      </th>
                      <th className="py-2 px-2 text-center">الأصناف</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredInvoices.map((inv) => (
                      <tr key={inv.id}>
                        <td
                          dir="ltr"
                          className="py-2 px-2 font-mono text-[11px] text-right border-l border-slate-200"
                        >
                          <div className="font-semibold text-slate-900">
                            {inv.invoiceNumber}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {inv.brandSector}
                          </div>
                        </td>
                        <td className="py-2 px-2 border-l border-slate-200">
                          <div className="font-semibold text-slate-900">
                            من: {inv.portOfLoading || '—'}
                          </div>
                          <div className="text-[11px] text-slate-600">
                            إلى: {inv.deliveryLocation || '—'}
                          </div>
                        </td>
                        <td className="py-2 px-2 text-[11px] border-l border-slate-200">
                          <div>{inv.carrierOrVessel || '—'}</div>
                          <div className="text-slate-500">
                            {inv.exportDetails?.containerTemp
                              ? `تبريد: ${inv.exportDetails.containerTemp}`
                              : inv.incoterms}
                          </div>
                        </td>
                        <td className="py-2 px-2 text-center font-mono">
                          {inv.items.length}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {report.recommendations && (
              <div
                className="border p-3.5 text-xs text-slate-700"
                style={{borderColor: `${accent.hex}35`}}
              >
                <div
                  className="font-bold text-[11px] mb-1.5"
                  style={{color: accent.hex}}
                >
                  التوصيات والمتابعة التنفيذية
                </div>
                <p className="whitespace-pre-line leading-relaxed break-words">
                  {report.recommendations}
                </p>
              </div>
            )}
          </div>

          {report.showElectronicSignature && (
            <div className="mt-6">
              <ElectronicSignatureBlock
                sender={sender}
                accentColor={report.accentColor}
                showRecipientLine={false}
              />
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
