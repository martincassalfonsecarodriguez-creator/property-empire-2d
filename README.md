# Property Empire 2D — Ciudad Inmobiliaria Multijugador

Juego web 2D multijugador persistente estilo *Property Empire (Roblox)* construido con **React + Vite + HTML5 Canvas (60 FPS)**, **Supabase (PostgreSQL + Auth + Realtime + Edge Functions)** y desplegado en **Netlify**.

## Características principales

- **Mapa 2D 200×200 (40,000 parcelas)** dividido en manzanas de 4×4 casas con calles, minimapa interactivo, carga por viewport y **frustum culling + LOD**.
- **Autenticación simple sin email real**: registro e inicio de sesión solo con **Usuario y Contraseña** (usa internamente `usuario@juego.local` y una Edge Function `auth-register` para confirmar instantáneamente la cuenta).
- **Economía dinámica por distancia al centro `(100, 100)`**:
  - Fórmula exacta: `$500 × 1.15^min(filas,90) × 1.40^max(filas-90,0)`, con 15% por fila general y 40% en las últimas 10 filas VIP.
  - Saldo inicial de **$1,000** para comprar tu primera propiedad.
- **Mejoras Nivel 1 al 5**: Casa Básica → Renovada → Moderna (con piscina) → Mansión (con fuente) → Residencia de Lujo (con helipuerto y corona dorada).
- **Inquilinos Bots y ganancias offline**: renta mostrada por segundo, acreditada por el servidor con tiempo exacto (hasta 24 h offline). El 30% amortiza automáticamente un préstamo activo.
- **Banco y préstamos**: un préstamo activo por jugador, interés fijo del 15%, límite basado en el 50% del valor de propiedades (mínimo $1,000) y pagos manuales o automáticos.
- **Mercado entre jugadores en tiempo real**: envía ofertas de compra por casas ajenas con validación de saldo; el propietario recibe alertas en vivo y puede aceptar o rechazar (transferencia atómica de casa y dinero).
- **Ranking Global Top 10**: patrimonio neto (saldo + valor mejorado de propiedades) y cantidad de casas en vivo.
- **Seguridad en base de datos**: RLS habilitado en las tablas de juego. Las operaciones económicas pasan por funciones PL/pgSQL atómicas (`FOR UPDATE`).

## Variables de entorno

```env
SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_ANON_KEY=sb_publishable_tu_clave_publica
```

## Desarrollo local

```bash
npm install
npm run dev
```

## Estructura del proyecto

- `src/components/CityCanvas.jsx` — Motor 2D HTML5 Canvas a 60 FPS con frustum culling, zoom/pinch, inercia y minimapa.
- `src/components/HouseModal.jsx` — Compra, mejoras (1–5), gestión de inquilinos bots y ofertas.
- `src/components/LeaderboardModal.jsx` — Top 10 global en tiempo real.
- `src/components/OffersModal.jsx` — Ofertas recibidas/enviadas.
- `src/components/AuthScreen.jsx` — Login/Registro solo usuario y contraseña.
- `supabase/migrations/` — Esquema inicial y semilla base; el proyecto conectado también tiene aplicada la expansión 200×200, alquiler por segundo y RPC de préstamos.
- `supabase/functions/auth-register/index.ts` — Registro instantáneo sin confirmación por email.

