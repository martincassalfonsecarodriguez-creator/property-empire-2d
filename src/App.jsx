import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Home,
  Trophy,
  Mail,
  Landmark,
  Compass,
  LogOut,
  Plus,
  Minus,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import {
  CENTER_COORD,
  TOTAL_HOUSES,
  formatMoney,
  houseIdFromCoords,
} from './lib/economy';
import CityCanvas from './components/CityCanvas';
import AuthScreen from './components/AuthScreen';
import HouseModal from './components/HouseModal';
import LeaderboardModal from './components/LeaderboardModal';
import OffersModal from './components/OffersModal';
import OfflineEarningsModal from './components/OfflineEarningsModal';
import BankModal from './components/BankModal';

export default function App() {
  const canvasRef = useRef(null);
  const posTimerRef = useRef(null);
  const viewportRequestRef = useRef(0);
  const viewportBoundsRef = useRef(null);
  const viewportTimerRef = useRef(null);

  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState(null);
  const [ownedMap, setOwnedMap] = useState(() => new Map());
  const [incomingOffers, setIncomingOffers] = useState([]);
  const [outgoingOffers, setOutgoingOffers] = useState([]);

  const [selectedCoords, setSelectedCoords] = useState(null);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showOffers, setShowOffers] = useState(false);
  const [showBank, setShowBank] = useState(false);
  const [offlineEarnings, setOfflineEarnings] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [floatingTexts, setFloatingTexts] = useState([]);
  const [initialCamera, setInitialCamera] = useState({ x: 4, y: 100 });

  const notify = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const spawnFloat = useCallback((x, y, text, color = '#34d399') => {
    const id = `${Date.now()}-${Math.random()}`;
    setFloatingTexts((prev) => [...prev.slice(-15), { id, x, y, text, color, createdAt: Date.now() }]);
    setTimeout(() => {
      setFloatingTexts((prev) => prev.filter((f) => f.id !== id));
    }, 2400);
  }, []);

  // Load the player's owned houses; other ownership details come from the visible viewport.
  const loadWorldHouses = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_my_houses');
    if (error || !Array.isArray(data)) return;
    const next = new Map();
    for (const h of data) {
      next.set(h.id, h);
    }
    setOwnedMap(next);
  }, []);

  const loadViewportHouses = useCallback(async (bounds) => {
    viewportBoundsRef.current = bounds;
    clearTimeout(viewportTimerRef.current);
    viewportTimerRef.current = setTimeout(async () => {
      const requestId = ++viewportRequestRef.current;
      const { data, error } = await supabase.rpc('get_houses_in_bounds', {
        p_min_x: bounds.min_x,
        p_max_x: bounds.max_x,
        p_min_y: bounds.min_y,
        p_max_y: bounds.max_y,
      });
      if (error || !Array.isArray(data) || requestId !== viewportRequestRef.current) return;
      setOwnedMap((previous) => {
        const visibleIds = new Set(data.map((house) => house.id));
        const next = new Map(previous);
        for (const [id, house] of next) {
          if (house.x >= bounds.min_x && house.x <= bounds.max_x && house.y >= bounds.min_y && house.y <= bounds.max_y && !visibleIds.has(id)) next.delete(id);
        }
        for (const house of data) next.set(house.id, house);
        return next;
      });
    }, 120);
  }, []);

  const loadProfile = useCallback(async (uid) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();
    if (!error && data) {
      setProfile(data);
      return data;
    }
    return null;
  }, []);

  const loadOffers = useCallback(async (uid) => {
    if (!uid) return;
    const [inc, out] = await Promise.all([
      supabase
        .from('offers')
        .select('*, house:houses(id, x, y, level, current_value), buyer:profiles!offers_buyer_id_fkey(id, username, avatar_color)')
        .eq('seller_id', uid)
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('offers')
        .select('*, house:houses(id, x, y, level, current_value), seller:profiles!offers_seller_id_fkey(id, username, avatar_color)')
        .eq('buyer_id', uid)
        .order('created_at', { ascending: false })
        .limit(30),
    ]);
    if (!inc.error && inc.data) setIncomingOffers(inc.data);
    if (!out.error && out.data) setOutgoingOffers(out.data);
  }, []);

  const collectRent = useCallback(async (showModalIfBig = false) => {
    const { data, error } = await supabase.rpc('collect_rent');
    if (error || !data) return;
    const collected = Number(data.collected ?? 0);
    if (data.new_balance !== undefined) {
      setProfile((prev) => (prev ? { ...prev, balance: data.new_balance } : prev));
    }
    if (collected > 0) {
      if (showModalIfBig && collected >= 3 && Number(data.elapsed_seconds) >= 30) {
        setOfflineEarnings({
          collected,
          elapsed_seconds: Number(data.elapsed_seconds),
          houses_paid: Number(data.houses_paid),
        });
      } else if (!showModalIfBig && collected >= 0.5) {
        notify(`+${formatMoney(collected)} cobrados de alquileres`, 'gold');
      }
    }
  }, [notify]);

  // Initial session hydration
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthReady(true);
      return;
    }
    loadWorldHouses();

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
    });

    return () => listener.subscription.unsubscribe();
  }, [loadWorldHouses]);

  // Load player data + start Realtime + offline rent claim upon login
  useEffect(() => {
    const uid = session?.user?.id;
    if (!uid) {
      setProfile(null);
      setIncomingOffers([]);
      setOutgoingOffers([]);
      return;
    }

    let active = true;
    (async () => {
      const p = await loadProfile(uid);
      await Promise.all([loadWorldHouses(), loadOffers(uid)]);
      if (active && p) {
        // Focus player's saved position or outskirts starter zone on first login
        const startX = Number(p.last_x) === 30 && Number(p.last_y) === 30 ? 4 : Number(p.last_x);
        const startY = Number(p.last_x) === 30 && Number(p.last_y) === 30 ? CENTER_COORD : Number(p.last_y);
        setInitialCamera({ x: startX, y: startY });
        setTimeout(() => {
          canvasRef.current?.focusPlot(startX, startY, 0.92);
          loadViewportHouses({
            min_x: Math.max(0, startX - 20),
            max_x: Math.min(199, startX + 20),
            min_y: Math.max(0, startY - 20),
            max_y: Math.min(199, startY + 20),
          });
        }, 120);
        await collectRent(true);
      }
    })();

    // Settle rent every second; the server uses exact elapsed seconds.
    const rentInterval = setInterval(() => {
      collectRent(false);
    }, 1000);

    // Realtime subscriptions for live multiplayer sync
    const channel = supabase
      .channel('property-empire-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'houses' },
        () => {
          loadWorldHouses();
          if (viewportBoundsRef.current) loadViewportHouses(viewportBoundsRef.current);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'offers' },
        (payload) => {
          const rec = payload.new || payload.old;
          if (!rec) return;
          if (rec.seller_id === uid || rec.buyer_id === uid) {
            loadOffers(uid);
            loadProfile(uid);
            loadWorldHouses();
            if (payload.eventType === 'INSERT' && rec.seller_id === uid) {
              notify(`¡Nueva oferta recibida de ${formatMoney(rec.amount)}!`, 'gold');
            } else if (payload.eventType === 'UPDATE' && rec.status === 'accepted' && rec.buyer_id === uid) {
              notify(`¡Tu oferta de ${formatMoney(rec.amount)} fue aceptada!`, 'success');
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${uid}` },
        (payload) => {
          if (payload.new) setProfile(payload.new);
        }
      )
      .subscribe();

    return () => {
      active = false;
      clearInterval(rentInterval);
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id, loadProfile, loadWorldHouses, loadViewportHouses, loadOffers, collectRent, notify]);

  // Derived player stats
  const myHouses = useMemo(() => {
    const uid = session?.user?.id;
    if (!uid) return [];
    const arr = [];
    ownedMap.forEach((h) => {
      if (h.owner_id === uid) arr.push(h);
    });
    return arr.sort((a, b) => Number(b.current_value) - Number(a.current_value));
  }, [ownedMap, session?.user?.id]);

  const totalRentPerSec = useMemo(
    () => myHouses.reduce((sum, h) => sum + Number(h.rent_per_sec || Number(h.rent_per_min || 0) / 60), 0),
    [myHouses]
  );

  const pendingOffersCount = useMemo(
    () => incomingOffers.filter((o) => o.status === 'pending').length,
    [incomingOffers]
  );

  const selectedHouseData = useMemo(() => {
    if (!selectedCoords) return null;
    return ownedMap.get(houseIdFromCoords(selectedCoords.x, selectedCoords.y)) || null;
  }, [selectedCoords, ownedMap]);

  // Persist camera coordinates gently (debounced)
  const handleCameraChange = useCallback(
    (gx, gy) => {
      if (!session?.user?.id) return;
      if (posTimerRef.current) clearTimeout(posTimerRef.current);
      posTimerRef.current = setTimeout(() => {
        supabase.rpc('update_position', { p_x: gx, p_y: gy }).then(() => {});
      }, 1500);
    },
    [session?.user?.id]
  );

  // Quick Action: Ir a mi casa (or an affordable outskirts plot if 0 houses owned)
  const handleGoHome = () => {
    if (myHouses.length > 0) {
      const target = myHouses[0];
      canvasRef.current?.focusPlot(target.x, target.y, 1.05);
      setSelectedCoords({ x: target.x, y: target.y });
      return;
    }
    // Find nearest affordable outskirts plot
    canvasRef.current?.focusPlot(2, CENTER_COORD, 1.0);
    notify('Las casas de las afueras cuestan desde $500. ¡Toca una verde para comprar!', 'info');
  };

  const handleGoCenter = () => {
    canvasRef.current?.focusPlot(CENTER_COORD, CENTER_COORD, 0.9);
  };

  const handleActionSuccess = useCallback(
    async ({ balance, refreshAll, refreshProfile, refreshOffers } = {}) => {
      if (balance !== undefined) {
        setProfile((prev) => (prev ? { ...prev, balance } : prev));
      }
      await loadWorldHouses();
      if ((refreshProfile || refreshAll) && session?.user?.id) {
        await loadProfile(session.user.id);
      }
      if ((refreshOffers || refreshAll) && session?.user?.id) {
        await loadOffers(session.user.id);
      }
    },
    [loadWorldHouses, loadProfile, loadOffers, session?.user?.id]
  );

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSelectedCoords(null);
    setShowLeaderboard(false);
    setShowOffers(false);
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="auth-overlay">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 42 }}>⚙️</div>
          <h2 className="auth-title">Falta configuración de Supabase</h2>
          <p className="auth-subtitle" style={{ margin: '0 auto' }}>
            Configura las variables de entorno <code>SUPABASE_URL</code> y <code>SUPABASE_ANON_KEY</code> en Netlify o tu archivo <code>.env</code>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {/* Live 60 FPS City Canvas */}
      <CityCanvas
        ref={canvasRef}
        ownedMap={ownedMap}
        currentUserId={session?.user?.id}
        balance={Number(profile?.balance ?? 0)}
        selectedCoords={selectedCoords}
        onSelectHouse={(x, y) => setSelectedCoords({ x, y })}
        onCameraChange={handleCameraChange}
        onViewportChange={loadViewportHouses}
        initialCenter={initialCamera}
        floatingTexts={floatingTexts}
        interactive={Boolean(session)}
      />

      {/* Auth Gate Overlay */}
      {authReady && !session && (
        <AuthScreen
          onAuthSuccess={(_s, isNew) => {
            if (isNew) {
              notify('¡Bienvenido! Empiezas con $1,000. Compra tu primera casa en las afueras.', 'success');
            }
          }}
        />
      )}

      {/* Authenticated Game UI */}
      {session && profile && (
        <>
          {/* Minimalist Top HUD */}
          <header className="hud-top">
            <div className="hud-group">
              <div className="hud-pill">
                <div className="hud-avatar" style={{ background: profile.avatar_color || '#38bdf8' }}>
                  {(profile.username || '?')[0].toUpperCase()}
                </div>
                <span className="hud-user-name" style={{ fontWeight: 800, fontSize: 13.5 }}>
                  {profile.username}
                </span>
                <div className="hud-divider" />
                <div className="hud-stat">
                  <span className="hud-stat-label">Saldo</span>
                  <span className="hud-stat-value money mono">{formatMoney(profile.balance)}</span>
                </div>
                <div className="hud-divider" />
                <div className="hud-stat">
                  <span className="hud-stat-label">Renta/seg</span>
                  <span className="hud-stat-value rate mono">+{formatMoney(totalRentPerSec, true)}</span>
                </div>
                <div className="hud-divider" />
                <div className="hud-stat">
                  <span className="hud-stat-label">Casas</span>
                  <span className="hud-stat-value mono">{myHouses.length}</span>
                </div>
              </div>
            </div>

            <div className="hud-group">
              <div className="hud-pill" style={{ padding: '7px 11px', gap: 6 }} title="Conectado en tiempo real">
                <span className="conn-dot" />
                <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>
                  {TOTAL_HOUSES.toLocaleString('es-ES')} parcelas
                </span>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={handleLogout}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
              >
                <LogOut size={16} />
              </button>
            </div>
          </header>

          {/* Friendly starter hint when player has 0 properties */}
          {myHouses.length === 0 && !selectedCoords && (
            <div className="starter-tip">
              <span>🌿 ¡Compra tu primera casa en las afueras desde $500!</span>
              <button type="button" onClick={handleGoHome}>Ver casas</button>
            </div>
          )}

          {/* Legend (desktop) */}
          <div className="map-legend">
            <div className="legend-item">
              <span className="legend-swatch" style={{ background: '#34d399' }} />
              <span>Tus propiedades</span>
            </div>
            <div className="legend-item">
              <span className="legend-swatch" style={{ background: '#fb7185' }} />
              <span>Otros jugadores</span>
            </div>
            <div className="legend-item">
              <span className="legend-swatch" style={{ background: '#265c41', border: '1px solid #34d399' }} />
              <span>En venta (alcanzable)</span>
            </div>
            <div className="legend-item">
              <span className="legend-swatch" style={{ background: '#facc15' }} />
              <span>Centro VIP (100,100)</span>
            </div>
          </div>

          {/* Bottom Quick-Action Dock */}
          <nav className="hud-bottom" aria-label="Acciones rápidas">
            <button type="button" className="dock-btn primary" onClick={handleGoHome}>
              <Home size={16} />
              <span>Ir a mi casa</span>
            </button>

            <button type="button" className="dock-btn" onClick={handleGoCenter} title="Ir al centro (100, 100)">
              <Compass size={16} />
              <span className="dock-label-desktop">Centro</span>
            </button>

            <button type="button" className="dock-btn gold" onClick={() => setShowLeaderboard(true)}>
              <Trophy size={16} />
              <span className="dock-label-desktop">Ranking</span>
            </button>

            <button type="button" className="dock-btn" onClick={() => setShowOffers(true)}>
              <Mail size={16} />
              <span className="dock-label-desktop">Ofertas</span>
              {pendingOffersCount > 0 && <span className="dock-badge">{pendingOffersCount}</span>}
            </button>

            <button type="button" className="dock-btn" onClick={() => setShowBank(true)}>
              <Landmark size={16} />
              <span className="dock-label-desktop">Banco</span>
            </button>

            <div className="zoom-stack">
              <button
                type="button"
                className="zoom-btn"
                onClick={() => canvasRef.current?.zoomBy(1.28)}
                aria-label="Acercar"
              >
                <Plus size={16} />
              </button>
              <button
                type="button"
                className="zoom-btn"
                onClick={() => canvasRef.current?.zoomBy(0.78)}
                aria-label="Alejar"
              >
                <Minus size={16} />
              </button>
            </div>
          </nav>

          {/* Modals */}
          {selectedCoords && (
            <HouseModal
              coords={selectedCoords}
              houseData={selectedHouseData}
              profile={profile}
              onClose={() => setSelectedCoords(null)}
              onActionSuccess={handleActionSuccess}
              notify={notify}
              spawnFloat={spawnFloat}
            />
          )}

          {showLeaderboard && (
            <LeaderboardModal
              currentUserId={session.user.id}
              onClose={() => setShowLeaderboard(false)}
            />
          )}

          {showOffers && (
            <OffersModal
              incomingOffers={incomingOffers}
              outgoingOffers={outgoingOffers}
              onClose={() => setShowOffers(false)}
              onRefresh={handleActionSuccess}
              onJumpToHouse={(x, y) => {
                canvasRef.current?.focusPlot(x, y, 1.05);
                setSelectedCoords({ x, y });
              }}
              notify={notify}
            />
          )}

          {showBank && (
            <BankModal
              profile={profile}
              onClose={() => setShowBank(false)}
              onActionSuccess={handleActionSuccess}
              notify={notify}
            />
          )}

          {offlineEarnings && (
            <OfflineEarningsModal
              earnings={offlineEarnings}
              onClose={() => setOfflineEarnings(null)}
            />
          )}
        </>
      )}

      {/* Toast Notifications */}
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}

