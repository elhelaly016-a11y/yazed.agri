import {toPng} from 'html-to-image';
import {jsPDF} from 'jspdf';
import QRCode from 'qrcode';
import {
  ACCENT_COLORS,
  ACTIVITY_CATEGORIES,
  DOCUMENT_TYPES,
  ELECTRONIC_SIGNATURE_URL,
  Invoice,
  PAYMENT_METHODS,
} from '../types/invoice';
import {
  calculateInvoiceTotals,
  calculateLineTotal,
  formatCurrency,
  formatDateShort,
} from './invoiceMath';

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function hasAgroExportInfo(invoice: Invoice): boolean {
  const ed = invoice.exportDetails;
  return (
    invoice.activityCategory === 'agro' ||
    invoice.brandSector.includes('Nile Green Harvest') ||
    Boolean(
      ed?.hsCode ||
        ed?.packagingSpec ||
        ed?.containerTemp ||
        ed?.netWeightKg ||
        ed?.destinationCountry
    )
  );
}

async function buildOffscreenInvoiceElement(
  invoice: Invoice
): Promise<HTMLElement> {
  const totals = calculateInvoiceTotals(invoice);
  const accent = ACCENT_COLORS[invoice.accentColor] ?? ACCENT_COLORS.maritime;
  const activity = ACTIVITY_CATEGORIES[invoice.activityCategory];
  const docMeta = DOCUMENT_TYPES[invoice.docType ?? 'invoice'];
  const isAgro = hasAgroExportInfo(invoice);
  const statusLabels: Record<string, string> = {
    draft: 'مسودة',
    sent: 'مُرسلة',
    paid: 'مدفوعة',
  };

  let qrUrl = '';
  try {
    qrUrl = await QRCode.toDataURL(
      invoice.sender.eSignatureUrl || ELECTRONIC_SIGNATURE_URL,
      {
        width: 120,
        margin: 1,
        color: {dark: accent.hex, light: '#FFFFFF'},
      }
    );
  } catch {
    qrUrl = '';
  }

  const rowsHtml = invoice.items
    .map((item) => {
      const lineTotal = calculateLineTotal(item.quantity, item.rate);
      return `
        <tr style="border-bottom: 1px solid #cbd5e1;">
          <td style="padding: 9px 8px; font-family: monospace; font-size: 11px; color: #334155; direction: ltr; text-align: right; border-left: 1px solid #e2e8f0;">${escapeHtml(
            item.code || '—'
          )}</td>
          <td style="padding: 9px 8px; vertical-align: top; border-left: 1px solid #e2e8f0;">
            <div style="font-weight: 600; color: #0f172a; font-size: 12px;">${escapeHtml(
              item.description || 'صنف بدون عنوان'
            )}</div>
            ${
              item.details
                ? `<div style="color: #64748b; font-size: 10.5px; margin-top: 2px;">${escapeHtml(
                    item.details
                  )}</div>`
                : ''
            }
          </td>
          <td style="padding: 9px 6px; text-align: center; font-size: 11px; color: #334155; border-left: 1px solid #e2e8f0;">${escapeHtml(
            item.unit || 'وحدة'
          )}</td>
          <td style="padding: 9px 6px; text-align: left; font-size: 11px; color: #334155; font-family: monospace; direction: ltr; border-left: 1px solid #e2e8f0;">${
            item.quantity
          }</td>
          <td style="padding: 9px 6px; text-align: left; font-size: 11px; color: #334155; font-family: monospace; direction: ltr; border-left: 1px solid #e2e8f0;">${escapeHtml(
            formatCurrency(item.rate, invoice.currency)
          )}</td>
          <td style="padding: 9px 8px; text-align: left; font-size: 11px; font-weight: 700; color: #0f172a; font-family: monospace; direction: ltr;">${escapeHtml(
            formatCurrency(lineTotal, invoice.currency)
          )}</td>
        </tr>
      `;
    })
    .join('');

  const ed = invoice.exportDetails;
  const agroBlockHtml = isAgro
    ? `
      <div style="margin-top: 12px; border: 1px solid ${accent.hex}55; background: #F8FBF9;">
        <div style="background: #14532D; color: #fff; padding: 5px 10px; font-size: 10px; font-weight: 700; display: flex; justify-content: space-between;">
          <span>بيانات الشحن والتصدير الزراعي — مشروع حصاد النيل الأخضر</span>
          <span style="font-family: monospace;">NILE GREEN HARVEST · AGRO-EXPORT SPECS</span>
        </div>
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; padding: 9px 10px; font-size: 10px; color: #334155;">
          <div><div style="color: #64748b; font-size: 9px;">رمز التعريفة (HS Code)</div><strong style="font-family: monospace;">${escapeHtml(
            ed?.hsCode || '—'
          )}</strong></div>
          <div><div style="color: #64748b; font-size: 9px;">دولة الوجهة</div><strong>${escapeHtml(
            ed?.destinationCountry || '—'
          )}</strong></div>
          <div><div style="color: #64748b; font-size: 9px;">درجة حرارة التبريد</div><strong style="font-family: monospace;">${escapeHtml(
            ed?.containerTemp || '—'
          )}</strong></div>
          <div><div style="color: #64748b; font-size: 9px;">الوزن الصافي / القائم</div><strong style="font-family: monospace;">${escapeHtml(
            ed?.netWeightKg || '—'
          )} / ${escapeHtml(ed?.grossWeightKg || '—')}</strong></div>
          <div style="grid-column: span 2;"><div style="color: #64748b; font-size: 9px;">محطة الفرز / المزرعة</div><strong>${escapeHtml(
            ed?.originFarmOrPackhouse || '—'
          )}</strong></div>
          <div style="grid-column: span 2;"><div style="color: #64748b; font-size: 9px;">مواصفات التعبئة</div><strong>${escapeHtml(
            ed?.packagingSpec || '—'
          )}</strong></div>
          <div style="grid-column: span 4; border-top: 1px dashed #cbd5e1; padding-top: 5px;"><span style="color: #64748b;">الشهادات المرفقة:</span> <strong>${escapeHtml(
            ed?.certificates || '—'
          )}</strong></div>
        </div>
      </div>
    `
    : '';

  const wrapper = document.createElement('div');
  wrapper.setAttribute('dir', 'rtl');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-99999px';
  wrapper.style.top = '0';
  wrapper.style.width = '794px';
  wrapper.style.minHeight = '1123px';
  wrapper.style.background = '#ffffff';
  wrapper.style.fontFamily =
    '"IBM Plex Sans Arabic", "Cairo", Tahoma, Arial, sans-serif';
  wrapper.style.color = '#0f172a';
  wrapper.style.padding = '28px 34px';
  wrapper.style.boxSizing = 'border-box';

  wrapper.innerHTML = `
    <div style="border: 2px solid ${accent.hex};">
      <div style="background: linear-gradient(to left, ${accent.darkHex}, ${
    accent.hex
  }, ${
    accent.secondaryHex
  }); color: #fff; padding: 8px 14px; display: flex; justify-content: space-between; align-items: center;">
        <div style="font-weight: 700; font-size: 13px;">${escapeHtml(
          docMeta.labelAr
        )} — نموذج الشحن واللوجيستيات</div>
        <div style="font-family: monospace; font-size: 10.5px;">${escapeHtml(
          docMeta.labelEn
        )} · ${statusLabels[invoice.status] || invoice.status}</div>
      </div>

      <div style="display: grid; grid-template-columns: 2fr 1fr; border-top: 1px solid ${
        accent.hex
      };">
        <div style="padding: 12px 14px; border-left: 1px solid ${
          accent.hex
        }44;">
          <div style="font-size: 9.5px; font-weight: 700; color: ${
            accent.secondaryHex
          };">${
    isAgro
      ? 'المُصدّر الرسمي — حصاد النيل الأخضر (NILE GREEN HARVEST)'
      : 'المُصدّر / المورّد الرسمي (SHIPPER / SUPPLIER)'
  }</div>
          <div style="font-size: 13.5px; font-weight: 700; color: ${
            accent.darkHex
          }; margin-top: 2px;">${escapeHtml(invoice.sender.businessName)}</div>
          ${
            invoice.showEnglishName && invoice.sender.englishName
              ? `<div style="font-size: 10.5px; font-weight: 600; color: #475569; margin-top: 2px;">${escapeHtml(
                  invoice.sender.englishName
                )}</div>`
              : ''
          }
          <div style="font-size: 10px; color: #475569; line-height: 1.65; margin-top: 4px;">
            <div>سجل تجاري: <strong>${escapeHtml(
              invoice.sender.commercialRegister
            )}</strong> | بطاقة ضريبية: <strong>${escapeHtml(
    invoice.sender.taxId
  )}</strong></div>
            <div>${escapeHtml(invoice.sender.address)}</div>
            <div>واتساب: ${escapeHtml(
              invoice.sender.phone
            )} · ${escapeHtml(
    isAgro && invoice.sender.agroEmail
      ? `${invoice.sender.agroEmail} · ${invoice.sender.email}`
      : invoice.sender.email
  )}</div>
          </div>
        </div>

        <div style="background: ${accent.softBg}; padding: 12px;">
          <div style="font-size: 9.5px; font-weight: 700; color: #64748b;">الكود التسلسلي للمستند</div>
          <div style="font-family: monospace; font-size: 14px; font-weight: 700; color: ${
            accent.hex
          }; margin-top: 2px; direction: ltr; text-align: right;">${escapeHtml(
    invoice.invoiceNumber
  )}</div>
          ${
            invoice.linkedRefNumber
              ? `<div style="font-size: 9.5px; color: #64748b; margin-top: 4px;">مستند مرجعي: <strong style="color: #0f172a; font-family: monospace;">${escapeHtml(
                  invoice.linkedRefNumber
                )}</strong></div>`
              : ''
          }
          ${
            invoice.blReference
              ? `<div style="font-size: 9.5px; color: #64748b; margin-top: 4px;">مرجع الشحنة/البوليصة: <strong style="color: #0f172a; font-family: monospace;">${escapeHtml(
                  invoice.blReference
                )}</strong></div>`
              : ''
          }
          <div style="font-size: 10.5px; color: #334155; margin-top: 8px; line-height: 1.7;">
            <div>تاريخ الإصدار: <strong>${escapeHtml(
              formatDateShort(invoice.issueDate)
            )}</strong></div>
            <div>تاريخ الاستحقاق: <strong>${escapeHtml(
              formatDateShort(invoice.dueDate)
            )}</strong></div>
          </div>
        </div>
      </div>

      <div style="border-top: 1px solid ${
        accent.hex
      }35; padding: 5px 10px; font-size: 10px; font-weight: 600; color: ${
    accent.hex
  }; text-align: center;">
        ${escapeHtml(invoice.sender.slogan)}
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; border-top: 1px solid ${
        accent.hex
      };">
        <div style="padding: 10px 14px; border-left: 1px solid ${
          accent.hex
        }35;">
          <div style="font-size: 9.5px; font-weight: 700; color: ${
            accent.secondaryHex
          };">المستلم / العميل (CONSIGNEE / CLIENT)</div>
          <div style="font-size: 13px; font-weight: 700; color: #0f172a; margin-top: 2px;">${escapeHtml(
            invoice.client.name || '—'
          )}</div>
          <div style="font-size: 10.5px; color: #475569; line-height: 1.6; margin-top: 2px;">
            ${
              invoice.client.contactPerson
                ? `<div>عناية: ${escapeHtml(invoice.client.contactPerson)}</div>`
                : ''
            }
            ${
              invoice.client.taxId
                ? `<div>سجل/رقم ضريبي: ${escapeHtml(
                    invoice.client.taxId
                  )}</div>`
                : ''
            }
            ${
              invoice.client.address
                ? `<div style="white-space: pre-line;">${escapeHtml(
                    invoice.client.address
                  )}</div>`
                : ''
            }
          </div>
        </div>

        <div style="padding: 10px 14px; font-size: 10.5px; color: #334155; line-height: 1.7;">
          <div><span style="color: #64748b;">ميناء / جهة التحميل:</span> <strong>${escapeHtml(
            invoice.portOfLoading || '—'
          )}</strong></div>
          <div><span style="color: #64748b;">موقع التسليم:</span> <strong>${escapeHtml(
            invoice.deliveryLocation || '—'
          )}</strong></div>
          <div><span style="color: #64748b;">شروط التسليم:</span> <strong>${escapeHtml(
            invoice.incoterms || '—'
          )}</strong></div>
          <div><span style="color: #64748b;">النشاط / السداد:</span> <strong>${escapeHtml(
            activity.shortLabel
          )} · ${escapeHtml(PAYMENT_METHODS[invoice.paymentMethod])}</strong></div>
        </div>
      </div>
    </div>

    ${agroBlockHtml}

    <table style="width: 100%; border-collapse: collapse; text-align: right; margin-top: 14px; border: 1px solid ${
      accent.hex
    }40;">
      <thead>
        <tr style="background: ${
          accent.hex
        }; color: #ffffff; font-size: 10.5px; font-weight: 700;">
          <th style="padding: 8px; width: 12%; border-left: 1px solid #ffffff30;">الكود</th>
          <th style="padding: 8px; width: 38%; border-left: 1px solid #ffffff30;">الصنف والمواصفات</th>
          <th style="padding: 8px 6px; text-align: center; width: 10%; border-left: 1px solid #ffffff30;">الوحدة</th>
          <th style="padding: 8px 6px; text-align: left; width: 10%; border-left: 1px solid #ffffff30;">الكمية</th>
          <th style="padding: 8px 6px; text-align: left; width: 14%; border-left: 1px solid #ffffff30;">السعر</th>
          <th style="padding: 8px; text-align: left; width: 16%;">الإجمالي</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; margin-top: 16px;">
      <div style="flex: 1; font-size: 10.5px; color: #475569; line-height: 1.65;">
        <div><strong>الحسابات البنكية وشروط السداد:</strong></div>
        <div style="white-space: pre-line;">${escapeHtml(
          invoice.paymentTerms
        )}</div>
        ${
          invoice.notes
            ? `<div style="margin-top: 8px;"><strong>ملاحظات:</strong> ${escapeHtml(
                invoice.notes
              )}</div>`
            : ''
        }
      </div>

      <div style="width: 260px; border: 1px solid ${
        accent.hex
      }40; padding: 10px 12px; background: ${accent.softBg}; font-size: 11px;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
          <span>المجموع الفرعي</span>
          <span style="font-family: monospace; direction: ltr;">${escapeHtml(
            formatCurrency(totals.subtotal, invoice.currency)
          )}</span>
        </div>
        ${
          totals.discountAmount > 0
            ? `<div style="display: flex; justify-content: space-between; margin-bottom: 5px; color: #047857;">
                <span>الخصم</span>
                <span style="font-family: monospace; direction: ltr;">-${escapeHtml(
                  formatCurrency(totals.discountAmount, invoice.currency)
                )}</span>
              </div>`
            : ''
        }
        ${
          invoice.taxRate > 0 || totals.taxAmount > 0
            ? `<div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                <span>${escapeHtml(invoice.taxLabel)} (${
                invoice.taxRate
              }%)</span>
                <span style="font-family: monospace; direction: ltr;">${escapeHtml(
                  formatCurrency(totals.taxAmount, invoice.currency)
                )}</span>
              </div>`
            : ''
        }
        <div style="display: flex; justify-content: space-between; padding-top: 7px; margin-top: 6px; border-top: 1px solid ${
          accent.hex
        }; font-weight: 700; font-size: 13px; color: ${accent.hex};">
          <span>الإجمالي النهائي</span>
          <span style="font-family: monospace; direction: ltr;">${escapeHtml(
            formatCurrency(totals.total, invoice.currency)
          )}</span>
        </div>
      </div>
    </div>

    ${
      invoice.showElectronicSignature
        ? `<div style="margin-top: 20px; border: 1px solid ${
            accent.hex
          }40;">
            <div style="background: ${
              accent.hex
            }; color: #fff; padding: 5px 10px; font-size: 10px; font-weight: 700;">التوقيع الإلكتروني المعتمد والختم الرسمي للشركة</div>
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; gap: 16px;">
              <div>
                <div style="font-size: 11px; font-weight: 700; color: #0f172a;">${escapeHtml(
                  invoice.sender.legalRepresentative
                )}</div>
                <div style="font-size: 9.5px; color: #64748b;">${escapeHtml(
                  invoice.sender.legalEntity
                )}</div>
              </div>
              ${
                qrUrl
                  ? `<img src="${qrUrl}" style="width: 72px; height: 72px; border: 1px solid #cbd5e1;" />`
                  : ''
              }
            </div>
          </div>`
        : ''
    }
  `;

  return wrapper;
}

