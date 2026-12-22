import { formatMoney, formatDuration } from '../lib/economy';

export default function OfflineEarningsModal({ earnings, onClose }) {
  if (!earnings) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 380, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-body" style={{ alignItems: 'center', paddingTop: 28 }}>
          <div style={{ fontSize: 52 }}>💰</div>
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>¡Bienvenido de vuelta!</h2>
          <p style={{ fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
            Mientras no estabas ({formatDuration(earnings.elapsed_seconds)}), tus inquilinos pagaron alquiler por{' '}
            <strong>{earnings.houses_paid}</strong> {earnings.houses_paid === 1 ? 'propiedad' : 'propiedades'}.
          </p>
          <div
            className="mono"
            style={{
              fontSize: 32,
              fontWeight: 800,
              color: '#34d399',
              background: 'rgba(16, 185, 129, 0.14)',
              border: '1px solid rgba(52, 211, 153, 0.4)',
              padding: '12px 24px',
              borderRadius: 16,
              margin: '6px 0',
            }}
          >
            +{formatMoney(earnings.collected)}
          </div>
          <button type="button" className="btn btn-emerald" onClick={onClose}>
            ¡Genial, seguir jugando!
          </button>
        </div>
      </div>
    </div>
  );
}
