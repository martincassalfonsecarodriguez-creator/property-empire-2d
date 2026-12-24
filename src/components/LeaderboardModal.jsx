import { useEffect, useState } from 'react';
import { X, Trophy, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatMoney } from '../lib/economy';

export default function LeaderboardModal({ currentUserId, onClose }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadRanking = async () => {
    setLoading(true);
    const { data, error } = await supabase.rpc('get_leaderboard', { p_limit: 10 });
    if (!error && Array.isArray(data)) {
      setRows(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadRanking();
  }, []);

  const medal = (rank) => {
    if (Number(rank) === 1) return '🥇';
    if (Number(rank) === 2) return '🥈';
    if (Number(rank) === 3) return '🥉';
    return `#${rank}`;
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="modal-title">
              <Trophy size={20} color="#fbbf24" />
              <span>Ranking Global Top 10</span>
            </div>
            <div className="modal-subtitle">
              Patrimonio neto = saldo disponible + propiedades − deuda activa
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="modal-close" onClick={loadRanking} title="Actualizar">
              <RefreshCw size={15} />
            </button>
            <button type="button" className="modal-close" onClick={onClose} aria-label="Cerrar">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          {loading ? (
            <div className="empty-state">Cargando clasificación global...</div>
          ) : rows.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">🏆</div>
              Aún no hay jugadores registrados.
            </div>
          ) : (
            <div className="lb-list">
              {rows.map((r) => {
                const isMe = r.user_id === currentUserId;
                const isTop1 = Number(r.rank) === 1;
                return (
                  <div
                    key={r.user_id}
                    className={`lb-row ${isMe ? 'is-me' : ''} ${isTop1 ? 'top-1' : ''}`}
                  >
                    <div className="lb-rank">{medal(r.rank)}</div>
                    <div className="lb-player">
                      <div className="hud-avatar" style={{ background: r.avatar_color || '#38bdf8' }}>
                        {(r.username || '?')[0].toUpperCase()}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div className="lb-name">
                          {r.username} {isMe && <span style={{ color: '#34d399', fontSize: 11 }}>(tú)</span>}
                        </div>
                        <div className="lb-sub">
                          🏠 {r.house_count} {Number(r.house_count) === 1 ? 'casa' : 'casas'} · +{formatMoney(r.rent_per_sec, true)}/seg
                        </div>
                      </div>
                    </div>
                    <div className="lb-worth">
                      <div className="lb-worth-val mono">{formatMoney(r.net_worth, true)}</div>
                      <div className="lb-sub mono">💵 {formatMoney(r.balance, true)} · deuda {formatMoney(r.active_debt || 0, true)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

