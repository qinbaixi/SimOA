import React from 'react';
import { AlertCircle, Check } from 'lucide-react';
import { useApp } from '../app/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((toast) => {
        const badgeCls =
          toast.tone === 'error'
            ? 'badge-error'
            : toast.tone === 'warning'
            ? 'badge-warning'
            : 'badge-success';
        return (
          <div key={toast.id} className="toast-item">
            <span
              className={`avatar-circle ${badgeCls}`}
              style={{ width: '24px', height: '24px' }}
            >
              {toast.tone === 'error' ? <AlertCircle size={13} /> : <Check size={13} />}
            </span>
            <span>{toast.message}</span>
          </div>
        );
      })}
    </div>
  );
};
