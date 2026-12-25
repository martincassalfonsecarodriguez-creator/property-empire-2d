import { useEffect, useRef, useState } from 'react';
import { PlayCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function RewardedAdButton({ notify, onReward }) {
  const [busy, setBusy] = useState(false);
  const [prompt, setPrompt] = useState(false);
  const request = useRef(0);
  const showAd = useRef(null);
  const timer = useRef(null);

  useEffect(() => () => {
    request.current += 1;
    clearTimeout(timer.current);
  }, []);

  const finish = () => {
    request.current += 1;
    clearTimeout(timer.current);
    showAd.current = null;
    setPrompt(false);
    setBusy(false);
  };

  const requestAd = () => {
    if (busy) return;
    if (typeof window.adBreak !== 'function') {
      notify('Los anuncios no están disponibles ahora.', 'info');
      return;
    }

    const id = ++request.current;
    setBusy(true);
    timer.current = setTimeout(() => {
      if (request.current !== id) return;
      finish();
      notify('No hay anuncios disponibles ahora. Intenta más tarde.', 'info');
    }, 15000);

    try {
      window.adConfig?.({ sound: 'off' });
      window.adBreak({
        type: 'reward',
        name: 'property-empire-reward',
        beforeReward: (showAdFn) => {
          if (request.current !== id) return;
          clearTimeout(timer.current);
          showAd.current = showAdFn;
          setPrompt(true);
        },
        adViewed: async () => {
          if (request.current !== id) return;
          request.current += 1;
          setPrompt(false);
          try {
            const { data, error } = await supabase.rpc('claim_ad_reward');
            if (error) throw error;
            onReward(data.new_balance);
            notify('¡Recibiste $10.000 del juego!', 'success');
          } catch (error) {
            notify(error?.message || 'No se pudo acreditar la recompensa.', 'error');
          } finally {
            finish();
          }
        },
        adDismissed: () => {
          if (request.current === id) notify('Anuncio cerrado sin recompensa.', 'info');
        },
        adBreakDone: (info) => {
          if (request.current !== id || info.breakStatus === 'viewed') return;
          if (info.breakStatus !== 'dismissed') {
            notify('No hay anuncios disponibles ahora. Intenta más tarde.', 'info');
          }
          finish();
        },
      });
    } catch {
      finish();
      notify('No se pudo abrir el anuncio.', 'error');
    }
  };

  const accept = () => {
    const display = showAd.current;
    if (!display) return;
    setPrompt(false);
    showAd.current = null;
    try {
      display();
    } catch {
      finish();
      notify('No se pudo abrir el anuncio.', 'error');
    }
  };

  return (
    <>
      <button type="button" className="dock-btn gold" onClick={requestAd} disabled={busy}
        aria-label="Ver anuncio para ganar 10.000 dólares del juego" title="Ver anuncio">
        <PlayCircle size={16} />
        <span className="dock-label-desktop">Anuncio +$10K</span>
      </button>
      {prompt && (
        <div className="modal-backdrop" onClick={finish}>
          <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="reward-title"
            onClick={(event) => event.stopPropagation()}>
            <div className="modal-title" id="reward-title">Ver anuncio</div>
            <p>Completa el anuncio para recibir $10.000 de dinero virtual en tu cuenta. La duración depende del anuncio.</p>
            <button type="button" className="btn btn-gold" onClick={accept}>Ver anuncio</button>
            <button type="button" className="btn" onClick={finish}>Cancelar</button>
          </div>
        </div>
      )}
    </>
  );
}
