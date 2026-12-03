export type DocumentType = 'rfq' | 'quote' | 'po' | 'invoice';

export type InvoiceStatus = 'draft' | 'sent' | 'paid';

export type DiscountType = 'percent' | 'fixed';

export type TaxMode = 'exclusive' | 'inclusive';

export type ActivityCategory = 'catering' | 'supplies' | 'agro';

export type PaymentMethod =
  | 'bank_transfer'
  | 'cash'
  | 'cheque'
  | 'lc'
  | 'instapay'
  | 'vodafone_cash'
  | 'fawry';

export type CurrencyCode = 'EGP' | 'USD' | 'SAR' | 'AED' | 'EUR' | 'GBP';

export type AccentColorKey = 'maritime' | 'ocean' | 'nile_green' | 'teal';

export const ELECTRONIC_SIGNATURE_URL =
  'https://sites.google.com/view/interactive-digital-business-c/full-page-embed';

export const DOCUMENT_TYPES: Record<
  DocumentType,
  {
    prefix: string;
    labelAr: string;
    shortLabel: string;
    labelEn: string;
    nextType: DocumentType | null;
    nextButtonLabel: string | null;
    order: number;
  }
> = {
  rfq: {
    prefix: 'RFQ',
    labelAr: 'طلب عرض سعر',
    shortLabel: 'طلب عرض سعر (RFQ)',
    labelEn: 'REQUEST FOR QUOTATION · RFQ',
    nextType: 'quote',
    nextButtonLabel: 'تحويل إلى عرض سعر (Quotation)',
    order: 1,
  },
  quote: {
    prefix: 'QT',
    labelAr: 'عرض سعر رسمي',
    shortLabel: 'عرض سعر (Quotation)',
    labelEn: 'COMMERCIAL QUOTATION · QT',
    nextType: 'po',
    nextButtonLabel: 'تحويل إلى أمر توريد (PO)',
    order: 2,
  },
  po: {
    prefix: 'PO',
    labelAr: 'أمر توريد / شراء معتمد',
    shortLabel: 'أمر توريد (PO)',
    labelEn: 'PURCHASE ORDER · PO',
    nextType: 'invoice',
    nextButtonLabel: 'إصدار فاتورة (Invoice)',
    order: 3,
  },
  invoice: {
    prefix: 'INV',
    labelAr: 'فاتورة تجارية ومستخلص توريد',
    shortLabel: 'فاتورة (Invoice)',
    labelEn: 'COMMERCIAL INVOICE · B/L MANIFEST',
    nextType: null,
    nextButtonLabel: null,
    order: 4,
  },
};

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
}

export const CURRENCIES: CurrencyConfig[] = [
  {code: 'EGP', symbol: 'ج.م', label: 'EGP — جنيه مصري'},
  {code: 'USD', symbol: '$', label: 'USD — دولار أمريكي'},
  {code: 'SAR', symbol: 'ر.س', label: 'SAR — ريال سعودي'},
  {code: 'AED', symbol: 'د.إ', label: 'AED — درهم إماراتي'},
  {code: 'EUR', symbol: '€', label: 'EUR — يورو أوروبي'},
  {code: 'GBP', symbol: '£', label: 'GBP — جنيه إسترليني'},
];

export const ACCENT_COLORS: Record<
  AccentColorKey,
  {
    name: string;
    hex: string;
    darkHex: string;
    softBg: string;
    borderHex: string;
    secondaryHex: string;
  }
> = {
  maritime: {
    name: 'كحلي بوليصة الشحن البحري',
    hex: '#0B2545',
    darkHex: '#07172E',
    softBg: '#EFF4F9',
    borderHex: '#1D4E89',
    secondaryHex: '#0E7490',
  },
  ocean: {
    name: 'أزرق محيطي',
    hex: '#1D4E89',
    darkHex: '#13315C',
    softBg: '#F0F6FC',
    borderHex: '#1D4E89',
    secondaryHex: '#0B2545',
  },
  nile_green: {
    name: 'أخضر حصاد النيل الأخضر',
    hex: '#14532D',
    darkHex: '#052E16',
    softBg: '#F0FDF4',
    borderHex: '#15803D',
    secondaryHex: '#0B2545',
  },
  teal: {
    name: 'أزرق فيروزي بحري',
    hex: '#0E7490',
    darkHex: '#155E75',
    softBg: '#ECFEFF',
    borderHex: '#0E7490',
    secondaryHex: '#0B2545',
  },
};

export const ACTIVITY_CATEGORIES: Record<
  ActivityCategory,
  {label: string; shortLabel: string; costCenterCode: string}
> = {
  catering: {
    label: 'الإعاشة والوجبات والمطابخ والمنافذ',
    shortLabel: 'الإعاشة والوجبات',
    costCenterCode: 'CC-CAT',
  },
  supplies: {
    label: 'التوريدات الغذائية والتغذية المدرسية والسلع',
    shortLabel: 'التوريدات الغذائية',
    costCenterCode: 'CC-SUP',
  },
  agro: {
    label: 'التصدير الزراعي — حصاد النيل الأخضر والأعلاف',
    shortLabel: 'حصاد النيل الأخضر والتصدير',
    costCenterCode: 'CC-NGH',
  },
};

