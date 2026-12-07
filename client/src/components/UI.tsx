import { useEffect } from 'react';
import { Icon } from './Icon';
import { STATUS } from '../lib/format';

export function Sheet({ title, onClose, children, footer }: any) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="sheet-layer" role="presentation">
      <button
        type="button"
        className="scrim"
        onClick={onClose}
        aria-label="Cerrar"
      />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="grab" />
        <div className="sheet-h">
          <h2>{title}</h2>
          <button type="button" className="ibtn" onClick={onClose} aria-label="Cerrar">
            <Icon name="x" />
          </button>
        </div>
        <div className="sheet-b">{children}</div>
        {footer ? <div className="footer">{footer}</div> : null}
      </div>
    </div>
  );
}

export function StatusTag({ status }: any) {
  const info = STATUS[status] || { label: status, className: 'tag-can' };
  return <span className={`tag ${info.className}`}>{info.label}</span>;
}

export function Empty({ icon = 'receipt', title, text, children, onRetry, retrying = false }: any) {
  return (
    <div className="empty">
      <div className="ill">
        <Icon name={icon} />
      </div>
      <h2 className="h-sec">{title}</h2>
      <p className="muted">{text}</p>
      {onRetry ? <RetryButton onRetry={onRetry} retrying={retrying} /> : null}
      {children}
    </div>
  );
}

/** Botón secundario para volver a cargar una pantalla que falló. */
export function RetryButton({ onRetry, retrying = false, className = '' }: any) {
  return (
    <button
      type="button"
      className={`btn btn-s ${className}`}
      onClick={onRetry}
      disabled={retrying}
      aria-busy={retrying || undefined}
    >
      <Icon name="refresh" />
      {retrying ? 'Reintentando…' : 'Reintentar'}
    </button>
  );
}

export function Alert({ kind = 'i', title, children }: any) {
  const icon = kind === 's' || kind === 'n' ? 'check' : kind === 'i' ? 'info' : 'alert';
  return (
    <div className={`alert alert-${kind}`} role={kind === 'e' ? 'alert' : 'status'}>
      <Icon name={icon} />
      <div>
        <b>{title}</b>
        {children ? <span className="alert-txt">{children}</span> : null}
      </div>
    </div>
  );
}

export function Stepper({ value, onChange, min = 1, max = 20, label = 'Cantidad', small = false }: any) {
  return (
    <div className={`stepper ${small ? 'sm' : ''}`} role="group" aria-label={label}>
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label="Quitar uno"
      >
        <Icon name="minus" />
      </button>
      <span className="v" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label="Agregar uno"
      >
        <Icon name="plus" />
      </button>
    </div>
  );
}

export function ErrorBanner({ error }: any) {
  if (!error) return null;
  return (
    <div className="alert alert-e" role="alert">
      <Icon name="alert" />
      <div>
        <b>{error}</b>
      </div>
    </div>
  );
}

export function Field({ label, hint, error, optional, children, htmlFor }: any) {
  return (
    <div className={`field ${error ? 'err' : ''}`}>
      {label ? (
        <label htmlFor={htmlFor}>
          {label} {optional ? <span className="opt">(opcional)</span> : null}
        </label>
      ) : null}
      {children}
      {error ? (
        <p className="ferr">
          <Icon name="alert" />
          {error}
        </p>
      ) : hint ? (
        <p className="hint">{hint}</p>
      ) : null}
    </div>
  );
}
