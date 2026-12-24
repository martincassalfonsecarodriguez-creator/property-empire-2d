export const GRID_SIZE = 200;
export const TOTAL_HOUSES = GRID_SIZE * GRID_SIZE; // 40,000
export const CENTER_COORD = 100;
export const STARTING_BALANCE = 1000;

export const LEVEL_INFO = {
  1: { name: 'Casa Básica', short: 'Básica', valueMult: 1.0, upgradeFactor: 0.65, rentMult: 1.0, color: '#94a3b8' },
  2: { name: 'Casa Renovada', short: 'Renovada', valueMult: 1.75, upgradeFactor: 1.15, rentMult: 2.1, color: '#38bdf8' },
  3: { name: 'Casa Moderna', short: 'Moderna', valueMult: 2.8, upgradeFactor: 2.0, rentMult: 3.8, color: '#a78bfa' },
  4: { name: 'Mansión', short: 'Mansión', valueMult: 4.2, upgradeFactor: 3.4, rentMult: 6.5, color: '#f59e0b' },
  5: { name: 'Residencia de Lujo', short: 'Lujo', valueMult: 6.2, upgradeFactor: null, rentMult: 10.5, color: '#facc15' },
};

export function calcRing(x, y) {
  return Math.max(Math.abs(x - CENTER_COORD), Math.abs(y - CENTER_COORD));
}

export function calcBasePrice(x, y) {
  const ring = calcRing(x, y);
  const generalRows = Math.min(90, Math.max(0, 100 - ring));
  const vipRows = Math.max(0, 100 - ring - 90);
  return Math.round(500 * Math.pow(1.15, generalRows) * Math.pow(1.4, vipRows) * 100) / 100;
}

export function calcHouseValue(basePrice, level) {
  const mult = LEVEL_INFO[level]?.valueMult ?? 1.0;
  return Math.round(basePrice * mult * 100) / 100;
}

export function calcUpgradeCost(basePrice, currentLevel) {
  const factor = LEVEL_INFO[currentLevel]?.upgradeFactor;
  if (!factor) return null;
  return Math.round(basePrice * factor * 100) / 100;
}

export function houseIdFromCoords(x, y) {
  return y * GRID_SIZE + x + 1;
}

export function getZoneInfo(ring) {
  if (ring <= 10) return { name: 'Núcleo VIP', badge: '👑 Zona VIP', color: '#facc15' };
  if (ring <= 30) return { name: 'Distrito Dorado', badge: '✨ Centro', color: '#f59e0b' };
  if (ring <= 60) return { name: 'Midtown Comercial', badge: '🏙️ Media-Alta', color: '#a78bfa' };
  if (ring <= 90) return { name: 'Barrio Residencial', badge: '🏡 Media', color: '#38bdf8' };
  return { name: 'Las Afueras', badge: '🌿 Inicial', color: '#34d399' };
}

export function formatMoney(value, compact = false) {
  const num = Number(value) || 0;
  if (compact) {
    if (num >= 1_000_000_000_000) return `$${(num / 1_000_000_000_000).toFixed(2)}T`;
    if (num >= 1_000_000_000) return `$${(num / 1_000_000_000).toFixed(2)}B`;
    if (num >= 1_000_000) return `$${(num / 1_000_000).toFixed(2)}M`;
    if (num >= 1_000) return `$${(num / 1_000).toFixed(2)}K`;
    return `$${Math.round(num).toLocaleString('es-ES')}`;
  }
  return `$${num.toLocaleString('es-ES', {
    minimumFractionDigits: num % 1 !== 0 && num < 1000 ? 2 : 0,
    maximumFractionDigits: num < 1000 ? 2 : 0,
  })}`;
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return remM > 0 ? `${h} h ${remM} min` : `${h} h`;
}

export function getShortHashColor(str) {
  let hash = 0;
  for (let i = 0; i < (str || '').length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const palette = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#f87171', '#f472b6', '#2dd4bf', '#60a5fa'];
  return palette[Math.abs(hash) % palette.length];
}

