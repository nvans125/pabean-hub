import type { CustomsLane, DocType, ShipmentStatus } from '../types/exim';
import { SHIPMENT_STATUS_LABEL } from '../types/exim';
import { getLaneLabelForDoc } from '../lib/companyRules';
import type { FreeTimeStatus } from '../lib/format';

export function LaneBadge({ lane, docType }: { lane: CustomsLane; docType?: DocType }) {
  const isBc23AutoSppb = docType === 'BC 2.3' && (lane === 'HIJAU' || lane === 'BELUM');
  const tone =
    isBc23AutoSppb || lane === 'HIJAU'
      ? 'badge-green'
      : lane === 'KUNING'
        ? 'badge-amber'
        : lane === 'MERAH'
          ? 'badge-red'
          : lane === 'MITA_AEO'
            ? 'badge-blue'
            : 'badge-slate';
  return (
    <span className={`badge ${tone}`}>
      <span className="badge-dot" aria-hidden="true" />
      {getLaneLabelForDoc(lane, docType)}
    </span>
  );
}

export function StatusBadge({ status, docType }: { status: ShipmentStatus; docType?: DocType }) {
  if (docType === 'BC 2.5' && (status === 'RELEASED' || status === 'DONE')) {
    return <span className="badge badge-green">SPPB (Selesai)</span>;
  }
  const tone =
    status === 'DONE'
      ? 'badge-green'
      : status === 'RELEASED'
        ? 'badge-teal'
        : status === 'INSPECTION'
          ? 'badge-red'
          : status === 'BILLING'
            ? 'badge-amber'
            : status === 'SUBMITTED'
              ? 'badge-blue'
              : 'badge-slate';
  return <span className={`badge ${tone}`}>{SHIPMENT_STATUS_LABEL[status]}</span>;
}

export function FreeTimeBadge({ freeTime }: { freeTime: FreeTimeStatus }) {
  if (freeTime.urgency === 'NONE') {
    return <span className="text-muted text-xs">{freeTime.label}</span>;
  }
  const tone =
    freeTime.urgency === 'OVERDUE' || freeTime.urgency === 'CRITICAL'
      ? 'badge-red'
      : freeTime.urgency === 'WARNING'
        ? 'badge-amber'
        : 'badge-green';
  return <span className={`badge ${tone} mono`}>{freeTime.label}</span>;
}
