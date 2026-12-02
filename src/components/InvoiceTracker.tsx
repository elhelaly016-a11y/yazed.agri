import {useMemo, useState} from 'react';
import {
  ArrowLeft,
  Copy,
  Download,
  FilePlus2,
  Search,
  Trash2,
} from 'lucide-react';
import {
  ACTIVITY_CATEGORIES,
  ActivityCategory,
  CurrencyCode,
  DOCUMENT_TYPES,
  DocumentType,
  Invoice,
  InvoiceStatus,
  PAYMENT_METHODS,
} from '../types/invoice';
import {
  calculateInvoiceTotals,
  formatCurrency,
  formatDateShort,
} from '../utils/invoiceMath';
import {exportInvoiceToPdf} from '../utils/pdfExport';
import {StatusIndicator} from './StatusControl';

export type StatusFilter = 'all' | InvoiceStatus;
export type DocTypeFilter = 'all' | DocumentType;
export type ActivityFilter = 'all' | ActivityCategory;
type SortKey = 'newest' | 'due' | 'amount';

interface InvoiceTrackerProps {
  invoices: Invoice[];
  activeFilter: StatusFilter;
  onFilterChange: (filter: StatusFilter) => void;
  onOpenInvoice: (id: string) => void;
  onPromoteDocument: (id: string) => void;
  onUpdateStatus: (id: string, status: InvoiceStatus) => void;
  onDuplicateInvoice: (id: string) => void;
  onDeleteInvoice: (id: string) => void;
  onCreateNew: (docType?: DocumentType) => void;
}

function summarizeByCurrency(
  list: Invoice[]
): Array<{currency: CurrencyCode; amount: number}> {
  const map = new Map<CurrencyCode, number>();
  for (const inv of list) {
    const total = calculateInvoiceTotals(inv).total;
    map.set(inv.currency, (map.get(inv.currency) ?? 0) + total);
  }
  return Array.from(map.entries()).map(([currency, amount]) => ({
    currency,
    amount,
  }));
}

function formatCurrencySummary(
  entries: Array<{currency: CurrencyCode; amount: number}>
): string {
  if (entries.length === 0) return '0.00 ج.م';
  return entries.map((e) => formatCurrency(e.amount, e.currency)).join(' + ');
}

