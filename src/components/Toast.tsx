import { CheckCircle2 } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
}

export function ToastRegion({ toasts }: { toasts: ToastMessage[] }) {
  if (toasts.length === 0) return null;
  return (
    <div className="toast-region" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          <CheckCircle2 size={15} color="#2dd4bf" aria-hidden="true" />
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
}