export const BRAND_SECTORS = [
  'حصاد النيل الأخضر (Nile Green Harvest)',
  'الشركة الوطنية اللوجيستية',
  'باسط (BASIT)',
  'كيتيرينج مصر (Catering Egypt)',
  'كيترينج العين / مطبخ العين',
  'مجالس ضيافة العين',
  'LAZIZO',
  'Ha-Be Market / BAHE',
];

export const ITEM_UNITS = [
  'وجبة',
  'كجم',
  'طن',
  'كرتونة',
  'طبق',
  'بالة',
  'شيكارة',
  'عبوة',
  'حاوية 40 قدم',
  'حاوية 20 قدم',
  'طرد',
  'صندوق',
  'يوم تشغيل',
  'خدمة',
];

export const PAYMENT_METHODS: Record<PaymentMethod, string> = {
  bank_transfer: 'تحويل بنكي (البنك الأهلي الكويتي)',
  cash: 'نقدي',
  cheque: 'شيك بنكي',
  lc: 'اعتماد مستندي (LC)',
  instapay: 'إنستا باي (InstaPay)',
  vodafone_cash: 'فودافون كاش',
  fawry: 'فوري (Fawry)',
};

export const INCOTERMS_OPTIONS = [
  'تسليم محلي (مقر العميل / المصنع)',
  'FOB — تسليم على ظهر السفينة (ميناء الشحن)',
  'CIF — التكلفة والتأمين والشحن (ميناء الوصول)',
  'CFR — التكلفة والشحن البحري (ميناء الوصول)',
  'EXW — تسليم المزرعة / محطة الفرز',
  'DDP — تسليم خالص الرسوم الجمركية',
];

export interface ExportLogisticsDetails {
  hsCode: string;
  originFarmOrPackhouse: string;
  packagingSpec: string;
  containerTemp: string;
  netWeightKg: string;
  grossWeightKg: string;
  destinationCountry: string;
  certificates: string;
}

export interface LineItem {
  id: string;
  code: string;
  description: string;
  details?: string;
  unit: string;
  quantity: number;
  rate: number;
}

export interface SenderProfile {
  businessName: string;
  englishName: string;
  legalEntity: string;
  legalRepresentative: string;
  commercialRegister: string;
  taxId: string;
  email: string;
  agroEmail: string;
  followUpEmail: string;
  phone: string;
  extraPhones: string;
  address: string;
  slogan: string;
  logoUrl: string;
  eSignatureUrl: string;
  eSignatureCustomImage: string;
}

export interface DriveAttachment {
  id: string;
  name: string;
  mimeType: string;
  url: string;
  sizeBytes?: number;
  pickedAt: string;
}

export interface ClientDetails {
  name: string;
  contactPerson: string;
  taxId: string;
  email: string;
  address: string;
}

export interface MealComponentSpec {
  id: string;
  item: string;
  quantityOrWeight: string;
}

export interface Invoice {
  id: string;
  docType: DocumentType;
  invoiceNumber: string;
  linkedRefNumber: string;
  blReference: string;
  projectTitle: string;
  portOfLoading: string;
  deliveryLocation: string;
  incoterms: string;
  carrierOrVessel: string;
  activityCategory: ActivityCategory;
  brandSector: string;
  paymentMethod: PaymentMethod;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;
  paidDate?: string;
  currency: CurrencyCode;
  accentColor: AccentColorKey;
  showStatusStamp: boolean;
  showEnglishName: boolean;
  showElectronicSignature: boolean;
  exportDetails: ExportLogisticsDetails;
  mealComponents?: MealComponentSpec[];
  supplyScheduleNote?: string;
  vatExclusionNote?: string;
  supplierCommitments?: string[];
  closingStatement?: string;
  sender: SenderProfile;
  client: ClientDetails;
  items: LineItem[];
  discountType: DiscountType;
  discountValue: number;
  taxMode: TaxMode;
  taxLabel: string;
  taxRate: number;
  notes: string;
  paymentTerms: string;
  driveAttachments?: DriveAttachment[];
  updatedAt: string;
}

export interface InvoiceTotals {
  subtotal: number;
  discountAmount: number;
  taxableSubtotal: number;
  taxAmount: number;
  total: number;
}

export type ContractType =
  | 'catering_supply'
  | 'food_school_supply'
  | 'agro_export'
  | 'official_letter';

export interface ContractClause {
  id: string;
  heading: string;
  body: string;
}

export interface ContractDocument {
  id: string;
  docNumber: string;
  type: ContractType;
  title: string;
  issueDate: string;
  effectiveDate: string;
  expiryDate: string;
  activityCategory: ActivityCategory;
  brandSector: string;
  partyBName: string;
  partyBRep: string;
  partyBTaxId: string;
  partyBAddress: string;
  deliverySite: string;
  incoterms: string;
  contractValue: number;
  currency: CurrencyCode;
  paymentTerms: string;
  preamble: string;
  clauses: ContractClause[];
  accentColor: AccentColorKey;
  showEnglishName: boolean;
  showElectronicSignature: boolean;
  driveAttachments?: DriveAttachment[];
  updatedAt: string;
}

export type ReportType =
  | 'revenue_cost_center'
  | 'receivables_status'
  | 'catering_agro_operations';

export interface OperationalReport {
  id: string;
  reportNumber: string;
  type: ReportType;
  title: string;
  periodStart: string;
  periodEnd: string;
  preparedBy: string;
  activityFilter: 'all' | ActivityCategory;
  executiveSummary: string;
  recommendations: string;
  accentColor: AccentColorKey;
  showElectronicSignature: boolean;
}
