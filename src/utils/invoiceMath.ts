import {
  CurrencyCode,
  DOCUMENT_TYPES,
  DocumentType,
  Invoice,
  InvoiceTotals,
} from '../types/invoice';

function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateLineTotal(quantity: number, rate: number): number {
  const safeQty = Number.isFinite(quantity) ? Math.max(0, quantity) : 0;
  const safeRate = Number.isFinite(rate) ? Math.max(0, rate) : 0;
  return roundMoney(safeQty * safeRate);
}

export function calculateInvoiceTotals(invoice: Invoice): InvoiceTotals {
  const subtotal = roundMoney(
    invoice.items.reduce(
      (sum, item) => sum + calculateLineTotal(item.quantity, item.rate),
      0
    )
  );

  const rawDiscount = Number.isFinite(invoice.discountValue)
    ? Math.max(0, invoice.discountValue)
    : 0;

  let discountAmount = 0;
  if (invoice.discountType === 'percent') {
    const cappedPct = Math.min(100, rawDiscount);
    discountAmount = roundMoney((subtotal * cappedPct) / 100);
  } else {
    discountAmount = roundMoney(Math.min(subtotal, rawDiscount));
  }

  const netAfterDiscount = roundMoney(Math.max(0, subtotal - discountAmount));
  const safeTaxRate = Number.isFinite(invoice.taxRate)
    ? Math.max(0, Math.min(100, invoice.taxRate))
    : 0;

  if (invoice.taxMode === 'inclusive' && safeTaxRate > 0) {
    const taxableSubtotal = roundMoney(
      netAfterDiscount / (1 + safeTaxRate / 100)
    );
    const taxAmount = roundMoney(netAfterDiscount - taxableSubtotal);
    return {
      subtotal,
      discountAmount,
      taxableSubtotal,
      taxAmount,
      total: netAfterDiscount,
    };
  }

  const taxableSubtotal = netAfterDiscount;
  const taxAmount = roundMoney((taxableSubtotal * safeTaxRate) / 100);
  const total = roundMoney(taxableSubtotal + taxAmount);

  return {
    subtotal,
    discountAmount,
    taxableSubtotal,
    taxAmount,
    total,
  };
}

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat('ar-EG-u-nu-latn', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeAmount);
  } catch {
    return `${safeAmount.toFixed(2)} ${currency}`;
  }
}

export function formatDateShort(isoDate: string): string {
  if (!isoDate) return '—';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('ar-EG-u-nu-latn', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToIso(isoDate: string, days: number): string {
  const base = isoDate ? new Date(`${isoDate}T00:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return getTodayIso();
  base.setDate(base.getDate() + days);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Generates sequential serial codes starting strictly from 01 per document type:
 * RFQ-2026-01, QT-2026-01, PO-2026-01, INV-2026-01
 */
export function generateNextDocumentNumber(
  documents: Invoice[],
  docType: DocumentType
): string {
  const year = new Date().getFullYear();
  const prefix = DOCUMENT_TYPES[docType].prefix;
  let maxSeq = 0;

  for (const doc of documents) {
    if (doc.docType !== docType) continue;
    const match = doc.invoiceNumber.match(/(\d+)$/);
    if (match) {
      const seq = parseInt(match[1], 10);
      if (seq > maxSeq) maxSeq = seq;
    }
  }

  const next = String(maxSeq + 1).padStart(2, '0');
  return `${prefix}-${year}-${next}`;
}

export function createNewId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}
