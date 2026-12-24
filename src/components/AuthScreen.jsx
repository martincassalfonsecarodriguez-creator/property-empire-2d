import { useState } from 'react';
import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY, usernameToEmail } from '../lib/supabase';

export default function AuthScreen({ onAuthSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const cleanUser = username.trim();

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(cleanUser)) {
      setError('Usa entre 3 y 20 caracteres: solo letras, números o guion bajo (_).');
      return;
    }
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setLoading(true);
    const email = usernameToEmail(cleanUser);

    try {
      if (mode === 'register') {
        // Call our instant-confirm Edge Function (creates confirmed user without email step)
        const fnUrl = `${SUPABASE_URL}/functions/v1/auth-register`;
        const res = await fetch(fnUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({ username: cleanUser, password }),
        });

        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(payload?.error || 'No se pudo crear la cuenta.');
        }

        const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInErr) throw signInErr;
        onAuthSuccess?.(signInData.session, true);
      } else {
        const { data, error: signInErr } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInErr) {
          throw new Error(
            signInErr.message?.toLowerCase().includes('invalid login')
              ? 'Usuario o contraseña incorrectos.'
              : signInErr.message
          );
        }
        onAuthSuccess?.(data.session, false);
      }
    } catch (err) {
      setError(err?.message || 'Error al conectar con el servidor.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-overlay">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-logo">🏙️</div>
          <h1 className="auth-title">Property Empire 2D</h1>
          <p className="auth-subtitle">
            Compra, mejora y alquila propiedades en una ciudad persistente de 40,000 parcelas en tiempo real.
          </p>
        </div>

        <div className="auth-perks">
          <span className="chip emerald">💵 $1,000 iniciales</span>
          <span className="chip gold">🗺️ Mapa 200×200</span>
          <span className="chip sky">⚡ Multijugador vivo</span>
        </div>

        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
            onClick={() => { setMode('login'); setError(''); }}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
            onClick={() => { setMode('register'); setError(''); }}
          >
            Crear cuenta
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
          <div className="field">
            <label htmlFor="auth-username">Nombre de usuario</label>
            <input
              id="auth-username"
              type="text"
              className="input"
              placeholder="Ej: arquitecto_pro"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              maxLength={20}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">Contraseña</label>
            <input
              id="auth-password"
              type="password"
              className="input"
              placeholder="Mínimo 6 caracteres"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
            />
          </div>

          {error && <div className="auth-error">{error}</div>}

          <button type="submit" className="btn btn-emerald" disabled={loading}>
            {loading ? (
              <>
                <span className="spinner" />
                {mode === 'register' ? 'Creando imperio...' : 'Entrando a la ciudad...'}
              </>
            ) : mode === 'register' ? (
              '🚀 Crear cuenta y jugar'
            ) : (
              '🔑 Entrar al juego'
            )}
          </button>
        </form>

        <p style={{ textAlign: 'center', fontSize: 11.5, color: 'var(--text-dim)' }}>
          No necesitas correo electrónico real. Tu progreso se guarda automáticamente en la nube.
        </p>
      </div>
    </div>
  );
}

