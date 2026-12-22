# Property Empire 2D — Ciudad Inmobiliaria Multijugador

Juego web 2D multijugador persistente estilo *Property Empire (Roblox)* construido con **React + Vite + HTML5 Canvas (60 FPS)**, **Supabase (PostgreSQL + Auth + Realtime + Edge Functions)** y desplegado en **Netlify**.

## Características principales

- **Mapa 2D 60×60 (3,600 parcelas)** divididas en manzanas de 3×3 casas con calles, líneas viales, autos ambientales, minimapa interactivo y **frustum culling + LOD** para mantener 60 FPS en PC y celular.
- **Autenticación simple sin email real**: registro e inicio de sesión solo con **Usuario y Contraseña** (usa internamente `usuario@juego.local` y una Edge Function `auth-register` para confirmar instantáneamente la cuenta).
- **Economía dinámica por distancia al centro `(30, 30)`**:
  - Fórmula exacta: `$500 × 1.15^(30 - anillo)`, aumentando **15% por cada anillo** hacia el centro (`$500` en las afueras → `$33,106` en el centro).
  - Saldo inicial de **$1,000** para comprar tu primera propiedad.
- **Mejoras Nivel 1 al 5**: Casa Básica → Renovada → Moderna (con piscina) → Mansión (con fuente) → Residencia de Lujo (con helipuerto y corona dorada).
- **Inquilinos Bots y ganancias offline**: pon tu casa en alquiler para generar candidatos bots según el nivel de la casa. Los alquileres acumulados se calculan en el servidor usando timestamps de Supabase (hasta 24 h offline).
- **Mercado entre jugadores en tiempo real**: envía ofertas de compra por casas ajenas con validación de saldo; el propietario recibe alertas en vivo y puede aceptar o rechazar (transferencia atómica de casa y dinero).
- **Ranking Global Top 10**: patrimonio neto (saldo + valor mejorado de propiedades) y cantidad de casas en vivo.
- **Seguridad en base de datos**: RLS habilitado en todas las tablas (`profiles`, `houses`, `tenants`, `offers`). Todas las operaciones económicas pasan por funciones PL/pgSQL atómicas (`FOR UPDATE`) para evitar doble compra o trampa desde el cliente.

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
- `supabase/migrations/` — Esquema completo, funciones RPC, RLS y semilla de 3,600 parcelas.
- `supabase/functions/auth-register/index.ts` — Registro instantáneo sin confirmación por email.
