import { useEffect, useState } from 'react';
import { X, ArrowUpCircle, Users, Handshake, RefreshCw, UserMinus, ShoppingBag } from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  LEVEL_INFO,
  calcBasePrice,
  calcRing,
  calcUpgradeCost,
  calcHouseValue,
  getZoneInfo,
  formatMoney,
  houseIdFromCoords,
} from '../lib/economy';

export default function HouseModal({
  coords,
  houseData,
  profile,
  onClose,
  onActionSuccess,
  notify,
  spawnFloat,
}) {
  const houseId = houseIdFromCoords(coords.x, coords.y);
  const ring = calcRing(coords.x, coords.y);
  const zone = getZoneInfo(ring);
  const basePrice = houseData ? Number(houseData.base_price) : calcBasePrice(coords.x, coords.y);
  const level = houseData?.level ?? 1;
  const levelMeta = LEVEL_INFO[level] || LEVEL_INFO[1];
  const currentValue = houseData ? Number(houseData.current_value) : basePrice;
  const nextUpgradeCost = calcUpgradeCost(basePrice, level);
  const isOwned = Boolean(houseData?.owner_id);
  const isMine = Boolean(isOwned && profile?.id && houseData.owner_id === profile.id);
  const balance = Number(profile?.balance ?? 0);

  const [busy, setBusy] = useState(false);
  const [activeTenant, setActiveTenant] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [loadingTenants, setLoadingTenants] = useState(false);
  const [offerAmount, setOfferAmount] = useState(() => String(Math.round(currentValue * 1.1)));
  const [offerMessage, setOfferMessage] = useState('');

  // Keep default offer synced when switching house
  useEffect(() => {
    setOfferAmount(String(Math.round(currentValue * 1.1)));
    setOfferMessage('');
    setCandidates([]);
    setActiveTenant(null);
  }, [houseId, currentValue]);

  // Fetch tenants whenever inspecting an owned house
  useEffect(() => {
    if (!isOwned) return;
    let alive = true;
    const loadTenants = async () => {
      setLoadingTenants(true);
      const { data, error } = await supabase
        .from('tenants')
        .select('*')
        .eq('house_id', houseId)
        .in('status', isMine ? ['active', 'candidate'] : ['active'])
        .order('monthly_offer', { ascending: false });

      if (!alive) return;
      if (!error && data) {
        setActiveTenant(data.find((t) => t.status === 'active') || null);
        setCandidates(data.filter((t) => t.status === 'candidate'));
      }
      setLoadingTenants(false);
    };
    loadTenants();
    return () => { alive = false; };
  }, [houseId, isOwned, isMine, level]);

  const handleBuy = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('buy_house', { p_house_id: houseId });
      if (error) throw error;
      notify(`¡Compraste la casa (${coords.x}, ${coords.y})!`, 'success');
      spawnFloat?.(coords.x, coords.y, `-${formatMoney(basePrice)}`, '#fbbf24');
      onActionSuccess?.({ balance: data.new_balance, house: data.house });
    } catch (err) {
      notify(err?.message || 'No se pudo comprar la casa.', 'error');
      onActionSuccess?.({ refreshAll: true });
    } finally {
      setBusy(false);
    }
  };

  const handleUpgrade = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('upgrade_house', { p_house_id: houseId });
      if (error) throw error;
      const newLv = data.house?.level ?? level + 1;
      notify(`¡Mejorada a Nivel ${newLv} (${LEVEL_INFO[newLv]?.name})!`, 'gold');
      spawnFloat?.(coords.x, coords.y, `★ Nv.${newLv}`, '#facc15');
      onActionSuccess?.({ balance: data.new_balance, house: data.house });
    } catch (err) {
      notify(err?.message || 'No se pudo mejorar la casa.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateBots = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('generate_tenant_candidates', { p_house_id: houseId });
      if (error) throw error;
      setCandidates(Array.isArray(data) ? data : []);
      notify('¡Nuevos inquilinos bots interesados en tu casa!', 'info');
    } catch (err) {
      notify(err?.message || 'Error al buscar inquilinos.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAssignTenant = async (tenant) => {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('assign_tenant', {
        p_house_id: houseId,
        p_tenant_id: tenant.id,
      });
      if (error) throw error;
      setActiveTenant(data.tenant);
      setCandidates([]);
      const rentPerSecond = Number(data.house?.rent_per_sec || Number(tenant.monthly_offer) / 60);
      notify(`¡${tenant.name} ahora alquila tu casa por ${formatMoney(rentPerSecond, true)}/seg!`, 'success');
      spawnFloat?.(coords.x, coords.y, `+${formatMoney(rentPerSecond, true)}/seg`, '#34d399');
      onActionSuccess?.({ house: data.house, refreshProfile: true });
    } catch (err) {
      notify(err?.message || 'No se pudo asignar el inquilino.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveTenant = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('remove_tenant', { p_house_id: houseId });
      if (error) throw error;
      setActiveTenant(null);
      notify(
        data.settled_rent > 0
          ? `Contrato terminado. Cobraste ${formatMoney(data.settled_rent)} pendientes.`
          : 'La casa volvió a estar disponible para alquiler.',
        'info'
      );
      onActionSuccess?.({ balance: data.new_balance, house: data.house });
    } catch (err) {
      notify(err?.message || 'Error al desalojar inquilino.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSendOffer = async (e) => {
    e.preventDefault();
    const numeric = Number(offerAmount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      notify('Ingresa un monto válido mayor a $0.', 'error');
      return;
    }
    if (numeric > balance) {
      notify(`No tienes saldo suficiente. Tu saldo actual es ${formatMoney(balance)}.`, 'error');
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.rpc('make_offer', {
        p_house_id: houseId,
        p_amount: numeric,
        p_message: offerMessage.trim() || null,
      });
      if (error) throw error;
      notify(`Oferta de ${formatMoney(numeric)} enviada a ${houseData.owner_username}.`, 'success');
      onActionSuccess?.({ refreshOffers: true });
      onClose();
    } catch (err) {
      notify(err?.message || 'No se pudo enviar la oferta.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const canAffordBuy = balance >= basePrice;
  const canAffordUpgrade = nextUpgradeCost !== null && balance >= nextUpgradeCost;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="modal-title">
              <span>{isMine ? '🏡' : isOwned ? '🏘️' : ring === 0 ? '👑' : '🏗️'}</span>
              <span>Parcela ({coords.x}, {coords.y})</span>
            </div>
            <div className="modal-subtitle">
              {zone.name} · Anillo {ring} desde el centro
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Status Chips */}
          <div className="chip-row">
            <span className="chip">{zone.badge}</span>
            {!isOwned && <span className="chip emerald">En venta</span>}
            {isMine && <span className="chip emerald">✓ Tu propiedad</span>}
            {isOwned && !isMine && (
              <span className="chip sky">
                Dueño: {houseData.owner_username}
              </span>
            )}
            <span className="chip gold">
              Nv.{level} · {levelMeta.short}
            </span>
          </div>

          {/* Key Stats */}
          <div className="stat-grid">
            <div className="stat-box">
              <div className="stat-box-label">{isOwned ? 'Valor actual' : 'Precio de compra'}</div>
              <div className="stat-box-val emerald mono">{formatMoney(currentValue)}</div>
            </div>
            <div className="stat-box">
              <div className="stat-box-label">Renta por segundo</div>
              <div className="stat-box-val gold mono">
                {Number(houseData?.rent_per_sec ?? Number(houseData?.rent_per_min ?? 0) / 60) > 0
                  ? `+${formatMoney(houseData?.rent_per_sec ?? Number(houseData?.rent_per_min ?? 0) / 60, true)}/seg`
                  : 'Sin inquilino'}
              </div>
            </div>
            <div className="stat-box">
              <div className="stat-box-label">Nivel arquitectónico</div>
              <div className="stat-box-val">
                <span className="stars-row">{'★'.repeat(level)}{'☆'.repeat(5 - level)}</span>
              </div>
            </div>
            <div className="stat-box">
              <div className="stat-box-label">Precio base del terreno</div>
              <div className="stat-box-val sky mono">{formatMoney(basePrice)}</div>
            </div>
          </div>

          {/* CASE 1: AVAILABLE HOUSE */}
          {!isOwned && (
            <div className="section-box">
              <div className="section-title">
                <span>Comprar esta propiedad</span>
                <span className="mono">{formatMoney(balance)} disp.</span>
              </div>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                Al comprarla podrás mejorarla hasta <strong>Nivel 5 (Residencia de Lujo)</strong> y
                alquilarla a inquilinos bots para generar dinero pasivo incluso cuando cierres el juego.
              </p>
              <button
                type="button"
                className="btn btn-emerald"
                onClick={handleBuy}
                disabled={busy || !canAffordBuy}
              >
                <ShoppingBag size={18} />
                {busy
                  ? 'Comprando...'
                  : canAffordBuy
                  ? `Comprar por ${formatMoney(basePrice)}`
                  : `Te faltan ${formatMoney(basePrice - balance)}`}
              </button>
            </div>
          )}

          {/* CASE 2: OWNED BY ME */}
          {isMine && (
            <>
              {/* Upgrade Section */}
              <div className="section-box">
                <div className="section-title">
                  <span>Mejoras de la casa</span>
                  <span>{levelMeta.name}</span>
                </div>
                {nextUpgradeCost !== null ? (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--text-muted)' }}>
                      <span>Siguiente: <strong style={{ color: '#fde68a' }}>{LEVEL_INFO[level + 1].name}</strong></span>
                      <span>Valor → <strong style={{ color: '#6ee7b7' }}>{formatMoney(calcHouseValue(basePrice, level + 1))}</strong></span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-gold"
                      onClick={handleUpgrade}
                      disabled={busy || !canAffordUpgrade}
                    >
                      <ArrowUpCircle size={18} />
                      {busy
                        ? 'Mejorando...'
                        : canAffordUpgrade
                        ? `Mejorar a Nv.${level + 1} por ${formatMoney(nextUpgradeCost)}`
                        : `Necesitas ${formatMoney(nextUpgradeCost)}`}
                    </button>
                  </>
                ) : (
                  <div style={{ fontSize: 13, color: '#fde68a', fontWeight: 700, textAlign: 'center', padding: 6 }}>
                    👑 ¡Propiedad mejorada al máximo nivel (5/5)!
                  </div>
                )}
              </div>

              {/* Bot Tenants Section */}
              <div className="section-box">
                <div className="section-title">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Users size={14} /> Inquilino Bot
                  </span>
                  {activeTenant && (
                    <span style={{ color: '#6ee7b7' }}>+{formatMoney(Number(activeTenant.rent_per_sec || Number(activeTenant.monthly_offer) / 60), true)}/seg</span>
                  )}
                </div>

                {loadingTenants && (
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Cargando inquilinos...</div>
                )}

                {activeTenant && (
                  <div className="tenant-card">
                    <div className="tenant-avatar">{activeTenant.avatar_icon}</div>
                    <div className="tenant-info">
                      <div className="tenant-name">{activeTenant.name}</div>
                      <div className="tenant-meta">
                        {activeTenant.personality} · Satisfacción {activeTenant.satisfaction}%
                      </div>
                      <div className="sat-bar">
                        <div className="sat-fill" style={{ width: `${activeTenant.satisfaction}%` }} />
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={handleRemoveTenant}
                      disabled={busy}
                      title="Terminar contrato"
                    >
                      <UserMinus size={14} />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  className="btn btn-sky"
                  onClick={handleGenerateBots}
                  disabled={busy}
                >
                  <RefreshCw size={16} />
                  {activeTenant ? 'Buscar mejores candidatos bots' : 'Poner en alquiler (Generar bots)'}
                </button>

                {candidates.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 700 }}>
                      Candidatos disponibles ({candidates.length}):
                    </div>
                    {candidates.map((bot) => (
                      <div key={bot.id} className="tenant-card">
                        <div className="tenant-avatar">{bot.avatar_icon}</div>
                        <div className="tenant-info">
                          <div className="tenant-name">{bot.name}</div>
                          <div className="tenant-meta">
                            {bot.personality} · Presup. {formatMoney(bot.budget)}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#6ee7b7', fontWeight: 700, marginTop: 2 }}>
                            +{formatMoney(Number(bot.rent_per_sec || Number(bot.monthly_offer) / 60), true)}/seg · 😊 {bot.satisfaction}%
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-emerald btn-sm"
                          onClick={() => handleAssignTenant(bot)}
                          disabled={busy}
                        >
                          Alquilar
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* CASE 3: OWNED BY ANOTHER PLAYER */}
          {isOwned && !isMine && (
            <>
              {activeTenant && (
                <div className="section-box">
                  <div className="section-title">Inquilino actual</div>
                  <div className="tenant-card">
                    <div className="tenant-avatar">{activeTenant.avatar_icon}</div>
                    <div className="tenant-info">
                      <div className="tenant-name">{activeTenant.name}</div>
                      <div className="tenant-meta">
                        {activeTenant.personality} · 😊 {activeTenant.satisfaction}%
                      </div>
                    </div>
                    <div className="chip emerald mono">+{formatMoney(houseData.rent_per_sec || Number(houseData.rent_per_min || 0) / 60, true)}/seg</div>
                  </div>
                </div>
              )}

              <form className="section-box" onSubmit={handleSendOffer}>
                <div className="section-title">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Handshake size={14} /> Hacer oferta de compra
                  </span>
                  <span className="mono">{formatMoney(balance)} disp.</span>
                </div>

                <div className="field">
                  <label htmlFor="offer-amount">Tu oferta ($)</label>
                  <input
                    id="offer-amount"
                    type="number"
                    min="1"
                    step="1"
                    className="input mono"
                    value={offerAmount}
                    onChange={(e) => setOfferAmount(e.target.value)}
                    required
                  />
                </div>

                <div className="preset-row">
                  <button type="button" className="preset-chip" onClick={() => setOfferAmount(String(Math.round(currentValue)))}>
                    Valor ({formatMoney(currentValue, true)})
                  </button>
                  <button type="button" className="preset-chip" onClick={() => setOfferAmount(String(Math.round(currentValue * 1.15)))}>
                    +15%
                  </button>
                  <button type="button" className="preset-chip" onClick={() => setOfferAmount(String(Math.round(currentValue * 1.3)))}>
                    +30%
                  </button>
                </div>

                <div className="field">
                  <label htmlFor="offer-msg">Mensaje opcional</label>
                  <input
                    id="offer-msg"
                    type="text"
                    className="input"
                    placeholder="Ej: ¡Me encanta tu ubicación!"
                    maxLength={140}
                    value={offerMessage}
                    onChange={(e) => setOfferMessage(e.target.value)}
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-gold"
                  disabled={busy || Number(offerAmount) > balance || Number(offerAmount) <= 0}
                >
                  <Handshake size={17} />
                  {busy
                    ? 'Enviando oferta...'
                    : Number(offerAmount) > balance
                    ? 'Saldo insuficiente'
                    : `Enviar oferta de ${formatMoney(Number(offerAmount) || 0)}`}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

