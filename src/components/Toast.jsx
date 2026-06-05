import { useEffect } from 'react';
import Icon from './Icon';

export default function Toast({ open, type = 'success', message, onClose }) {
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [open, onClose]);

  if (!open) return null;

  const icon = type === 'success' ? 'check' : 'alert';
  return (
    <div className={`toast toast-${type}`} role="status">
      <Icon name={icon} size={18} />
      <span>{message}</span>
      <button onClick={onClose} aria-label="Fermer" className="toast-close">
        <Icon name="x" size={16} />
      </button>
    </div>
  );
}
