import React, {useEffect, useRef, useState} from 'react';
import {User} from 'firebase/auth';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ImagePlus,
  Plus,
  RefreshCw,
  Sprout,
  Trash2,
  X,
} from 'lucide-react';
import {
  ACTIVITY_CATEGORIES,
  ActivityCategory,
  BRAND_SECTORS,
  ClientDetails,
  CURRENCIES,
  CurrencyCode,
  DiscountType,
  DOCUMENT_TYPES,
  DocumentType,
  ExportLogisticsDetails,
  INCOTERMS_OPTIONS,
  Invoice,
  ITEM_UNITS,
  LineItem,
  PAYMENT_METHODS,
  PaymentMethod,
  SenderProfile,
  TaxMode,
} from '../types/invoice';
import {
  BRAND_ASSET_PRESETS,
  CATALOG_PRESETS,
  CatalogPresetItem,
  EMPTY_EXPORT_DETAILS,
} from '../data/seedInvoices';
import {
  addDaysToIso,
  calculateInvoiceTotals,
  calculateLineTotal,
  createNewId,
  formatCurrency,
  generateNextDocumentNumber,
} from '../utils/invoiceMath';
import {DriveAttachmentsSection} from './DriveAttachmentsSection';
import {StatusSegmentedControl} from './StatusControl';

interface InvoiceEditorProps {
  invoice: Invoice;
  allDocuments: Invoice[];
  savedClients: ClientDetails[];
  googleUser: User | null;
  accessToken: string | null;
  isSigningIn: boolean;
  onGoogleSignIn: () => Promise<string | null>;
  onGoogleSignOut: () => Promise<void>;
  onChange: (updated: Invoice) => void;
  onPromoteDocument: (sourceId: string) => void;
  onSaveSenderDefaults: (sender: SenderProfile) => void;
}

const inputBaseClass =
  'w-full max-w-full min-w-0 px-3 py-2 text-base lg:text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/15 focus:border-[#0B2545] transition-colors placeholder:text-slate-400';

const labelBaseClass = 'block text-xs font-medium text-slate-600 mb-1.5';

const ORDERED_DOC_TYPES: DocumentType[] = ['rfq', 'quote', 'po', 'invoice'];

