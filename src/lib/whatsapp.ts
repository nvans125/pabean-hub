import type { CustomsCalcResult } from './customsMath';
import { LANE_LABEL, SHIPMENT_STATUS_LABEL } from '../types/exim';
import type { CurrencyCode, Incoterm, QuotationDraft, Shipment } from '../types/exim';
import { formatDateId, formatFx, formatIdr, getFreeTimeStatus } from './format';

export function buildShipmentWaUpdate(shipment: Shipment): string {
  const ft = getFreeTimeStatus(shipment);
  const lines = [
    `*UPDATE STATUS ${shipment.docType} — ${shipment.importerName}*`,
    shipment.projectName ? `Project: *${shipment.projectName}*${shipment.projectCode ? ` (${shipment.projectCode})` : ''}` : '',
    `No. Aju: ${shipment.noAju || '-'}`,
    `B/L / AWB: ${shipment.blAwb || '-'}`,
    `Kontainer: ${shipment.containerNo || '-'} (${shipment.containerSize})`,
    `Rute: ${shipment.pol} → ${shipment.pod}`,
    `Komoditas: ${shipment.commodity}`,
    `Status: *${SHIPMENT_STATUS_LABEL[shipment.status]}*`,
    `Jalur: ${LANE_LABEL[shipment.lane]}`,
  ].filter(Boolean);
  if (shipment.nopen) lines.push(`Nopen: ${shipment.nopen} (${formatDateId(shipment.nopenDate)})`);
  if (shipment.billingCode) {
    lines.push(
      `Kode Billing: ${shipment.billingCode} (${shipment.billingPaid ? 'Lunas' : 'Menunggu Pembayaran'})`
    );
  }
  if (shipment.estimatedDutyIdr > 0) {
    lines.push(`Est. Pungutan: ${formatIdr(shipment.estimatedDutyIdr)}`);
  }
  if (ft.urgency !== 'NONE' && ft.deadlineDate) {
    lines.push(`Batas Free Time: ${formatDateId(ft.deadlineDate)} (${ft.label})`);
  }
  if (shipment.sppbNpeDate) {
    lines.push(`${shipment.direction === 'import' ? 'SPPB' : 'NPE'}: ${formatDateId(shipment.sppbNpeDate)}`);
  }
  if (shipment.notes) lines.push(`Catatan: ${shipment.notes}`);
  return lines.join('\n');
}

export function buildMissingDocsWaMessage(shipment: Shipment): string {
  const missing = shipment.checklist.filter((c) => !c.checked);
  const lines = [
    `Halo Tim *${shipment.importerName}*,`,
    '',
    `Mohon bantuan kelengkapan dokumen untuk pengajuan *${shipment.docType}* berikut:`,
    shipment.projectName ? `• Project: *${shipment.projectName}*` : '',
    `• B/L / AWB: ${shipment.blAwb || '-'}`,
    `• Kontainer: ${shipment.containerNo || '-'} (${shipment.containerSize})`,
    `• ETA: ${formatDateId(shipment.eta)}`,
    '',
  ].filter((l) => l !== '');
  // Preserve blank separator after greeting
  const formatted = [lines[0], '', ...lines.slice(1)];
  if (missing.length === 0) {
    formatted.push('', 'Seluruh dokumen di checklist sudah lengkap. Terima kasih!');
  } else {
    formatted.push('', 'Dokumen yang masih ditunggu:');
    missing.forEach((doc, idx) => {
      formatted.push(`${idx + 1}. ${doc.label}${doc.required ? ' *(Wajib)*' : ' (Opsional/Sesuai Kondisi)'}`);
    });
    formatted.push('', 'Mohon dikirimkan segera agar proses draft & submit CEISA tidak tertunda. Terima kasih.');
  }
  return formatted.join('\n');
}

export function buildDutyEstimateWaText(params: {
  title: string;
  incoterm: Incoterm;
  currency: CurrencyCode;
  ndpbm: number;
  useFta: boolean;
  result: CustomsCalcResult;
}): string {
  const { title, incoterm, currency, ndpbm, useFta, result } = params;
  const active = result.activeTotals;
  const lines = [
    `*ESTIMASI BEA MASUK, PDRI & LANDED COST*`,
    title ? `Ref: ${title}` : '',
    `Incoterm: ${incoterm} | Kurs NDPBM: ${formatIdr(ndpbm)} / ${currency}`,
    `Skema Tarif: ${useFta ? 'Preferensi FTA / SKA' : 'Umum (MFN)'}`,
    `--------------------------------`,
    `CIF Asing: ${formatFx(result.cifForeign, currency)}`,
    `CIF (IDR): ${formatIdr(result.cifIdr)}`,
    `Bea Masuk (BM): ${formatIdr(active.bmIdr)}`,
    active.bmtIdr > 0 ? `BMT: ${formatIdr(active.bmtIdr)}` : '',
    active.cukaiIdr > 0 ? `Cukai: ${formatIdr(active.cukaiIdr)}` : '',
    `Nilai Impor (DPP): ${formatIdr(active.nilaiImporIdr)}`,
    `PPN Impor: ${formatIdr(active.ppnIdr)}`,
    active.ppnbmIdr > 0 ? `PPnBM: ${formatIdr(active.ppnbmIdr)}` : '',
    `PPh Pasal 22: ${formatIdr(active.pph22Idr)}`,
    `*Total Billing DJBC: ${formatIdr(active.totalBillingIdr)}*`,
    result.localChargesTotalIdr > 0
      ? `Biaya Lokal / Port: ${formatIdr(result.localChargesTotalIdr)}`
      : '',
    `*Est. Total Landed Cost: ${formatIdr(result.totalLandedCostIdr)}*`,
    result.savingsIdr > 0 && useFta
      ? `Hemat dg SKA/FTA vs MFN: ${formatIdr(result.savingsIdr)}`
      : '',
    '',
    '_Catatan: Estimasi belum final, wajib validasi HS Code & NDPBM mingguan terbaru di INSW/CEISA._',
  ];
  return lines.filter(Boolean).join('\n');
}

export function buildQuotationWaText(draft: QuotationDraft, companyName: string): string {
  const subtotal = draft.items.reduce((s, i) => s + i.qty * i.unitPriceIdr, 0);
  const taxableSubtotal = draft.items
    .filter((i) => i.taxable)
    .reduce((s, i) => s + i.qty * i.unitPriceIdr, 0);
  const ppn = draft.applyPpnJasa ? Math.round(taxableSubtotal * 0.11) : 0;
  const grandTotal = subtotal + ppn;

  const lines = [
    `*PENAWARAN BIAYA JASA PPJK — ${companyName}*`,
    `No: ${draft.quoteNo} | Tgl: ${formatDateId(draft.date)}`,
    `Kepada: ${draft.clientName} (${draft.clientPic || '-'})`,
    `Rute/Kontainer: ${draft.route} • ${draft.containerInfo}`,
    `--------------------------------`,
    ...draft.items.map(
      (i) => `• ${i.description} (${i.qty} ${i.unit}): ${formatIdr(i.qty * i.unitPriceIdr)}`
    ),
    `--------------------------------`,
    `Subtotal: ${formatIdr(subtotal)}`,
    draft.applyPpnJasa ? `PPN Jasa (11%): ${formatIdr(ppn)}` : '',
    `*Total Estimasi: ${formatIdr(grandTotal)}*`,
    `Berlaku: ${draft.validDays} hari sejak tanggal penawaran.`,
  ];
  return lines.filter(Boolean).join('\n');
}