export async function exportElementToPdf(
  element: HTMLElement,
  filenameBase: string
): Promise<void> {
  let dataUrl: string;
  try {
    dataUrl = await toPng(element, {
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      cacheBust: true,
    });
  } catch {
    dataUrl = await toPng(element, {
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      skipFonts: true,
    });
  }

  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to render document image'));
    img.src = dataUrl;
  });

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const imgWidth = pageW;
  const imgHeight = (img.height * imgWidth) / img.width;

  let heightLeft = imgHeight;
  let position = 0;

  doc.addImage(dataUrl, 'PNG', 0, position, imgWidth, imgHeight);
  heightLeft -= pageH;

  while (heightLeft > 2) {
    position -= pageH;
    doc.addPage();
    doc.addImage(dataUrl, 'PNG', 0, position, imgWidth, imgHeight);
    heightLeft -= pageH;
  }

  const safeFilename = (filenameBase || 'document')
    .replace(/[^a-zA-Z0-9\u0600-\u06FF_-]/g, '_')
    .trim();
  doc.save(`${safeFilename}.pdf`);
}

export async function exportInvoiceToPdf(
  invoice: Invoice,
  previewElement?: HTMLElement | null
): Promise<void> {
  let target = previewElement ?? null;
  let tempNode: HTMLElement | null = null;

  if (!target) {
    tempNode = await buildOffscreenInvoiceElement(invoice);
    document.body.appendChild(tempNode);
    target = tempNode;
  }

  try {
    await exportElementToPdf(target, invoice.invoiceNumber || 'document');
  } finally {
    if (tempNode && tempNode.parentNode) {
      tempNode.parentNode.removeChild(tempNode);
    }
  }
}