export function InvoiceTracker({
  invoices,
  activeFilter,
  onFilterChange,
  onOpenInvoice,
  onPromoteDocument,
  onUpdateStatus,
  onDuplicateInvoice,
  onDeleteInvoice,
  onCreateNew,
}: InvoiceTrackerProps) {
  const [docTypeFilter, setDocTypeFilter] = useState<DocTypeFilter>('all');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('newest');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const docCounts = useMemo(() => {
    return {
      all: invoices.length,
      rfq: invoices.filter((i) => i.docType === 'rfq').length,
      quote: invoices.filter((i) => i.docType === 'quote').length,
      po: invoices.filter((i) => i.docType === 'po').length,
      invoice: invoices.filter((i) => (i.docType ?? 'invoice') === 'invoice')
        .length,
    };
  }, [invoices]);

  const statusCounts = useMemo(() => {
    return {
      all: invoices.length,
      draft: invoices.filter((i) => i.status === 'draft').length,
      sent: invoices.filter((i) => i.status === 'sent').length,
      paid: invoices.filter((i) => i.status === 'paid').length,
    };
  }, [invoices]);

  const paidInvoicesSummary = useMemo(
    () =>
      formatCurrencySummary(
        summarizeByCurrency(
          invoices.filter(
            (i) => (i.docType ?? 'invoice') === 'invoice' && i.status === 'paid'
          )
        )
      ),
    [invoices]
  );

  const openInvoicesSummary = useMemo(
    () =>
      formatCurrencySummary(
        summarizeByCurrency(
          invoices.filter(
            (i) => (i.docType ?? 'invoice') === 'invoice' && i.status !== 'paid'
          )
        )
      ),
    [invoices]
  );

  const pipelineSummary = useMemo(
    () =>
      formatCurrencySummary(
        summarizeByCurrency(
          invoices.filter((i) => (i.docType ?? 'invoice') !== 'invoice')
        )
      ),
    [invoices]
  );

  const sectorSummaries = useMemo(() => {
    return (Object.keys(ACTIVITY_CATEGORIES) as ActivityCategory[]).map(
      (cat) => ({
        key: cat,
        label: ACTIVITY_CATEGORIES[cat].shortLabel,
        code: ACTIVITY_CATEGORIES[cat].costCenterCode,
        count: invoices.filter((i) => i.activityCategory === cat).length,
        totalStr: formatCurrencySummary(
          summarizeByCurrency(
            invoices.filter((i) => i.activityCategory === cat)
          )
        ),
      })
    );
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = invoices.filter((inv) => {
      const currentType = inv.docType ?? 'invoice';
      if (docTypeFilter !== 'all' && currentType !== docTypeFilter) return false;
      if (activeFilter !== 'all' && inv.status !== activeFilter) return false;
      if (activityFilter !== 'all' && inv.activityCategory !== activityFilter)
        return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        (inv.linkedRefNumber || '').toLowerCase().includes(q) ||
        inv.blReference.toLowerCase().includes(q) ||
        inv.client.name.toLowerCase().includes(q) ||
        inv.projectTitle.toLowerCase().includes(q) ||
        inv.deliveryLocation.toLowerCase().includes(q) ||
        inv.brandSector.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'amount') {
        return (
          calculateInvoiceTotals(b).total - calculateInvoiceTotals(a).total
        );
      }
      if (sortBy === 'due') {
        return (a.dueDate || '').localeCompare(b.dueDate || '');
      }
      return (b.issueDate || '').localeCompare(a.issueDate || '');
    });
  }, [
    invoices,
    docTypeFilter,
    activeFilter,
    activityFilter,
    searchQuery,
    sortBy,
  ]);

  const docTypeTabs: Array<{id: DocTypeFilter; label: string; count: number}> =
    [
      {id: 'all', label: 'كل المراحل', count: docCounts.all},
      {id: 'rfq', label: 'طلب عرض سعر (RFQ)', count: docCounts.rfq},
      {id: 'quote', label: 'عرض سعر (QT)', count: docCounts.quote},
      {id: 'po', label: 'أمر توريد (PO)', count: docCounts.po},
      {id: 'invoice', label: 'فاتورة (INV)', count: docCounts.invoice},
    ];

  const statusTabs: Array<{id: StatusFilter; label: string; count: number}> = [
    {id: 'all', label: 'الكل', count: statusCounts.all},
    {id: 'draft', label: 'مسودة', count: statusCounts.draft},
    {id: 'sent', label: 'مُرسلة', count: statusCounts.sent},
    {id: 'paid', label: 'مدفوعة', count: statusCounts.paid},
  ];

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="max-w-[1320px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-5 sm:space-y-6">
      {/* Page Heading, Pipeline & Invoiced Summary + Cost-Center Breakdown */}
      <div className="bg-white border border-slate-300 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-l from-[#EFF4F9] to-white">
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-bold text-[#0B2545]">
              متابعة المستندات: RFQ ← عرض سعر ← PO ← فاتورة
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              تتبّع التسلسل التجاري الكامل من طلب عرض السعر حتى الفاتورة
              والتحصيل، مع دعم حصاد النيل الأخضر
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onCreateNew('rfq')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0B2545] bg-white border border-[#0B2545]/30 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>+ طلب عرض سعر</span>
            </button>
            <button
              type="button"
              onClick={() => onCreateNew('invoice')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0B2545] rounded-lg hover:bg-[#13315C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>+ فاتورة جديدة</span>
            </button>
          </div>
        </div>

        {/* Separated Invoiced vs Pipeline Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-200">
          <div className="px-4 sm:px-6 py-4 min-w-0">
            <div className="text-xs font-medium text-slate-500">
              الفواتير المحصّلة والمدفوعة (INV)
            </div>
            <div
              dir="ltr"
              className="font-mono text-base sm:text-lg font-bold text-emerald-700 tabular-nums mt-1 text-right break-words"
            >
              {paidInvoicesSummary}
            </div>
          </div>

          <div className="px-4 sm:px-6 py-4 min-w-0">
            <div className="text-xs font-medium text-slate-500">
              فواتير مفتوحة / مستحقة (INV)
            </div>
            <div
              dir="ltr"
              className="font-mono text-base sm:text-lg font-bold text-amber-700 tabular-nums mt-1 text-right break-words"
            >
              {openInvoicesSummary}
            </div>
          </div>

          <div className="px-4 sm:px-6 py-4 min-w-0">
            <div className="text-xs font-medium text-slate-500">
              قيد الدورة (RFQ / QT / PO · {docCounts.rfq + docCounts.quote + docCounts.po})
            </div>
            <div
              dir="ltr"
              className="font-mono text-base sm:text-lg font-bold text-[#0B2545] tabular-nums mt-1 text-right break-words"
            >
              {pipelineSummary}
            </div>
          </div>
        </div>

        {/* Cost Center Revenue Split */}
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-200 border-t border-slate-200 bg-[#F4F7FA]">
          {sectorSummaries.map((sec) => (
            <button
              key={sec.key}
              type="button"
              onClick={() =>
                setActivityFilter((prev) =>
                  prev === sec.key ? 'all' : sec.key
                )
              }
              className={`px-4 sm:px-6 py-3.5 text-right transition-colors cursor-pointer min-w-0 ${
                activityFilter === sec.key
                  ? 'bg-[#EFF4F9]'
                  : 'hover:bg-slate-100/80'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#0B2545] truncate">
                  {sec.label}
                </span>
                <span className="font-mono text-[11px] text-slate-500 shrink-0">
                  {sec.code} · {sec.count}
                </span>
              </div>
              <div
                dir="ltr"
                className="font-mono text-sm font-semibold text-slate-900 tabular-nums mt-1 text-right break-words"
              >
                {sec.totalStr}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Document Stage Pipeline Filter Tabs */}
      <div className="overflow-x-auto max-w-full pb-1">
        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-200/80 rounded-lg min-w-max"
          role="tablist"
          aria-label="تصفية حسب المرحلة التجارية"
        >
          {docTypeTabs.map((tab) => {
            const active = docTypeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setDocTypeFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0B2545] text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Status, Sector & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 max-w-full">
          <div
            className="inline-flex items-center gap-1 p-1 bg-slate-200/80 rounded-lg overflow-x-auto max-w-full"
            role="tablist"
            aria-label="تصفية المستندات حسب الحالة"
          >
            {statusTabs.map((tab) => {
              const active = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onFilterChange(tab.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#0B2545] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>

          <select
            aria-label="تصفية حسب النشاط"
            value={activityFilter}
            onChange={(e) =>
              setActivityFilter(e.target.value as ActivityFilter)
            }
            className="max-w-full px-3 py-1.5 text-base lg:text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B2545] cursor-pointer"
          >
            <option value="all">جميع مراكز التكلفة</option>
            {(Object.keys(ACTIVITY_CATEGORIES) as ActivityCategory[]).map(
              (cat) => (
                <option key={cat} value={cat}>
                  {ACTIVITY_CATEGORIES[cat].shortLabel}
                </option>
              )
            )}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64 min-w-[180px]">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالكود، المرجع، العميل…"
              aria-label="بحث في المستندات"
              className="w-full pr-8 pl-3 py-1.5 text-base lg:text-xs text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B2545]"
            />
          </div>

          <select
            aria-label="ترتيب المستندات"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="max-w-full px-3 py-1.5 text-base lg:text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B2545] cursor-pointer"
          >
            <option value="newest">الترتيب: تاريخ الإصدار</option>
            <option value="due">الترتيب: تاريخ الاستحقاق</option>
            <option value="amount">الترتيب: الأعلى قيمة</option>
          </select>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white border border-slate-300 rounded-xl overflow-hidden">
        {filteredInvoices.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900">
              لا توجد مستندات مطابقة لهذا العرض
            </p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              جرّب إعادة ضبط الفلاتر أو البدء بطلب عرض سعر جديد (RFQ-01+).
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
              {(searchQuery ||
                docTypeFilter !== 'all' ||
                activeFilter !== 'all' ||
                activityFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setDocTypeFilter('all');
                    setActivityFilter('all');
                    onFilterChange('all');
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  إعادة ضبط الفلاتر
                </button>
              )}
              <button
                type="button"
                onClick={() => onCreateNew('rfq')}
                className="px-3.5 py-2 text-xs font-medium text-white bg-[#0B2545] rounded-lg hover:bg-[#13315C] cursor-pointer"
              >
                + طلب عرض سعر جديد
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto max-w-full">
            <table className="w-full min-w-[780px] text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#0B2545] text-[11px] font-semibold text-white">
                  <th className="py-3 pr-5 pl-3 whitespace-nowrap">
                    الكود التسلسلي / المرحلة
                  </th>
                  <th className="py-3 px-3">العميل والقطاع</th>
                  <th className="py-3 px-3 whitespace-nowrap">الإصدار</th>
                  <th className="py-3 px-3 whitespace-nowrap">الاستحقاق</th>
                  <th className="py-3 px-3 whitespace-nowrap">الحالة</th>
                  <th className="py-3 px-3 text-left whitespace-nowrap">
                    الإجمالي
                  </th>
                  <th className="py-3 pr-3 pl-5 text-left whitespace-nowrap">
                    الإجراءات والتحويل
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredInvoices.map((inv) => {
                  const totals = calculateInvoiceTotals(inv);
                  const currentType = inv.docType ?? 'invoice';
                  const docMeta = DOCUMENT_TYPES[currentType];
                  const isOverdue =
                    currentType === 'invoice' &&
                    inv.status === 'sent' &&
                    Boolean(inv.dueDate) &&
                    inv.dueDate < todayIso;
                  const act = ACTIVITY_CATEGORIES[inv.activityCategory];

                  return (
                    <tr
                      key={inv.id}
                      className="hover:bg-[#EFF4F9]/60 transition-colors"
                    >
                      <td className="py-3 pr-5 pl-3 whitespace-nowrap">
                        <button
                          type="button"
                          dir="ltr"
                          onClick={() => onOpenInvoice(inv.id)}
                          className="font-mono text-xs font-semibold text-[#0B2545] hover:text-[#1D4E89] hover:underline tabular-nums cursor-pointer block"
                        >
                          {inv.invoiceNumber || 'مسودة'}
                        </button>
                        <div className="text-[10.5px] font-medium text-slate-600 mt-0.5">
                          {docMeta.shortLabel}
                          {inv.linkedRefNumber ? (
                            <span dir="ltr" className="font-mono text-slate-400 mr-1">
                              ← {inv.linkedRefNumber}
                            </span>
                          ) : null}
                        </div>
                      </td>

                      <td className="py-3 px-3 max-w-[280px]">
                        <button
                          type="button"
                          onClick={() => onOpenInvoice(inv.id)}
                          className="text-right block w-full group cursor-pointer"
                        >
                          <div className="font-medium text-slate-900 truncate group-hover:text-[#1D4E89]">
                            {inv.client.name || 'عميل غير محدد'}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {act.shortLabel} · {inv.brandSector} ·{' '}
                            {PAYMENT_METHODS[inv.paymentMethod]}
                          </div>
                        </button>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-600 tabular-nums">
                        {formatDateShort(inv.issueDate)}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap text-xs tabular-nums">
                        <span
                          className={
                            isOverdue
                              ? 'text-red-600 font-medium'
                              : 'text-slate-600'
                          }
                        >
                          {formatDateShort(inv.dueDate)}
                        </span>
                        {isOverdue && (
                          <span className="mr-1.5 text-[11px] font-medium text-red-600">
                            متأخرة
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <StatusIndicator status={inv.status} />
                          <select
                            aria-label={`تغيير حالة المستند ${inv.invoiceNumber}`}
                            value={inv.status}
                            onChange={(e) =>
                              onUpdateStatus(
                                inv.id,
                                e.target.value as InvoiceStatus
                              )
                            }
                            className="text-xs text-slate-500 bg-transparent border border-transparent hover:border-slate-200 rounded px-1 py-0.5 focus:outline-none focus:border-[#0B2545] cursor-pointer"
                          >
                            <option value="draft">مسودة</option>
                            <option value="sent">مُرسلة</option>
                            <option value="paid">مدفوعة</option>
                          </select>
                        </div>
                      </td>

                      <td
                        dir="ltr"
                        className="py-3 px-3 text-left whitespace-nowrap font-mono text-xs font-semibold text-slate-900 tabular-nums"
                      >
                        {formatCurrency(totals.total, inv.currency)}
                      </td>

                      <td className="py-3 pr-3 pl-5 text-left whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          {docMeta.nextType && (
                            <button
                              type="button"
                              onClick={() => onPromoteDocument(inv.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-[#14532D] rounded-md hover:bg-[#052E16] cursor-pointer"
                              title={docMeta.nextButtonLabel || undefined}
                            >
                              <span>
                                {DOCUMENT_TYPES[docMeta.nextType].prefix}
                              </span>
                              <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onOpenInvoice(inv.id)}
                            className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
                          >
                            تعديل
                          </button>

                          <button
                            type="button"
                            onClick={() => exportInvoiceToPdf(inv)}
                            title="تصدير PDF"
                            aria-label={`تصدير ${inv.invoiceNumber} بصيغة PDF`}
                            className="p-1.5 text-slate-500 hover:text-[#0B2545] rounded-md hover:bg-slate-100 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onDuplicateInvoice(inv.id)}
                            title="نسخ المستند"
                            aria-label={`نسخ ${inv.invoiceNumber}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          {confirmDeleteId === inv.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteInvoice(inv.id);
                                setConfirmDeleteId(null);
                              }}
                              onBlur={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-[11px] font-medium text-white bg-red-600 rounded-md hover:bg-red-700 cursor-pointer"
                            >
                              تأكيد
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(inv.id)}
                              title="حذف المستند"
                              aria-label={`حذف ${inv.invoiceNumber}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
