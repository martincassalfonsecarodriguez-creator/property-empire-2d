import { useState } from 'react';
import { X, Check, Ban, MapPin, MailOpen } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatMoney } from '../lib/economy';

export default function OffersModal({
  incomingOffers,
  outgoingOffers,
  onClose,
  onRefresh,
  onJumpToHouse,
  notify,
}) {
  const [tab, setTab] = useState('incoming');
  const [busyId, setBusyId] = useState(null);

  const handleRespond = async (offer, accept) => {
    setBusyId(offer.id);
    try {
      const { data, error } = await supabase.rpc('respond_to_offer', {
        p_offer_id: offer.id,
        p_accept: accept,
      });
      if (error) throw error;
      if (accept) {
        notify(`¡Vendiste tu casa por ${formatMoney(offer.amount)}!`, 'gold');
      } else {
        notify('Oferta rechazada.', 'info');
      }
      onRefresh?.({ refreshAll: true, balance: data?.seller_new_balance });
    } catch (err) {
      notify(err?.message || 'Error al procesar oferta.', 'error');
      onRefresh?.({ refreshAll: true });
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (offer) => {
    setBusyId(offer.id);
    try {
      const { error } = await supabase.rpc('cancel_offer', { p_offer_id: offer.id });
      if (error) throw error;
      notify('Oferta cancelada.', 'info');
      onRefresh?.({ refreshOffers: true });
    } catch (err) {
      notify(err?.message || 'No se pudo cancelar la oferta.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const pendingIn = incomingOffers.filter((o) => o.status === 'pending');

  const statusChip = (status) => {
    if (status === 'pending') return <span className="chip gold">Pendiente</span>;
    if (status === 'accepted') return <span className="chip emerald">Aceptada</span>;
    if (status === 'rejected') return <span className="chip rose">Rechazada</span>;
    return <span className="chip">Cancelada</span>;
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="modal-title">
              <MailOpen size={20} color="#38bdf8" />
              <span>Mercado y Ofertas</span>
            </div>
            <div className="modal-subtitle">
              Compra y venta directa entre jugadores en tiempo real
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="tabs">
            <button
              type="button"
              className={`tab-btn ${tab === 'incoming' ? 'active' : ''}`}
              onClick={() => setTab('incoming')}
            >
              Recibidas ({pendingIn.length})
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'outgoing' ? 'active' : ''}`}
              onClick={() => setTab('outgoing')}
            >
              Enviadas ({outgoingOffers.length})
            </button>
          </div>

          {tab === 'incoming' && (
            incomingOffers.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">📭</div>
                Aún no has recibido ofertas por tus propiedades.
              </div>
            ) : (
              incomingOffers.map((o) => (
                <div key={o.id} className="offer-card">
                  <div className="offer-head">
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 14 }}>
                        {o.buyer?.username || 'Jugador'} quiere tu casa ({o.house?.x}, {o.house?.y})
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                        Nivel {o.house?.level ?? 1} · Valor {formatMoney(o.house?.current_value ?? 0)}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="offer-amount mono">{formatMoney(o.amount)}</div>
                      <div style={{ marginTop: 3 }}>{statusChip(o.status)}</div>
                    </div>
                  </div>
                  {o.message && (
                    <div style={{ fontSize: 12.5, color: '#cbd5e1', fontStyle: 'italic' }}>
                      "{o.message}"
                    </div>
                  )}
                  <div className="btn-row">
                    {o.house && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => { onJumpToHouse?.(o.house.x, o.house.y); onClose(); }}
                      >
                        <MapPin size={14} /> Ver
                      </button>
                    )}
                    {o.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          className="btn btn-emerald btn-sm"
                          style={{ flex: 1 }}
                          disabled={busyId === o.id}
                          onClick={() => handleRespond(o, true)}
                        >
                          <Check size={15} /> Aceptar
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          style={{ flex: 1 }}
                          disabled={busyId === o.id}
                          onClick={() => handleRespond(o, false)}
                        >
                          <Ban size={15} /> Rechazar
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )
          )}

          {tab === 'outgoing' && (
            outgoingOffers.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">🤝</div>
                Toca la casa de otro jugador en el mapa para enviarle una oferta de compra.
              </div>
            ) : (
              outgoingOffers.map((o) => (
                <div key={o.id} className="offer-card">
                  <div className="offer-head">
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 14 }}>
                        Casa ({o.house?.x}, {o.house?.y}) de {o.seller?.username || 'Jugador'}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                        Nivel {o.house?.level ?? 1} · Valor {formatMoney(o.house?.current_value ?? 0)}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="offer-amount mono">{formatMoney(o.amount)}</div>
                      <div style={{ marginTop: 3 }}>{statusChip(o.status)}</div>
                    </div>
                  </div>
                  <div className="btn-row">
                    {o.house && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => { onJumpToHouse?.(o.house.x, o.house.y); onClose(); }}
                      >
                        <MapPin size={14} /> Ir
                      </button>
                    )}
                    {o.status === 'pending' && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={busyId === o.id}
                        onClick={() => handleCancel(o)}
                      >
                        Cancelar oferta
                      </button>
                    )}
                  </div>
                </div>
              ))
            )
          )}
        </div>
      </div>
    </div>
  );
}
