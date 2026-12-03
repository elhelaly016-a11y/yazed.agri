import {useMemo, useRef, useState} from 'react';
import {User} from 'firebase/auth';
import {
  Check,
  CloudUpload,
  Download,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import {CONTRACT_TEMPLATES} from '../data/seedContracts';
import {
  ACCENT_COLORS,
  AccentColorKey,
  ACTIVITY_CATEGORIES,
  ActivityCategory,
  BRAND_SECTORS,
  ContractDocument,
  ContractType,
  CURRENCIES,
  CurrencyCode,
  INCOTERMS_OPTIONS,
  SenderProfile,
} from '../types/invoice';
import {
  addDaysToIso,
  createNewId,
  formatCurrency,
  formatDateShort,
  getTodayIso,
} from '../utils/invoiceMath';
import {uploadPdfToGoogleDrive} from '../utils/googlePicker';
import {
  exportElementToPdf,
  generatePdfBlobFromElement,
} from '../utils/pdfExport';
import {BillOfLadingHeader} from './BillOfLadingHeader';
import {DriveAttachmentsSection} from './DriveAttachmentsSection';
import {DriveConfirmModal} from './DriveConfirmModal';
import {ElectronicSignatureBlock} from './ElectronicSignatureBlock';

interface ContractsWorkspaceProps {
  contracts: ContractDocument[];
  activeContractId: string;
  sender: SenderProfile;
  googleUser: User | null;
  accessToken: string | null;
  isSigningIn: boolean;
  onGoogleSignIn: () => Promise<string | null>;
  onGoogleSignOut: () => Promise<void>;
  onSelectContract: (id: string) => void;
  onCreateContract: (newDoc: ContractDocument) => void;
  onUpdateContract: (updated: ContractDocument) => void;
  onDeleteContract: (id: string) => void;
}

const inputBaseClass =
  'w-full max-w-full min-w-0 px-3 py-2 text-base lg:text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2545]/15 focus:border-[#0B2545] transition-colors';

const labelBaseClass = 'block text-xs font-medium text-slate-600 mb-1.5';

export function ContractsWorkspace({
  contracts,
  activeContractId,
  sender,
  googleUser,
  accessToken,
  isSigningIn,
  onGoogleSignIn,
  onGoogleSignOut,
  onSelectContract,
  onCreateContract,
  onUpdateContract,
  onDeleteContract,
}: ContractsWorkspaceProps) {
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState(false);
  const [confirmSaveDrive, setConfirmSaveDrive] = useState(false);
  const [savingDrive, setSavingDrive] = useState(false);
  const [savedDrive, setSavedDrive] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);
  const sheetRef = useRef<HTMLElement>(null);

  const activeDoc = useMemo(
    () => contracts.find((c) => c.id === activeContractId) ?? contracts[0],
    [contracts, activeContractId]
  );

  if (!activeDoc) return null;

  const accent =
    ACCENT_COLORS[activeDoc.accentColor] ?? ACCENT_COLORS.maritime;
  const isAgro =
    activeDoc.activityCategory === 'agro' ||
    activeDoc.type === 'agro_export' ||
    activeDoc.brandSector.includes('Nile Green Harvest');

  const handleNewContract = (type: ContractType = 'agro_export') => {
    const tpl = CONTRACT_TEMPLATES[type];
    const today = getTodayIso();
    const seq = String(contracts.length + 1).padStart(2, '0');
    const prefix = type === 'agro_export' ? 'CTR-NGH' : 'CTR-NL';
    const created: ContractDocument = {
      id: createNewId('ctr'),
      docNumber: `${prefix}-${new Date().getFullYear()}-${seq}`,
      type,
      title: tpl.defaultTitle,
      issueDate: today,
      effectiveDate: today,
      expiryDate: addDaysToIso(today, 365),
      activityCategory:
        type === 'agro_export'
          ? 'agro'
          : type === 'food_school_supply'
            ? 'supplies'
            : 'catering',
      brandSector:
        type === 'agro_export'
          ? 'حصاد النيل الأخضر (Nile Green Harvest)'
          : 'الشركة الوطنية اللوجيستية',
      partyBName: '',
      partyBRep: '',
      partyBTaxId: '',
      partyBAddress: '',
      deliverySite: '',
      incoterms:
        type === 'agro_export'
          ? INCOTERMS_OPTIONS[1]
          : INCOTERMS_OPTIONS[0],
      contractValue: 0,
      currency: type === 'agro_export' ? 'USD' : 'EGP',
      paymentTerms: activeDoc.paymentTerms,
      preamble: tpl.defaultPreamble,
      clauses: tpl.clauses.map((c) => ({
        id: createNewId('cl'),
        heading: c.heading,
        body: c.body,
      })),
      accentColor: type === 'agro_export' ? 'nile_green' : 'maritime',
      showEnglishName: true,
      showElectronicSignature: true,
      updatedAt: new Date().toISOString(),
    };
    onCreateContract(created);
  };

  const applyTemplate = (type: ContractType) => {
    const tpl = CONTRACT_TEMPLATES[type];
    onUpdateContract({
      ...activeDoc,
      type,
      activityCategory:
        type === 'agro_export'
          ? 'agro'
          : type === 'food_school_supply'
            ? 'supplies'
            : 'catering',
      brandSector:
        type === 'agro_export'
          ? 'حصاد النيل الأخضر (Nile Green Harvest)'
          : activeDoc.brandSector,
      accentColor: type === 'agro_export' ? 'nile_green' : activeDoc.accentColor,
      title: tpl.defaultTitle,
      preamble: tpl.defaultPreamble,
      clauses: tpl.clauses.map((c) => ({
        id: createNewId('cl'),
        heading: c.heading,
        body: c.body,
      })),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleExportPdf = async () => {
    if (!sheetRef.current) return;
    setExporting(true);
    try {
      await exportElementToPdf(
        sheetRef.current,
        activeDoc.docNumber || 'contract_document'
      );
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
    if (!sheetRef.current) return;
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
      const blob = await generatePdfBlobFromElement(sheetRef.current);
      const uploaded = await uploadPdfToGoogleDrive({
        accessToken: token,
        blob,
        fileName: activeDoc.docNumber || 'contract_document',
        description: `${activeDoc.title} — ${activeDoc.partyBName || 'عقد رسمي'}`,
      });
      onUpdateContract({
        ...activeDoc,
        driveAttachments: [...(activeDoc.driveAttachments ?? []), uploaded],
        updatedAt: new Date().toISOString(),
      });
      setConfirmSaveDrive(false);
      setSavedDrive(true);
      setTimeout(() => setSavedDrive(false), 2500);
    } catch (err) {
      setDriveError(
        err instanceof Error
          ? err.message
          : 'تعذّر حفظ العقد في Google Drive.'
      );
      setConfirmSaveDrive(false);
    } finally {
      setSavingDrive(false);
    }
  };

  return (
    <div className="max-w-[1440px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 min-w-0">
      {/* Left Pane: Contract & Document Editor */}
      <div className="no-print lg:col-span-5 bg-white lg:border-l border-slate-200 px-3 sm:px-6 lg:px-8 py-6 space-y-6 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div className="min-w-0">
            <h1 className="font-display text-lg font-bold text-[#0B2545]">
              العقود والملفات الرسمية
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              عقود تصدير حصاد النيل الأخضر، الإعاشة، التوريدات، والخطابات الرسمية
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleNewContract(activeDoc.type)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0B2545] rounded-lg hover:bg-[#13315C] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>عقد / ملف جديد</span>
          </button>
        </div>

        {/* Selector */}
        <div className="flex items-center gap-2 min-w-0">
          <select
            aria-label="اختيار العقد أو الملف"
            value={activeDoc.id}
            onChange={(e) => onSelectContract(e.target.value)}
            className={`${inputBaseClass} flex-1 bg-slate-50`}
          >
            {contracts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.docNumber} — {c.partyBName || c.title}
              </option>
            ))}
          </select>
          {contracts.length > 1 && (
            <button
              type="button"
              onClick={() => onDeleteContract(activeDoc.id)}
              title="حذف المستند"
              className="p-2 text-slate-400 hover:text-red-600 border border-slate-200 rounded-lg cursor-pointer shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2 min-w-0">
            <label htmlFor="ctr-type" className={labelBaseClass}>
              نموذج العقد / الملف (تعبئة البنود القياسية)
            </label>
            <select
              id="ctr-type"
              value={activeDoc.type}
              onChange={(e) => applyTemplate(e.target.value as ContractType)}
              className={inputBaseClass}
            >
              {(Object.keys(CONTRACT_TEMPLATES) as ContractType[]).map(
                (key) => (
                  <option key={key} value={key}>
                    {CONTRACT_TEMPLATES[key].label}
                  </option>
                )
              )}
            </select>
          </div>

          <div className="min-w-0">
            <label htmlFor="ctr-num" className={labelBaseClass}>
              الكود التسلسلي للعقد
            </label>
            <input
              id="ctr-num"
              type="text"
              dir="ltr"
              value={activeDoc.docNumber}
              onChange={(e) =>
                onUpdateContract({...activeDoc, docNumber: e.target.value})
              }
              className={`${inputBaseClass} font-mono text-right`}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="ctr-issue" className={labelBaseClass}>
              تاريخ التحرير
            </label>
            <input
              id="ctr-issue"
              type="date"
              value={activeDoc.issueDate}
              onChange={(e) =>
                onUpdateContract({...activeDoc, issueDate: e.target.value})
              }
              className={`${inputBaseClass} font-mono`}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="ctr-eff" className={labelBaseClass}>
              تاريخ السريان
            </label>
            <input
              id="ctr-eff"
              type="date"
              value={activeDoc.effectiveDate}
              onChange={(e) =>
                onUpdateContract({...activeDoc, effectiveDate: e.target.value})
              }
              className={`${inputBaseClass} font-mono`}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="ctr-exp" className={labelBaseClass}>
              تاريخ الانتهاء
            </label>
            <input
              id="ctr-exp"
              type="date"
              value={activeDoc.expiryDate}
              onChange={(e) =>
                onUpdateContract({...activeDoc, expiryDate: e.target.value})
              }
              className={`${inputBaseClass} font-mono`}
            />
          </div>

          <div className="sm:col-span-2 min-w-0">
            <label htmlFor="ctr-title" className={labelBaseClass}>
              عنوان العقد أو الخطاب
            </label>
            <input
              id="ctr-title"
              type="text"
              value={activeDoc.title}
              onChange={(e) =>
                onUpdateContract({...activeDoc, title: e.target.value})
              }
              className={inputBaseClass}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="ctr-act" className={labelBaseClass}>
              تصنيف النشاط
            </label>
            <select
              id="ctr-act"
              value={activeDoc.activityCategory}
              onChange={(e) =>
                onUpdateContract({
                  ...activeDoc,
                  activityCategory: e.target.value as ActivityCategory,
                })
              }
              className={inputBaseClass}
            >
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
            <label htmlFor="ctr-sec" className={labelBaseClass}>
              القطاع التشغيلي
            </label>
            <select
              id="ctr-sec"
              value={activeDoc.brandSector}
              onChange={(e) =>
                onUpdateContract({...activeDoc, brandSector: e.target.value})
              }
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
            <label htmlFor="ctr-val" className={labelBaseClass}>
              القيمة التقديرية للعقد
            </label>
            <input
              id="ctr-val"
              type="number"
              min="0"
              step="any"
              dir="ltr"
              value={activeDoc.contractValue}
              onChange={(e) =>
                onUpdateContract({
                  ...activeDoc,
                  contractValue: parseFloat(e.target.value) || 0,
                })
              }
              className={`${inputBaseClass} font-mono text-right`}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="ctr-curr" className={labelBaseClass}>
              العملة
            </label>
            <select
              id="ctr-curr"
              value={activeDoc.currency}
              onChange={(e) =>
                onUpdateContract({
                  ...activeDoc,
                  currency: e.target.value as CurrencyCode,
                })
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
        </div>

        <hr className="border-slate-200" />

        {/* Party B */}
        <div className="space-y-3 min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">
            بيانات الطرف الثاني (العميل / المستورد / الجهة)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="min-w-0">
              <label htmlFor="pb-name" className={labelBaseClass}>
                الاسم القانوني للطرف الثاني
              </label>
              <input
                id="pb-name"
                type="text"
                value={activeDoc.partyBName}
                onChange={(e) =>
                  onUpdateContract({...activeDoc, partyBName: e.target.value})
                }
                className={inputBaseClass}
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="pb-rep" className={labelBaseClass}>
                الممثل المفوض
              </label>
              <input
                id="pb-rep"
                type="text"
                value={activeDoc.partyBRep}
                onChange={(e) =>
                  onUpdateContract({...activeDoc, partyBRep: e.target.value})
                }
                className={inputBaseClass}
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="pb-tax" className={labelBaseClass}>
                السجل التجاري / الرقم الضريبي
              </label>
              <input
                id="pb-tax"
                type="text"
                dir="ltr"
                value={activeDoc.partyBTaxId}
                onChange={(e) =>
                  onUpdateContract({...activeDoc, partyBTaxId: e.target.value})
                }
                className={`${inputBaseClass} font-mono text-right`}
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="pb-site" className={labelBaseClass}>
                موقع التسليم / الشحن
              </label>
              <input
                id="pb-site"
                type="text"
                value={activeDoc.deliverySite}
                onChange={(e) =>
                  onUpdateContract({...activeDoc, deliverySite: e.target.value})
                }
                className={inputBaseClass}
              />
            </div>
            <div className="sm:col-span-2 min-w-0">
              <label htmlFor="pb-addr" className={labelBaseClass}>
                عنوان الطرف الثاني
              </label>
              <input
                id="pb-addr"
                type="text"
                value={activeDoc.partyBAddress}
                onChange={(e) =>
                  onUpdateContract({...activeDoc, partyBAddress: e.target.value})
                }
                className={inputBaseClass}
              />
            </div>
          </div>
        </div>

        <hr className="border-slate-200" />

        {/* Clauses */}
        <div className="space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              التمهيد وبنود العقد
            </h2>
            <button
              type="button"
              onClick={() =>
                onUpdateContract({
                  ...activeDoc,
                  clauses: [
                    ...activeDoc.clauses,
                    {
                      id: createNewId('cl'),
                      heading: `البند رقم (${activeDoc.clauses.length + 1})`,
                      body: '',
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0B2545] bg-[#EFF4F9] border border-[#1D4E89]/30 rounded-md hover:bg-sky-50 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة بند</span>
            </button>
          </div>

          <textarea
            rows={3}
            aria-label="تمهيد العقد"
            value={activeDoc.preamble}
            onChange={(e) =>
              onUpdateContract({...activeDoc, preamble: e.target.value})
            }
            className={inputBaseClass}
          />

          <div className="space-y-3">
            {activeDoc.clauses.map((clause) => (
              <div
                key={clause.id}
                className="p-3 border border-slate-200 rounded-lg space-y-2 min-w-0"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={clause.heading}
                    onChange={(e) =>
                      onUpdateContract({
                        ...activeDoc,
                        clauses: activeDoc.clauses.map((c) =>
                          c.id === clause.id
                            ? {...c, heading: e.target.value}
                            : c
                        ),
                      })
                    }
                    className="flex-1 min-w-0 px-2.5 py-1 text-base lg:text-xs font-bold text-[#0B2545] bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-[#0B2545]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateContract({
                        ...activeDoc,
                        clauses: activeDoc.clauses.filter(
                          (c) => c.id !== clause.id
                        ),
                      })
                    }
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                    title="حذف البند"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={clause.body}
                  onChange={(e) =>
                    onUpdateContract({
                      ...activeDoc,
                      clauses: activeDoc.clauses.map((c) =>
                        c.id === clause.id ? {...c, body: e.target.value} : c
                      ),
                    })
                  }
                  className={`${inputBaseClass} lg:text-xs`}
                />
              </div>
            ))}
          </div>
        </div>

        <hr className="border-slate-200" />

        <DriveAttachmentsSection
          attachments={activeDoc.driveAttachments ?? []}
          googleUser={googleUser}
          accessToken={accessToken}
          isSigningIn={isSigningIn}
          onSignIn={onGoogleSignIn}
          onSignOut={onGoogleSignOut}
          onChangeAttachments={(next) =>
            onUpdateContract({
              ...activeDoc,
              driveAttachments: next,
              updatedAt: new Date().toISOString(),
            })
          }
        />
      </div>

      {/* Right Pane: Live Print-Ready Contract Preview */}
      <div className="print-only-container lg:col-span-7 px-3 sm:px-6 lg:px-8 py-6 min-w-0 max-w-full">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-200/90">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              {(Object.keys(ACCENT_COLORS) as AccentColorKey[]).map((key) => {
                const color = ACCENT_COLORS[key];
                const active = activeDoc.accentColor === key;
                return (
                  <button
                    key={key}
                    type="button"
                    title={color.name}
                    onClick={() =>
                      onUpdateContract({...activeDoc, accentColor: key})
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
                checked={activeDoc.showEnglishName}
                onChange={(e) =>
                  onUpdateContract({
                    ...activeDoc,
                    showEnglishName: e.target.checked,
                  })
                }
                className="w-3.5 h-3.5 rounded accent-[#0B2545]"
              />
              <span>الاسم بالإنجليزية</span>
            </label>

            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={activeDoc.showElectronicSignature}
                onChange={(e) =>
                  onUpdateContract({
                    ...activeDoc,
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
            <button
              type="button"
              onClick={() => {
                void handleRequestSaveToDrive();
              }}
              disabled={savingDrive}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0B2545] bg-[#EFF4F9] border border-[#1D4E89]/30 rounded-lg hover:bg-sky-100 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {savedDrive ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span className="text-emerald-800">حُفظ في Drive</span>
                </>
              ) : (
                <>
                  <CloudUpload className="w-3.5 h-3.5" />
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
          description="هل تريد إنشاء وحفظ نسخة PDF من هذا العقد أو الملف الرسمي داخل حساب Google Drive الخاص بك؟"
          targetName={`${activeDoc.docNumber || 'contract_document'}.pdf`}
          busy={savingDrive}
          onConfirm={() => {
            void handleConfirmSaveToDrive();
          }}
          onCancel={() => {
            if (!savingDrive) setConfirmSaveDrive(false);
          }}
        />

        <article
          ref={sheetRef}
          dir="rtl"
          className="invoice-paper-sheet bg-white border border-slate-300 shadow-[0_2px_10px_rgba(11,37,69,0.06),0_20px_48px_-12px_rgba(11,37,69,0.14)] mx-auto w-full max-w-[794px] lg:min-h-[980px] flex flex-col justify-between p-3.5 sm:p-8"
        >
          <div className="space-y-4 min-w-0">
            <BillOfLadingHeader
              sender={sender}
              accentColor={activeDoc.accentColor}
              documentTypeAr={CONTRACT_TEMPLATES[activeDoc.type].label}
              documentTypeEn="OFFICIAL CONTRACT & LOGISTICS AGREEMENT"
              documentNumber={activeDoc.docNumber}
              referenceLabel="القطاع التشغيلي"
              referenceValue={activeDoc.brandSector}
              isAgroExport={isAgro}
              showEnglishName={activeDoc.showEnglishName}
              metaRows={[
                {label: 'تاريخ التحرير', value: formatDateShort(activeDoc.issueDate)},
                {
                  label: 'بداية السريان',
                  value: formatDateShort(activeDoc.effectiveDate),
                },
                {
                  label: 'تاريخ الانتهاء',
                  value: formatDateShort(activeDoc.expiryDate),
                },
              ]}
              logoError={logoError}
              onLogoError={() => setLogoError(true)}
            />

            {/* Contract Title */}
            <div
              className="border px-4 py-2.5 text-center"
              style={{
                borderColor: `${accent.hex}45`,
                backgroundColor: accent.softBg,
              }}
            >
              <h2
                className="font-display text-base font-bold break-words"
                style={{color: accent.hex}}
              >
                {activeDoc.title}
              </h2>
            </div>

            {/* Party A vs Party B Boxed Table */}
            <div
              className="border grid grid-cols-1 sm:grid-cols-12 text-xs overflow-hidden"
              style={{borderColor: `${accent.hex}45`}}
            >
              <div
                className="sm:col-span-6 p-3 sm:border-l border-b sm:border-b-0 space-y-1 min-w-0"
                style={{borderColor: `${accent.hex}35`}}
              >
                <div
                  className="text-[10px] font-bold"
                  style={{color: accent.secondaryHex}}
                >
                  الطرف الأول (المُورّد / المُنفّذ)
                </div>
                <div className="font-bold text-slate-900 break-words">
                  {sender.businessName}
                </div>
                <div className="text-[11px] text-slate-600 break-words">
                  الممثل القانوني والمدير المسؤول: {sender.legalRepresentative}
                </div>
                <div className="text-[11px] text-slate-600 break-words">
                  سجل تجاري: {sender.commercialRegister} · ب.ض: {sender.taxId}
                </div>
              </div>

              <div className="sm:col-span-6 p-3 space-y-1 min-w-0">
                <div
                  className="text-[10px] font-bold"
                  style={{color: accent.secondaryHex}}
                >
                  الطرف الثاني (العميل / المستورد)
                </div>
                <div className="font-bold text-slate-900 break-words">
                  {activeDoc.partyBName || 'اسم الطرف الثاني'}
                </div>
                {activeDoc.partyBRep && (
                  <div className="text-[11px] text-slate-600 break-words">
                    يمثله: {activeDoc.partyBRep}
                  </div>
                )}
                {activeDoc.partyBTaxId && (
                  <div className="text-[11px] text-slate-600">
                    سجل / رقم ضريبي:{' '}
                    <span dir="ltr" className="font-mono">
                      {activeDoc.partyBTaxId}
                    </span>
                  </div>
                )}
                {activeDoc.partyBAddress && (
                  <div className="text-[11px] text-slate-600 break-words">
                    {activeDoc.partyBAddress}
                  </div>
                )}
              </div>

              <div
                className="sm:col-span-12 border-t px-3 py-2 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3 text-[11px]"
                style={{borderColor: `${accent.hex}35`}}
              >
                <div className="min-w-0">
                  <span className="text-slate-500">موقع التسليم: </span>
                  <span className="font-semibold text-slate-800 break-words">
                    {activeDoc.deliverySite || '—'}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-slate-500">شروط التسليم: </span>
                  <span className="font-semibold text-slate-800 break-words">
                    {activeDoc.incoterms}
                  </span>
                </div>
                {activeDoc.contractValue > 0 && (
                  <div className="shrink-0">
                    <span className="text-slate-500">القيمة التعاقدية: </span>
                    <span
                      dir="ltr"
                      className="font-mono font-bold"
                      style={{color: accent.hex}}
                    >
                      {formatCurrency(
                        activeDoc.contractValue,
                        activeDoc.currency
                      )}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Preamble */}
            <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line break-words">
              {activeDoc.preamble}
            </p>

            {/* Numbered Clauses */}
            <div className="space-y-3">
              {activeDoc.clauses.map((clause) => (
                <div
                  key={clause.id}
                  className="border-r-2 pr-3 py-0.5"
                  style={{borderColor: accent.hex}}
                >
                  <h3
                    className="font-display text-xs font-bold"
                    style={{color: accent.hex}}
                  >
                    {clause.heading}
                  </h3>
                  <p className="text-xs text-slate-700 leading-relaxed mt-1 whitespace-pre-line break-words">
                    {clause.body}
                  </p>
                </div>
              ))}
            </div>

            {activeDoc.paymentTerms && (
              <div
                className="border p-3 text-[11px] text-slate-600"
                style={{borderColor: `${accent.hex}35`}}
              >
                <div
                  className="font-bold text-[10.5px] mb-1"
                  style={{color: accent.hex}}
                >
                  الحسابات البنكية المعتمدة للتعاقد
                </div>
                <p className="whitespace-pre-line leading-relaxed break-words">
                  {activeDoc.paymentTerms}
                </p>
              </div>
            )}
          </div>

          {activeDoc.showElectronicSignature && (
            <div className="mt-6">
              <ElectronicSignatureBlock
                sender={sender}
                accentColor={activeDoc.accentColor}
                recipientLabel="توقيع وختم الطرف الثاني"
              />
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