export function InvoiceEditor({
  invoice,
  allDocuments,
  savedClients,
  googleUser,
  accessToken,
  isSigningIn,
  onGoogleSignIn,
  onGoogleSignOut,
  onChange,
  onPromoteDocument,
  onSaveSenderDefaults,
}: InvoiceEditorProps) {
  const isAgroMode =
    invoice.activityCategory === 'agro' ||
    invoice.brandSector.includes('Nile Green Harvest');

  const [senderExpanded, setSenderExpanded] = useState(false);
  const [agroExpanded, setAgroExpanded] = useState(isAgroMode);
  const [defaultsSavedMsg, setDefaultsSavedMsg] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sigInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isAgroMode) {
      setAgroExpanded(true);
    }
  }, [invoice.id, isAgroMode]);

  const totals = calculateInvoiceTotals(invoice);
  const docMeta = DOCUMENT_TYPES[invoice.docType ?? 'invoice'];
  const exportDetails: ExportLogisticsDetails = {
    ...EMPTY_EXPORT_DETAILS,
    ...(invoice.exportDetails ?? {}),
  };

  const updateField = <K extends keyof Invoice>(field: K, value: Invoice[K]) => {
    onChange({
      ...invoice,
      [field]: value,
      updatedAt: new Date().toISOString(),
    });
  };

  const updateExportField = <K extends keyof ExportLogisticsDetails>(
    field: K,
    value: string
  ) => {
    updateField('exportDetails', {
      ...exportDetails,
      [field]: value,
    });
  };

  const updateSender = <K extends keyof SenderProfile>(
    field: K,
    value: SenderProfile[K]
  ) => {
    updateField('sender', {
      ...invoice.sender,
      [field]: value,
    });
  };

  const updateClient = <K extends keyof ClientDetails>(
    field: K,
    value: ClientDetails[K]
  ) => {
    updateField('client', {
      ...invoice.client,
      [field]: value,
    });
  };

  const handleDocTypeChange = (nextType: DocumentType) => {
    if (nextType === invoice.docType) return;
    const nextCode = generateNextDocumentNumber(
      allDocuments.filter((d) => d.id !== invoice.id),
      nextType
    );
    onChange({
      ...invoice,
      docType: nextType,
      invoiceNumber: nextCode,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAssignNextSerial = () => {
    const nextCode = generateNextDocumentNumber(
      allDocuments.filter((d) => d.id !== invoice.id),
      invoice.docType ?? 'invoice'
    );
    updateField('invoiceNumber', nextCode);
  };

  const handleActivateNileGreenHarvest = () => {
    setAgroExpanded(true);
    onChange({
      ...invoice,
      activityCategory: 'agro',
      brandSector: 'حصاد النيل الأخضر (Nile Green Harvest)',
      accentColor: 'nile_green',
      currency: invoice.currency === 'EGP' ? 'USD' : invoice.currency,
      paymentMethod: 'lc',
      incoterms:
        invoice.incoterms === INCOTERMS_OPTIONS[0]
          ? INCOTERMS_OPTIONS[1]
          : invoice.incoterms,
      taxRate: 0,
      taxLabel: 'ضريبة صادرات',
      portOfLoading:
        invoice.portOfLoading || 'ميناء الإسكندرية البحري (Alexandria Port)',
      exportDetails: {
        ...EMPTY_EXPORT_DETAILS,
        ...(invoice.exportDetails ?? {}),
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSelectClientPreset = (clientName: string) => {
    const found = savedClients.find((c) => c.name === clientName);
    if (found) {
      updateField('client', {...found});
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateSender('logoUrl', reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSigUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateSender('eSignatureCustomImage', reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const updateLineItem = (
    id: string,
    patch: Partial<Omit<LineItem, 'id'>>
  ) => {
    updateField(
      'items',
      invoice.items.map((item) => (item.id === id ? {...item, ...patch} : item))
    );
  };

  const addLineItem = () => {
    updateField('items', [
      ...invoice.items,
      {
        id: createNewId('li'),
        code: '',
        description: '',
        details: '',
        unit: isAgroMode ? 'طن' : 'وجبة',
        quantity: 1,
        rate: 0,
      },
    ]);
  };

  const addPresetCatalogItem = (preset: CatalogPresetItem) => {
    updateField('items', [
      ...invoice.items,
      {
        id: createNewId('li'),
        code: preset.code,
        description: preset.description,
        details: preset.details,
        unit: preset.unit,
        quantity: 1,
        rate: preset.rate,
      },
    ]);
  };

  const duplicateLineItem = (item: LineItem) => {
    const index = invoice.items.findIndex((i) => i.id === item.id);
    const copy: LineItem = {
      ...item,
      id: createNewId('li'),
    };
    const next = [...invoice.items];
    next.splice(index + 1, 0, copy);
    updateField('items', next);
  };

  const removeLineItem = (id: string) => {
    if (invoice.items.length <= 1) {
      updateField('items', [
        {
          id: createNewId('li'),
          code: '',
          description: '',
          details: '',
          unit: isAgroMode ? 'طن' : 'وجبة',
          quantity: 1,
          rate: 0,
        },
      ]);
      return;
    }
    updateField(
      'items',
      invoice.items.filter((item) => item.id !== id)
    );
  };

  const moveLineItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= invoice.items.length) return;
    const next = [...invoice.items];
    const [removed] = next.splice(index, 1);
    next.splice(target, 0, removed);
    updateField('items', next);
  };

  const handleSaveDefaults = () => {
    onSaveSenderDefaults(invoice.sender);
    setDefaultsSavedMsg(true);
    setTimeout(() => setDefaultsSavedMsg(false), 2000);
  };

  const agroPresets = CATALOG_PRESETS.filter((p) => p.category === 'agro');
  const domesticPresets = CATALOG_PRESETS.filter((p) => p.category !== 'agro');

  return (
    <div className="space-y-7 pb-10 min-w-0 max-w-full">
      {/* 0. Sequential Commercial Pipeline: RFQ -> Quotation -> PO -> Invoice */}
      <section
        aria-labelledby="section-pipeline"
        className="p-3.5 sm:p-4 bg-[#EFF4F9] border border-[#1D4E89]/25 rounded-xl space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="section-pipeline"
              className="text-sm font-bold text-[#0B2545]"
            >
              التسلسل التجاري للمستندات (يبدأ من 01)
            </h2>
            <p className="text-[11px] text-slate-600 mt-0.5">
              طلب عرض سعر (RFQ) ← عرض سعر (QT) ← أمر توريد (PO) ← فاتورة (INV)
            </p>
          </div>
          {docMeta.nextType && docMeta.nextButtonLabel && (
            <button
              type="button"
              onClick={() => onPromoteDocument(invoice.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#052E16] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{docMeta.nextButtonLabel}</span>
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {ORDERED_DOC_TYPES.map((typeKey) => {
            const meta = DOCUMENT_TYPES[typeKey];
            const active = (invoice.docType ?? 'invoice') === typeKey;
            return (
              <button
                key={typeKey}
                type="button"
                onClick={() => handleDocTypeChange(typeKey)}
                className={`px-2.5 py-2 text-right rounded-lg border text-xs transition-colors cursor-pointer min-w-0 ${
                  active
                    ? 'bg-[#0B2545] text-white border-[#0B2545]'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#1D4E89]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[10px] opacity-80">
                    {meta.order}. {meta.prefix}
                  </span>
                </div>
                <div className="font-semibold truncate mt-0.5">
                  {meta.shortLabel.replace(/\s*\([^)]*\)/, '')}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 1. Document Metadata, Shipping Manifest & Status */}
      <section aria-labelledby="section-invoice-meta" className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="min-w-0">
            <h2
              id="section-invoice-meta"
              className="text-base font-semibold text-slate-900"
            >
              بيانات {docMeta.labelAr} وبوليصة الشحن
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              الكود التسلسلي ({docMeta.prefix}-01+)، المستند المرجعي، ومركز
              التكلفة
            </p>
          </div>
          <StatusSegmentedControl
            value={invoice.status}
            onChange={(next) =>
              onChange({
                ...invoice,
                status: next,
                paidDate:
                  next === 'paid'
                    ? invoice.paidDate || new Date().toISOString().slice(0, 10)
                    : undefined,
                updatedAt: new Date().toISOString(),
              })
            }
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="inv-number"
                className="text-xs font-medium text-slate-600"
              >
                الكود التسلسلي ({docMeta.prefix})
              </label>
              <button
                type="button"
                onClick={handleAssignNextSerial}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D4E89] hover:underline cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>ترقيم تلقائي (01+)</span>
              </button>
            </div>
            <input
              id="inv-number"
              type="text"
              dir="ltr"
              value={invoice.invoiceNumber}
              onChange={(e) => updateField('invoiceNumber', e.target.value)}
              placeholder={`${docMeta.prefix}-2026-01`}
              className={`${inputBaseClass} font-mono tabular-nums text-right`}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="inv-linked-ref" className={labelBaseClass}>
              مستند مرجعي سابق (RFQ / QT / PO)
            </label>
            <input
              id="inv-linked-ref"
              type="text"
              dir="ltr"
              value={invoice.linkedRefNumber || ''}
              onChange={(e) => updateField('linkedRefNumber', e.target.value)}
              placeholder="مثال: QT-2026-01 أو PO-2026-01"
              className={`${inputBaseClass} font-mono tabular-nums text-right`}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="inv-bl-ref" className={labelBaseClass}>
              مرجع البوليصة / إذن الشحن (B/L Ref.)
            </label>
            <input
              id="inv-bl-ref"
              type="text"
              dir="ltr"
              value={invoice.blReference}
              onChange={(e) => updateField('blReference', e.target.value)}
              placeholder="BL-NGH-2601"
              className={`${inputBaseClass} font-mono tabular-nums text-right`}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="inv-currency" className={labelBaseClass}>
              العملة
            </label>
            <select
              id="inv-currency"
              value={invoice.currency}
              onChange={(e) =>
                updateField('currency', e.target.value as CurrencyCode)
              }
              className={inputBaseClass}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label htmlFor="inv-activity" className={labelBaseClass}>
              تصنيف النشاط (مركز التكلفة)
            </label>
            <select
              id="inv-activity"
              value={invoice.activityCategory}
              onChange={(e) =>
                updateField(
                  'activityCategory',
                  e.target.value as ActivityCategory
                )
              }
              className={inputBaseClass}
            >
              {(Object.keys(ACTIVITY_CATEGORIES) as ActivityCategory[]).map(
                (key) => (
                  <option key={key} value={key}>
                    {ACTIVITY_CATEGORIES[key].label}
                  </option>
                )
              )}
            </select>
          </div>

          <div className="min-w-0">
            <label htmlFor="inv-sector" className={labelBaseClass}>
              القطاع / المشروع التشغيلي
            </label>
            <select
              id="inv-sector"
              value={invoice.brandSector}
              onChange={(e) => updateField('brandSector', e.target.value)}
              className={inputBaseClass}
            >
              {BRAND_SECTORS.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label htmlFor="inv-payment-method" className={labelBaseClass}>
              طريقة السداد المتفق عليها
            </label>
            <select
              id="inv-payment-method"
              value={invoice.paymentMethod}
              onChange={(e) =>
                updateField('paymentMethod', e.target.value as PaymentMethod)
              }
              className={inputBaseClass}
            >
              {(Object.keys(PAYMENT_METHODS) as PaymentMethod[]).map((key) => (
                <option key={key} value={key}>
                  {PAYMENT_METHODS[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label htmlFor="inv-incoterms" className={labelBaseClass}>
              شروط التسليم (Incoterms)
            </label>
            <select
              id="inv-incoterms"
              value={invoice.incoterms}
              onChange={(e) => updateField('incoterms', e.target.value)}
              className={inputBaseClass}
            >
              {INCOTERMS_OPTIONS.map((term) => (
                <option key={term} value={term}>
                  {term}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 min-w-0">
            <label htmlFor="inv-project" className={labelBaseClass}>
              موضوع التعاقد / المشروع
            </label>
            <input
              id="inv-project"
              type="text"
              value={invoice.projectTitle}
              onChange={(e) => updateField('projectTitle', e.target.value)}
              placeholder="مثال: تصدير شحنة موالح — حصاد النيل الأخضر أو توريد وجبات"
              className={inputBaseClass}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="inv-port" className={labelBaseClass}>
              ميناء / جهة التحميل (Port of Loading)
            </label>
            <input
              id="inv-port"
              type="text"
              value={invoice.portOfLoading}
              onChange={(e) => updateField('portOfLoading', e.target.value)}
              placeholder="ميناء الإسكندرية / مطبخ العاشر من رمضان"
              className={inputBaseClass}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="inv-location" className={labelBaseClass}>
              موقع الوصول / التسليم (Discharge)
            </label>
            <input
              id="inv-location"
              type="text"
              value={invoice.deliveryLocation}
              onChange={(e) => updateField('deliveryLocation', e.target.value)}
              placeholder="ميناء روتردام / جدة / مقر المصنع"
              className={inputBaseClass}
            />
          </div>

          <div className="sm:col-span-2 min-w-0">
            <label htmlFor="inv-carrier" className={labelBaseClass}>
              وسيلة النقل / الحاوية / الناقل (Vessel / Carrier)
            </label>
            <input
              id="inv-carrier"
              type="text"
              value={invoice.carrierOrVessel}
              onChange={(e) => updateField('carrierOrVessel', e.target.value)}
              placeholder="حاوية مبردة 40 قدم (Reefer) / أسطول النقل المبرد"
              className={inputBaseClass}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="inv-issue-date" className={labelBaseClass}>
              تاريخ الإصدار
            </label>
            <input
              id="inv-issue-date"
              type="date"
              value={invoice.issueDate}
              onChange={(e) => updateField('issueDate', e.target.value)}
              className={`${inputBaseClass} font-mono tabular-nums`}
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="inv-due-date"
                className="text-xs font-medium text-slate-600"
              >
                تاريخ الاستحقاق / الصلاحية
              </label>
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                {[
                  {label: '7 أيام', days: 7},
                  {label: '14 يوماً', days: 14},
                  {label: '30 يوماً', days: 30},
                ].map((preset) => (
                  <button
                    key={preset.days}
                    type="button"
                    onClick={() =>
                      updateField(
                        'dueDate',
                        addDaysToIso(invoice.issueDate, preset.days)
                      )
                    }
                    className="hover:text-[#0B2545] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <input
              id="inv-due-date"
              type="date"
              value={invoice.dueDate}
              onChange={(e) => updateField('dueDate', e.target.value)}
              className={`${inputBaseClass} font-mono tabular-nums`}
            />
          </div>
        </div>
      </section>

      <hr className="border-slate-200" />

      {/* 1B. Nile Green Harvest (حصاد النيل الأخضر) Agro-Export Hub */}
      <section
        aria-labelledby="section-agro-export"
        className="border border-emerald-800/25 rounded-xl bg-emerald-50/40 overflow-hidden"
      >
        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-emerald-950/5 border-b border-emerald-800/15">
          <button
            type="button"
            onClick={() => setAgroExpanded((prev) => !prev)}
            className="flex items-center gap-2 text-right cursor-pointer min-w-0"
          >
            <Sprout className="w-4 h-4 text-[#14532D] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="section-agro-export"
                className="text-sm font-bold text-[#14532D]"
              >
                قاعدة التصدير الزراعي — حصاد النيل الأخضر (Nile Green Harvest)
              </h2>
              <p className="text-[11px] text-slate-600">
                HS Code، محطة الفرز، درجة حرارة التبريد، الأوزان، والشهادات
                التصديرية
              </p>
            </div>
            {agroExpanded ? (
              <ChevronUp className="w-4 h-4 text-emerald-800 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-emerald-800 shrink-0" />
            )}
          </button>

          {!isAgroMode && (
            <button
              type="button"
              onClick={handleActivateNileGreenHarvest}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#14532D] rounded-lg hover:bg-[#052E16] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              تفعيل وضع حصاد النيل الأخضر
            </button>
          )}
        </div>

        {agroExpanded && (
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="min-w-0">
              <label htmlFor="agro-hs" className={labelBaseClass}>
                رمز التعريفة الجمركية (HS Code)
              </label>
              <input
                id="agro-hs"
                type="text"
                dir="ltr"
                value={exportDetails.hsCode}
                onChange={(e) => updateExportField('hsCode', e.target.value)}
                placeholder="0805.10 / 0701.90"
                className={`${inputBaseClass} font-mono text-right`}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="agro-dest" className={labelBaseClass}>
                دولة الوجهة المستوردة
              </label>
              <input
                id="agro-dest"
                type="text"
                value={exportDetails.destinationCountry}
                onChange={(e) =>
                  updateExportField('destinationCountry', e.target.value)
                }
                placeholder="هولندا / السعودية / الإمارات / روسيا"
                className={inputBaseClass}
              />
            </div>

            <div className="sm:col-span-2 min-w-0">
              <label htmlFor="agro-origin" className={labelBaseClass}>
                المزرعة / محطة الفرز والتعبئة المعتمدة
              </label>
              <input
                id="agro-origin"
                type="text"
                value={exportDetails.originFarmOrPackhouse}
                onChange={(e) =>
                  updateExportField('originFarmOrPackhouse', e.target.value)
                }
                placeholder="محطة فرز وتبريد حصاد النيل الأخضر — الصالحية / وادي النطرون"
                className={inputBaseClass}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="agro-pack" className={labelBaseClass}>
                مواصفات التعبئة والتغليف
              </label>
              <input
                id="agro-pack"
                type="text"
                value={exportDetails.packagingSpec}
                onChange={(e) =>
                  updateExportField('packagingSpec', e.target.value)
                }
                placeholder="كرتون تلسكوبي 15 كجم / شكائر شبك 25 كجم"
                className={inputBaseClass}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="agro-temp" className={labelBaseClass}>
                درجة حرارة الحاوية المبردة (Cold Chain)
              </label>
              <input
                id="agro-temp"
                type="text"
                dir="ltr"
                value={exportDetails.containerTemp}
                onChange={(e) =>
                  updateExportField('containerTemp', e.target.value)
                }
                placeholder="+4.5°C تبريد مستمر"
                className={`${inputBaseClass} font-mono text-right`}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="agro-net" className={labelBaseClass}>
                الوزن الصافي للشحنة (Net Weight)
              </label>
              <input
                id="agro-net"
                type="text"
                dir="ltr"
                value={exportDetails.netWeightKg}
                onChange={(e) =>
                  updateExportField('netWeightKg', e.target.value)
                }
                placeholder="22,000 كجم"
                className={`${inputBaseClass} font-mono text-right`}
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="agro-gross" className={labelBaseClass}>
                الوزن القائم للشحنة (Gross Weight)
              </label>
              <input
                id="agro-gross"
                type="text"
                dir="ltr"
                value={exportDetails.grossWeightKg}
                onChange={(e) =>
                  updateExportField('grossWeightKg', e.target.value)
                }
                placeholder="23,600 كجم"
                className={`${inputBaseClass} font-mono text-right`}
              />
            </div>

            <div className="sm:col-span-2 min-w-0">
              <label htmlFor="agro-certs" className={labelBaseClass}>
                شهادات الجودة والحجر الزراعي المرفقة
              </label>
              <input
                id="agro-certs"
                type="text"
                value={exportDetails.certificates}
                onChange={(e) =>
                  updateExportField('certificates', e.target.value)
                }
                placeholder="GlobalG.A.P · شهادة صحة نباتية · شهادة منشأ · تحليل MRL"
                className={inputBaseClass}
              />
            </div>
          </div>
        )}
      </section>

      <hr className="border-slate-200" />

      {/* 2. Client Details */}
      <section aria-labelledby="section-client-details" className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2
              id="section-client-details"
              className="text-base font-semibold text-slate-900"
            >
              بيانات المُرسَل إليه / العميل / المستورد
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              الاسم، السجل التجاري أو الرقم الضريبي، مسؤول التواصل، والعنوان
            </p>
          </div>

          {savedClients.length > 0 && (
            <select
              aria-label="تعبئة تلقائية من عميل سابق"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  handleSelectClientPreset(e.target.value);
                  e.target.value = '';
                }
              }}
              className="max-w-full px-2.5 py-1.5 text-base lg:text-xs text-slate-700 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2545] cursor-pointer"
            >
              <option value="">اختيار من العملاء السابقين…</option>
              {savedClients.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="min-w-0">
            <label htmlFor="client-name" className={labelBaseClass}>
              اسم العميل / الشركة / المستورد
            </label>
            <input
              id="client-name"
              type="text"
              value={invoice.client.name}
              onChange={(e) => updateClient('name', e.target.value)}
              placeholder="اسم الشركة أو المصنع أو المستورد"
              className={inputBaseClass}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="client-tax" className={labelBaseClass}>
              السجل / الرقم الضريبي للعميل (إن وُجد)
            </label>
            <input
              id="client-tax"
              type="text"
              dir="ltr"
              value={invoice.client.taxId}
              onChange={(e) => updateClient('taxId', e.target.value)}
              placeholder="xxx-xxx-xxx"
              className={`${inputBaseClass} font-mono text-right`}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="client-contact" className={labelBaseClass}>
              عناية / مسؤول التواصل
            </label>
            <input
              id="client-contact"
              type="text"
              value={invoice.client.contactPerson}
              onChange={(e) => updateClient('contactPerson', e.target.value)}
              placeholder="مدير المشتريات / الاستيراد"
              className={inputBaseClass}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="client-email" className={labelBaseClass}>
              البريد الإلكتروني للعميل
            </label>
            <input
              id="client-email"
              type="email"
              dir="ltr"
              value={invoice.client.email}
              onChange={(e) => updateClient('email', e.target.value)}
              placeholder="accounts@client.com"
              className={`${inputBaseClass} text-right`}
            />
          </div>

          <div className="sm:col-span-2 min-w-0">
            <label htmlFor="client-address" className={labelBaseClass}>
              عنوان العميل
            </label>
            <textarea
              id="client-address"
              rows={2}
              value={invoice.client.address}
              onChange={(e) => updateClient('address', e.target.value)}
              placeholder={'المنطقة الصناعية / الشارع\nالمدينة، الدولة'}
              className={inputBaseClass}
            />
          </div>
        </div>
      </section>

      <hr className="border-slate-200" />

      {/* 3. Line Items & Catalog Quick-Add */}
      <section aria-labelledby="section-line-items" className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h2
              id="section-line-items"
              className="text-base font-semibold text-slate-900"
            >
              الأصناف والحاصلات والخدمات
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              كود الصنف، المواصفات، الوحدة، الكمية، وسعر الوحدة
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <select
              aria-label="إضافة صنف جاهز من الكتالوج"
              defaultValue=""
              onChange={(e) => {
                const selected = CATALOG_PRESETS.find(
                  (p) => p.code === e.target.value
                );
                if (selected) {
                  addPresetCatalogItem(selected);
                  e.target.value = '';
                }
              }}
              className="flex-1 sm:flex-none max-w-full sm:max-w-[230px] px-2.5 py-1.5 text-base lg:text-xs font-medium text-[#0B2545] bg-[#EFF4F9] border border-[#1D4E89]/30 rounded-lg focus:outline-none focus:border-[#0B2545] cursor-pointer"
            >
              <option value="">+ إضافة من كتالوج الشركة…</option>
              <optgroup label="حصاد النيل الأخضر — التصدير الزراعي (NGH)">
                {agroPresets.map((preset) => (
                  <option key={preset.code} value={preset.code}>
                    {preset.code} — {preset.description} ({preset.rate})
                  </option>
                ))}
              </optgroup>
              <optgroup label="الإعاشة والتوريدات الغذائية">
                {domesticPresets.map((preset) => (
                  <option key={preset.code} value={preset.code}>
                    {preset.code} — {preset.description} ({preset.rate})
                  </option>
                ))}
              </optgroup>
            </select>

            <button
              type="button"
              onClick={addLineItem}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0B2545] rounded-lg hover:bg-[#13315C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>بند جديد</span>
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {invoice.items.map((item, idx) => {
            const lineTotal = calculateLineTotal(item.quantity, item.rate);
            return (
              <div
                key={item.id}
                className="p-3 sm:p-3.5 bg-white border border-slate-200 rounded-lg space-y-3 min-w-0"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="grid grid-cols-12 gap-2">
                      <input
                        type="text"
                        dir="ltr"
                        aria-label={`كود الصنف ${idx + 1}`}
                        value={item.code}
                        onChange={(e) =>
                          updateLineItem(item.id, {code: e.target.value})
                        }
                        placeholder="الكود"
                        className="col-span-4 sm:col-span-3 px-2.5 py-1.5 text-base lg:text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:border-[#0B2545] text-right min-w-0"
                      />
                      <input
                        type="text"
                        aria-label={`اسم الصنف ${idx + 1}`}
                        value={item.description}
                        onChange={(e) =>
                          updateLineItem(item.id, {description: e.target.value})
                        }
                        placeholder="اسم الصنف أو البضاعة"
                        className="col-span-8 sm:col-span-9 px-2.5 py-1.5 text-base lg:text-sm font-medium text-slate-900 bg-slate-50/70 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:border-[#0B2545] min-w-0"
                      />
                    </div>
                    <input
                      type="text"
                      aria-label={`مواصفات الصنف ${idx + 1}`}
                      value={item.details || ''}
                      onChange={(e) =>
                        updateLineItem(item.id, {details: e.target.value})
                      }
                      placeholder="المواصفات / HS Code / نوع التعبئة / الشهادات"
                      className="w-full px-2.5 py-1 text-base lg:text-xs text-slate-600 bg-transparent border border-slate-100 hover:border-slate-200 focus:border-[#0B2545] focus:bg-white rounded-md focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveLineItem(idx, -1)}
                      disabled={idx === 0}
                      title="تحريك لأعلى"
                      aria-label="تحريك البند لأعلى"
                      className="p-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveLineItem(idx, 1)}
                      disabled={idx === invoice.items.length - 1}
                      title="تحريك لأسفل"
                      aria-label="تحريك البند لأسفل"
                      className="p-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateLineItem(item)}
                      title="تكرار البند"
                      aria-label="تكرار البند"
                      className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeLineItem(item.id)}
                      title="حذف البند"
                      aria-label="حذف البند"
                      className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end pt-2 border-t border-slate-100">
                  <div className="sm:col-span-3 min-w-0">
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      الوحدة
                    </label>
                    <select
                      value={item.unit}
                      onChange={(e) =>
                        updateLineItem(item.id, {unit: e.target.value})
                      }
                      className="w-full px-2 py-1.5 text-base lg:text-xs text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2545]"
                    >
                      {ITEM_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3 min-w-0">
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      الكمية
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      dir="ltr"
                      value={item.quantity}
                      onChange={(e) =>
                        updateLineItem(item.id, {
                          quantity: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="w-full px-2 py-1.5 text-base lg:text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2545] text-right"
                    />
                  </div>

                  <div className="sm:col-span-3 min-w-0">
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      سعر الوحدة
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      dir="ltr"
                      value={item.rate}
                      onChange={(e) =>
                        updateLineItem(item.id, {
                          rate: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="w-full px-2 py-1.5 text-base lg:text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2545] text-right"
                    />
                  </div>

                  <div className="sm:col-span-3 text-left min-w-0">
                    <div className="text-[11px] font-medium text-slate-500 mb-1">
                      الإجمالي
                    </div>
                    <div
                      dir="ltr"
                      className="py-1.5 text-xs sm:text-sm font-mono font-semibold tabular-nums text-slate-900 truncate"
                    >
                      {formatCurrency(lineTotal, invoice.currency)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <hr className="border-slate-200" />

      {/* 3B. Meal Specifications & Supplier Commitments (for Catering / Food Supply Quotes) */}
      {(invoice.activityCategory !== 'agro' ||
        (invoice.mealComponents && invoice.mealComponents.length > 0) ||
        (invoice.supplierCommitments &&
          invoice.supplierCommitments.length > 0)) && (
        <>
          <section aria-labelledby="section-meal-specs" className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2
                  id="section-meal-specs"
                  className="text-base font-semibold text-slate-900"
                >
                  مكونات الوجبة والتزامات التوريد
                </h2>
                <p className="text-xs text-slate-500">
                  تظهر كجدول مواصفات تفصيلي والتزامات المورد داخل العرض والـ PDF
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateField('mealComponents', [
                    ...(invoice.mealComponents ?? []),
                    {id: createNewId('mc'), item: '', quantityOrWeight: ''},
                  ])
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0B2545] bg-[#EFF4F9] border border-[#1D4E89]/25 rounded-lg hover:bg-sky-100 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إضافة مكون للوجبة</span>
              </button>
            </div>

            {invoice.mealComponents && invoice.mealComponents.length > 0 && (
              <div className="space-y-2">
                {invoice.mealComponents.map((comp, idx) => (
                  <div
                    key={comp.id}
                    className="grid grid-cols-12 gap-2 items-center p-2 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <span className="col-span-1 text-center font-mono text-xs text-slate-500">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      aria-label={`الصنف الغذائي ${idx + 1}`}
                      value={comp.item}
                      onChange={(e) =>
                        updateField(
                          'mealComponents',
                          (invoice.mealComponents ?? []).map((c) =>
                            c.id === comp.id ? {...c, item: e.target.value} : c
                          )
                        )
                      }
                      placeholder="الصنف الغذائي (مثال: بطاطس)"
                      className="col-span-6 px-2.5 py-1.5 text-base lg:text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2545]"
                    />
                    <input
                      type="text"
                      aria-label={`الوزن أو الكمية ${idx + 1}`}
                      value={comp.quantityOrWeight}
                      onChange={(e) =>
                        updateField(
                          'mealComponents',
                          (invoice.mealComponents ?? []).map((c) =>
                            c.id === comp.id
                              ? {...c, quantityOrWeight: e.target.value}
                              : c
                          )
                        )
                      }
                      placeholder="الوزن / الكمية (مثال: 60 جرام)"
                      className="col-span-4 px-2.5 py-1.5 text-base lg:text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2545]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateField(
                          'mealComponents',
                          (invoice.mealComponents ?? []).filter(
                            (c) => c.id !== comp.id
                          )
                        )
                      }
                      title="حذف المكون"
                      aria-label={`حذف ${comp.item || 'المكون'}`}
                      className="col-span-1 p-1 text-slate-400 hover:text-red-600 cursor-pointer flex justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="min-w-0">
                <label htmlFor="supply-schedule" className={labelBaseClass}>
                  بيان الكميات ودورية التوريد
                </label>
                <input
                  id="supply-schedule"
                  type="text"
                  value={invoice.supplyScheduleNote ?? ''}
                  onChange={(e) =>
                    updateField('supplyScheduleNote', e.target.value)
                  }
                  placeholder="مثال: 1,200 وجبة يومياً وفقاً لجدول التشغيل"
                  className={inputBaseClass}
                />
              </div>

              <div className="min-w-0">
                <label htmlFor="vat-note" className={labelBaseClass}>
                  ملاحظة الضريبة التجارية
                </label>
                <input
                  id="vat-note"
                  type="text"
                  value={invoice.vatExclusionNote ?? ''}
                  onChange={(e) =>
                    updateField('vatExclusionNote', e.target.value)
                  }
                  placeholder="مثال: الأسعار غير شاملة ضريبة القيمة المضافة"
                  className={inputBaseClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="min-w-0">
                <label htmlFor="supplier-commitments" className={labelBaseClass}>
                  التزامات الشركة الموردة (سطر لكل التزام)
                </label>
                <textarea
                  id="supplier-commitments"
                  rows={4}
                  value={(invoice.supplierCommitments ?? []).join('\n')}
                  onChange={(e) => {
                    const lines = e.target.value
                      .split('\n')
                      .map((l) => l.trimStart())
                      .filter((l) => l.length > 0);
                    updateField('supplierCommitments', lines);
                  }}
                  placeholder="اكتب كل التزام في سطر مستقل"
                  className={inputBaseClass}
                />
              </div>

              <div className="min-w-0">
                <label htmlFor="closing-statement" className={labelBaseClass}>
                  العبارة الختامية للعرض
                </label>
                <textarea
                  id="closing-statement"
                  rows={4}
                  value={invoice.closingStatement ?? ''}
                  onChange={(e) =>
                    updateField('closingStatement', e.target.value)
                  }
                  placeholder="وتتشرف الشركة الوطنية اللوجيستية بالتعاون مع..."
                  className={inputBaseClass}
                />
              </div>
            </div>
          </section>

          <hr className="border-slate-200" />
        </>
      )}

      {/* 4. Discounts & Tax */}
      <section aria-labelledby="section-discounts-tax" className="min-w-0">
        <h2
          id="section-discounts-tax"
          className="text-base font-semibold text-slate-900 mb-4"
        >
          الخصم والضريبة
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="discount-value"
                className="text-xs font-medium text-slate-700"
              >
                الخصم التجاري
              </label>
              <div className="inline-flex p-0.5 bg-slate-100 rounded-md border border-slate-200">
                {(['percent', 'fixed'] as DiscountType[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updateField('discountType', mode)}
                    className={`px-2 py-0.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                      invoice.discountType === mode
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode === 'percent' ? '%' : invoice.currency}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <input
                id="discount-value"
                type="number"
                min="0"
                step="any"
                dir="ltr"
                value={invoice.discountValue}
                onChange={(e) =>
                  updateField('discountValue', parseFloat(e.target.value) || 0)
                }
                className={`${inputBaseClass} font-mono tabular-nums text-right`}
              />
              <span
                dir="ltr"
                className="text-xs font-mono tabular-nums text-emerald-700 whitespace-nowrap shrink-0"
              >
                −{formatCurrency(totals.discountAmount, invoice.currency)}
              </span>
            </div>
          </div>

          <div className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="tax-rate"
                className="text-xs font-medium text-slate-700"
              >
                الضريبة (%)
              </label>
              <div className="inline-flex p-0.5 bg-slate-100 rounded-md border border-slate-200">
                {(
                  [
                    {id: 'exclusive', label: 'غير شامل'},
                    {id: 'inclusive', label: 'شامل'},
                  ] as Array<{id: TaxMode; label: string}>
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => updateField('taxMode', mode.id)}
                    className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                      invoice.taxMode === mode.id
                        ? 'bg-white text-[#0B2545] shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <input
                id="tax-rate"
                type="number"
                min="0"
                max="100"
                step="any"
                dir="ltr"
                value={invoice.taxRate}
                onChange={(e) =>
                  updateField('taxRate', parseFloat(e.target.value) || 0)
                }
                className={`${inputBaseClass} font-mono tabular-nums text-right w-24 shrink-0`}
              />
              <input
                type="text"
                aria-label="مسمى الضريبة"
                value={invoice.taxLabel}
                onChange={(e) => updateField('taxLabel', e.target.value)}
                placeholder="ضريبة القيمة المضافة"
                className={`${inputBaseClass} flex-1 min-w-[120px]`}
              />
              <span
                dir="ltr"
                className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0"
              >
                {formatCurrency(totals.taxAmount, invoice.currency)}
              </span>
            </div>
          </div>
        </div>
      </section>

      <hr className="border-slate-200" />

      {/* 5. Official Company Identity & E-Signature Settings */}
      <section aria-labelledby="section-sender-profile" className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSenderExpanded((prev) => !prev)}
            className="flex items-center gap-2.5 text-right group cursor-pointer min-w-0"
          >
            <Building2 className="w-4 h-4 text-[#0B2545] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="section-sender-profile"
                className="text-base font-semibold text-slate-900 group-hover:text-[#1D4E89] transition-colors"
              >
                ترويسة الشركة والتوقيع الإلكتروني
              </h2>
              <p className="text-xs text-slate-500 line-clamp-1">
                سجل تجاري: 19132 · بطاقة ضريبية: {invoice.sender.taxId} ·{' '}
                {invoice.sender.agroEmail}
              </p>
            </div>
            {senderExpanded ? (
              <ChevronUp className="w-4 h-4 text-slate-400 mr-1 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400 mr-1 shrink-0" />
            )}
          </button>

          {senderExpanded && (
            <button
              type="button"
              onClick={handleSaveDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {defaultsSavedMsg ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">تم الحفظ كافتراضي</span>
                </>
              ) : (
                <span>حفظ كبيانات افتراضية</span>
              )}
            </button>
          )}
        </div>

        {senderExpanded && (
          <div className="mt-4 space-y-4">
            {/* Logo Picker & Upload */}
            <div>
              <span className={labelBaseClass}>الشعار الرسمي في الترويسة</span>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>رفع شعار</span>
                </button>

                {BRAND_ASSET_PRESETS.map((preset) => {
                  const selected = invoice.sender.logoUrl === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => updateSender('logoUrl', preset.url)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        selected
                          ? 'bg-[#0B2545] text-white border-[#0B2545]'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-[#1D4E89]'
                      }`}
                    >
                      {preset.url && (
                        <img
                          src={preset.url}
                          alt={preset.label}
                          referrerPolicy="no-referrer"
                          className="w-4 h-4 rounded-xs object-cover"
                        />
                      )}
                      <span>{preset.label}</span>
                    </button>
                  );
                })}

                {invoice.sender.logoUrl && (
                  <button
                    type="button"
                    onClick={() => updateSender('logoUrl', '')}
                    className="inline-flex items-center gap-1 px-2 py-1.5 text-xs text-slate-500 hover:text-red-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>مسح</span>
                  </button>
                )}
              </div>
            </div>

            {/* Electronic Signature Settings */}
            <div className="p-3 bg-[#EFF4F9] border border-[#1D4E89]/25 rounded-lg space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#0B2545]">
                  إعدادات التوقيع الإلكتروني وبطاقة الأعمال الرقمية
                </span>
                <div className="flex items-center gap-2">
                  <input
                    ref={sigInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleSigUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => sigInputRef.current?.click()}
                    className="px-2.5 py-1 text-[11px] font-medium text-[#0B2545] bg-white border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                  >
                    رفع صورة توقيع مخصصة
                  </button>
                  {invoice.sender.eSignatureCustomImage && (
                    <button
                      type="button"
                      onClick={() => updateSender('eSignatureCustomImage', '')}
                      className="px-2 py-1 text-[11px] text-red-600 hover:underline cursor-pointer"
                    >
                      استخدام التوقيع الافتراضي
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="sender-esig-url" className={labelBaseClass}>
                  رابط التوقيع الإلكتروني / البطاقة الرقمية (QR)
                </label>
                <input
                  id="sender-esig-url"
                  type="url"
                  dir="ltr"
                  value={invoice.sender.eSignatureUrl}
                  onChange={(e) =>
                    updateSender('eSignatureUrl', e.target.value)
                  }
                  className={`${inputBaseClass} font-mono text-left`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2 min-w-0">
                <label htmlFor="sender-biz" className={labelBaseClass}>
                  الاسم الرسمي الكامل (عربي)
                </label>
                <input
                  id="sender-biz"
                  type="text"
                  value={invoice.sender.businessName}
                  onChange={(e) => updateSender('businessName', e.target.value)}
                  className={inputBaseClass}
                />
              </div>

              <div className="sm:col-span-2 min-w-0">
                <label htmlFor="sender-en" className={labelBaseClass}>
                  الاسم الرسمي بالإنجليزية
                </label>
                <input
                  id="sender-en"
                  type="text"
                  dir="ltr"
                  value={invoice.sender.englishName}
                  onChange={(e) => updateSender('englishName', e.target.value)}
                  className={`${inputBaseClass} text-right`}
                />
              </div>

              <div className="sm:col-span-2 min-w-0">
                <label htmlFor="sender-rep" className={labelBaseClass}>
                  الممثل القانوني والمدير المسؤول
                </label>
                <input
                  id="sender-rep"
                  type="text"
                  value={invoice.sender.legalRepresentative}
                  onChange={(e) =>
                    updateSender('legalRepresentative', e.target.value)
                  }
                  className={inputBaseClass}
                />
              </div>

              <div className="min-w-0">
                <label htmlFor="sender-cr" className={labelBaseClass}>
                  رقم السجل التجاري والرقم الآلي
                </label>
                <input
                  id="sender-cr"
                  type="text"
                  value={invoice.sender.commercialRegister}
                  onChange={(e) =>
                    updateSender('commercialRegister', e.target.value)
                  }
                  className={inputBaseClass}
                />
              </div>

              <div className="min-w-0">
                <label htmlFor="sender-taxid" className={labelBaseClass}>
                  البطاقة / التسجيل الضريبي
                </label>
                <input
                  id="sender-taxid"
                  type="text"
                  dir="ltr"
                  value={invoice.sender.taxId}
                  onChange={(e) => updateSender('taxId', e.target.value)}
                  className={`${inputBaseClass} font-mono text-right`}
                />
              </div>

              <div className="min-w-0">
                <label htmlFor="sender-email" className={labelBaseClass}>
                  إيميل العمل الرئيسي
                </label>
                <input
                  id="sender-email"
                  type="email"
                  dir="ltr"
                  value={invoice.sender.email}
                  onChange={(e) => updateSender('email', e.target.value)}
                  className={`${inputBaseClass} text-right`}
                />
              </div>

              <div className="min-w-0">
                <label htmlFor="sender-agro-email" className={labelBaseClass}>
                  إيميل حصاد النيل الأخضر للتصدير
                </label>
                <input
                  id="sender-agro-email"
                  type="email"
                  dir="ltr"
                  value={invoice.sender.agroEmail}
                  onChange={(e) => updateSender('agroEmail', e.target.value)}
                  className={`${inputBaseClass} text-right`}
                />
              </div>

              <div className="min-w-0">
                <label htmlFor="sender-phone" className={labelBaseClass}>
                  واتساب / تواصل مباشر
                </label>
                <input
                  id="sender-phone"
                  type="text"
                  dir="ltr"
                  value={invoice.sender.phone}
                  onChange={(e) => updateSender('phone', e.target.value)}
                  className={`${inputBaseClass} font-mono text-right`}
                />
              </div>

              <div className="sm:col-span-2 min-w-0">
                <label htmlFor="sender-address" className={labelBaseClass}>
                  العنوان الإداري والفني المعتمد
                </label>
                <textarea
                  id="sender-address"
                  rows={2}
                  value={invoice.sender.address}
                  onChange={(e) => updateSender('address', e.target.value)}
                  className={inputBaseClass}
                />
              </div>

              <div className="sm:col-span-2 min-w-0">
                <label htmlFor="sender-slogan" className={labelBaseClass}>
                  الشعار اللفظي المعتمد
                </label>
                <input
                  id="sender-slogan"
                  type="text"
                  value={invoice.sender.slogan}
                  onChange={(e) => updateSender('slogan', e.target.value)}
                  className={inputBaseClass}
                />
              </div>
            </div>
          </div>
        )}
      </section>

      <hr className="border-slate-200" />

      {/* 6. Notes & Bank Terms */}
      <section aria-labelledby="section-notes-terms" className="min-w-0">
        <h2
          id="section-notes-terms"
          className="text-base font-semibold text-slate-900 mb-4"
        >
          شروط السداد والحسابات البنكية والملاحظات
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="min-w-0">
            <label htmlFor="inv-terms" className={labelBaseClass}>
              الحسابات البنكية وشروط السداد
            </label>
            <textarea
              id="inv-terms"
              rows={3}
              value={invoice.paymentTerms}
              onChange={(e) => updateField('paymentTerms', e.target.value)}
              className={inputBaseClass}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="inv-notes" className={labelBaseClass}>
              ملاحظات الشحن والتوريد
            </label>
            <textarea
              id="inv-notes"
              rows={3}
              value={invoice.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              className={inputBaseClass}
            />
          </div>
        </div>
      </section>

      <hr className="border-slate-200" />

      {/* 7. Google Drive Attachments via Google Picker */}
      <DriveAttachmentsSection
        attachments={invoice.driveAttachments ?? []}
        googleUser={googleUser}
        accessToken={accessToken}
        isSigningIn={isSigningIn}
        onSignIn={onGoogleSignIn}
        onSignOut={onGoogleSignOut}
        onChangeAttachments={(next) => updateField('driveAttachments', next)}
      />
    </div>
  );
}
