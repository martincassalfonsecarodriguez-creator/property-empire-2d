import { useEffect, useImperativeHandle, useRef, forwardRef, useState } from 'react';
import {
  GRID_SIZE,
  CENTER_COORD,
  calcBasePrice,
  calcRing,
  formatMoney,
  houseIdFromCoords,
} from '../lib/economy';

// Exact world geometry (20x20 blocks of 3x3 plots separated by paved avenues)
const PLOT_SIZE = 72;
const LOT_GAP = 4;
const BLOCK_COUNT = 4;
const ROAD_WIDTH = 22;
const OUTER_MARGIN = 64;
const PLOT_STEP = PLOT_SIZE + LOT_GAP;
const BLOCK_SPAN = BLOCK_COUNT * PLOT_STEP - LOT_GAP; // 224
const BLOCK_STRIDE = BLOCK_SPAN + ROAD_WIDTH; // 246
const TOTAL_BLOCKS = GRID_SIZE / BLOCK_COUNT; // 20
export const WORLD_SIZE = OUTER_MARGIN * 2 + TOTAL_BLOCKS * BLOCK_STRIDE - ROAD_WIDTH;

export function plotToWorld(gx, gy) {
  const bx = Math.floor(gx / BLOCK_COUNT);
  const by = Math.floor(gy / BLOCK_COUNT);
  const lx = gx % BLOCK_COUNT;
  const ly = gy % BLOCK_COUNT;
  return {
    x: OUTER_MARGIN + bx * BLOCK_STRIDE + lx * PLOT_STEP,
    y: OUTER_MARGIN + by * BLOCK_STRIDE + ly * PLOT_STEP,
  };
}

export function worldToPlot(wx, wy) {
  const rx = wx - OUTER_MARGIN;
  const ry = wy - OUTER_MARGIN;
  if (rx < 0 || ry < 0) return null;
  const bx = Math.floor(rx / BLOCK_STRIDE);
  const by = Math.floor(ry / BLOCK_STRIDE);
  if (bx < 0 || bx >= TOTAL_BLOCKS || by < 0 || by >= TOTAL_BLOCKS) return null;
  const inBlockX = rx - bx * BLOCK_STRIDE;
  const inBlockY = ry - by * BLOCK_STRIDE;
  if (inBlockX >= BLOCK_SPAN || inBlockY >= BLOCK_SPAN) return null;
  const lx = Math.floor(inBlockX / PLOT_STEP);
  const ly = Math.floor(inBlockY / PLOT_STEP);
  if (lx < 0 || lx >= BLOCK_COUNT || ly < 0 || ly >= BLOCK_COUNT) return null;
  const inPlotX = inBlockX - lx * PLOT_STEP;
  const inPlotY = inBlockY - ly * PLOT_STEP;
  if (inPlotX > PLOT_SIZE || inPlotY > PLOT_SIZE) return null;
  return {
    x: bx * BLOCK_COUNT + lx,
    y: by * BLOCK_COUNT + ly,
  };
}

function zoneGroundColor(ring) {
  if (ring <= 10) return '#514126';
  if (ring <= 30) return '#3b493f';
  if (ring <= 60) return '#2f5243';
  if (ring <= 90) return '#295a45';
  return '#22593b';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// Draw procedural architectural house sprite for Levels 1..5
function drawHouseArchitecture(ctx, x, y, s, level, accentColor, isOwned, isMine, hasTenant, isCenter, time) {
  const pad = 4;
  const cx = x + s / 2;
  const cy = y + s / 2;

  if (isCenter && !isOwned) {
    // Iconic unowned Golden Center landmark pedestal
    const glow = 0.25 + 0.12 * Math.sin(time * 2.5);
    ctx.fillStyle = `rgba(250, 204, 21, ${glow})`;
    roundRect(ctx, x - 3, y - 3, s + 6, s + 6, 10);
    ctx.fill();

    ctx.fillStyle = '#fde68a';
    roundRect(ctx, x + 8, y + 8, s - 16, s - 16, 8);
    ctx.fill();

    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#92400e';
    ctx.font = 'bold 20px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('👑', cx, cy - 4);
    ctx.font = '700 8px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('CENTRO', cx, cy + 16);
    return;
  }

  if (!isOwned) {
    // Unowned cozy blueprint cottage footprint
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, x + 18, y + 16, s - 36, s - 38, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Little roof ridge line
    ctx.beginPath();
    ctx.moveTo(x + 21, cy - 3);
    ctx.lineTo(x + s - 21, cy - 3);
    ctx.stroke();
    // Tiny garden tree
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(x + 12, y + 13, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(x + 11, y + 12, 2.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Drop shadow for owned buildings
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  const shadowOff = 2 + level * 0.6;
  roundRect(ctx, x + 10 + shadowOff, y + 10 + shadowOff, s - 20, s - 22, 6);
  ctx.fill();

  // Level-based architectural upgrades
  if (level === 1) {
    // Casa Básica: Cozy gabled cottage
    const bx = x + 14;
    const by = y + 16;
    const bw = s - 28;
    const bh = s - 32;
    ctx.fillStyle = isMine ? '#059669' : '#c2410c';
    roundRect(ctx, bx, by, bw, bh, 4);
    ctx.fill();
    // Gabled roof shading
    ctx.fillStyle = isMine ? '#34d399' : '#fb923c';
    ctx.beginPath();
    ctx.moveTo(bx + 2, by + 2);
    ctx.lineTo(bx + bw - 2, by + 2);
    ctx.lineTo(bx + bw - 2, cy);
    ctx.lineTo(bx + 2, cy);
    ctx.closePath();
    ctx.fill();
    // Ridge
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bx + 2, cy);
    ctx.lineTo(bx + bw - 2, cy);
    ctx.stroke();
    // Door mat
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(cx - 4, by + bh - 4, 8, 5);
  } else if (level === 2) {
    // Casa Renovada: Two-tone tiled house + driveway + hedge
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x + s - 20, y + s - 24, 10, 18); // driveway
    ctx.fillStyle = isMine ? '#0284c7' : accentColor;
    roundRect(ctx, x + 11, y + 13, s - 26, s - 28, 5);
    ctx.fill();
    // Highlight roof facet
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x + 13, y + 15, s - 30, (s - 32) / 2);
    // Chimney
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x + s - 24, y + 17, 6, 6);
    // Hedges
    ctx.fillStyle = '#15803d';
    ctx.fillRect(x + 8, y + s - 14, 16, 5);
  } else if (level === 3) {
    // Casa Moderna: Crisp white villa + turquoise pool
    // Patio deck
    ctx.fillStyle = '#92400e';
    roundRect(ctx, x + 8, y + s - 22, s - 16, 15, 3);
    ctx.fill();
    // Swimming pool
    ctx.fillStyle = '#06b6d4';
    roundRect(ctx, x + 12, y + s - 20, 22, 10, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(x + 15, y + s - 18, 9, 2);
    // Modern flat white roof
    ctx.fillStyle = '#f8fafc';
    roundRect(ctx, x + 10, y + 10, s - 20, s - 34, 4);
    ctx.fill();
    ctx.strokeStyle = isMine ? '#10b981' : accentColor;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Glass skylight
    ctx.fillStyle = '#38bdf8';
    roundRect(ctx, x + 18, y + 16, 18, 12, 2);
    ctx.fill();
  } else if (level === 4) {
    // Mansión: Grand U-shaped estate + courtyard fountain
    ctx.fillStyle = '#e2e8f0';
    roundRect(ctx, x + 8, y + 8, s - 16, s - 16, 7);
    ctx.fill();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Main roof wings
    ctx.fillStyle = isMine ? '#0f766e' : '#6d28d9';
    roundRect(ctx, x + 9, y + 9, s - 18, 18, 4);
    ctx.fill();
    roundRect(ctx, x + 9, y + 22, 14, 24, 3);
    ctx.fill();
    roundRect(ctx, x + s - 23, y + 22, 14, 24, 3);
    ctx.fill();
    // Courtyard fountain
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(cx, y + 40, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(cx, y + 40, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Level 5: Residencia de Lujo — Penthouse Palace with Golden Crown & Helipad
    const shimmer = 0.22 + 0.14 * Math.sin(time * 3 + x * 0.05);
    ctx.fillStyle = `rgba(250, 204, 21, ${shimmer})`;
    roundRect(ctx, x + 1, y + 1, s - 2, s - 2, 10);
    ctx.fill();

    // Base terrace
    ctx.fillStyle = '#1e293b';
    roundRect(ctx, x + 6, y + 6, s - 12, s - 12, 8);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Glass tower rooftop
    const grad = ctx.createLinearGradient(x + 10, y + 10, x + s - 10, y + s - 10);
    grad.addColorStop(0, isMine ? '#10b981' : accentColor);
    grad.addColorStop(1, '#fbbf24');
    ctx.fillStyle = grad;
    roundRect(ctx, x + 12, y + 12, s - 24, s - 24, 6);
    ctx.fill();

    // Helipad ring
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx - 8, cy - 4, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('H', cx - 8, cy - 4);

    // Rooftop infinity pool
    ctx.fillStyle = '#22d3ee';
    roundRect(ctx, cx + 6, cy - 12, 11, 20, 3);
    ctx.fill();
  }

  // Tenant active income badge (tiny pulsing dot)
  if (hasTenant) {
    const pulse = 0.8 + 0.2 * Math.sin(time * 4 + x);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(x + s - 9, y + 9, 5 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Level stars chip along bottom of plot
  if (s >= 48) {
    const starW = 8;
    const totalW = level * starW;
    const sx = cx - totalW / 2;
    ctx.fillStyle = 'rgba(11, 17, 32, 0.78)';
    roundRect(ctx, sx - pad, y + s - 14, totalW + pad * 2, 11, 5);
    ctx.fill();
    ctx.fillStyle = level >= 4 ? '#facc15' : '#fde68a';
    ctx.font = 'bold 8px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★'.repeat(level), cx, y + s - 8);
  }
}

const CityCanvas = forwardRef(function CityCanvas(
  {
    ownedMap,
    currentUserId,
    balance,
    selectedCoords,
    onSelectHouse,
    onCameraChange,
    onViewportChange,
    initialCenter,
    floatingTexts,
    interactive = true,
  },
  ref
) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const minimapRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  // Store latest props in refs so 60 FPS loop never restarts
  const stateRef = useRef({
    ownedMap,
    currentUserId,
    balance,
    selectedCoords,
    onSelectHouse,
    onCameraChange,
    onViewportChange,
    floatingTexts,
    interactive,
  });
  useEffect(() => {
    stateRef.current = {
      ownedMap,
      currentUserId,
      balance,
      selectedCoords,
      onSelectHouse,
      onCameraChange,
      onViewportChange,
      floatingTexts,
      interactive,
    };
  }, [ownedMap, currentUserId, balance, selectedCoords, onSelectHouse, onCameraChange, onViewportChange, floatingTexts, interactive]);

  // Camera state (world center coords + zoom)
  const centerWorld = plotToWorld(initialCenter?.x ?? CENTER_COORD, initialCenter?.y ?? CENTER_COORD);
  const camRef = useRef({
    x: centerWorld.x + PLOT_SIZE / 2,
    y: centerWorld.y + PLOT_SIZE / 2,
    zoom: 0.92,
    vx: 0,
    vy: 0,
    targetX: null,
    targetY: null,
    targetZoom: null,
  });

  // Ambient moving cars along avenues (lightweight decorative entities)
  const carsRef = useRef([]);
  useEffect(() => {
    const cars = [];
    const colors = ['#f8fafc', '#fbbf24', '#f43f5e', '#38bdf8', '#a78bfa', '#34d399'];
    for (let i = 0; i < 42; i++) {
      const horiz = i % 2 === 0;
      const roadIdx = 1 + (i % (TOTAL_BLOCKS - 1));
      const lanePos = OUTER_MARGIN + roadIdx * BLOCK_STRIDE - ROAD_WIDTH / 2;
      const dir = i % 4 < 2 ? 1 : -1;
      cars.push({
        horiz,
        lanePos: lanePos + (dir > 0 ? 4 : -4),
        pos: Math.random() * WORLD_SIZE,
        speed: (32 + Math.random() * 44) * dir,
        color: colors[i % colors.length],
        dir,
      });
    }
    carsRef.current = cars;
  }, []);

  // Expose imperative camera controls
  useImperativeHandle(ref, () => ({
    focusPlot(gx, gy, zoom = null) {
      const wp = plotToWorld(gx, gy);
      camRef.current.targetX = wp.x + PLOT_SIZE / 2;
      camRef.current.targetY = wp.y + PLOT_SIZE / 2;
      if (zoom !== null) camRef.current.targetZoom = Math.min(2.2, Math.max(0.14, zoom));
      camRef.current.vx = 0;
      camRef.current.vy = 0;
    },
    zoomBy(factor) {
      const next = Math.min(2.2, Math.max(0.12, camRef.current.zoom * factor));
      camRef.current.targetZoom = next;
    },
    getCameraPlot() {
      const p = worldToPlot(camRef.current.x, camRef.current.y);
      if (p) return p;
      const approxX = Math.max(0, Math.min(GRID_SIZE - 1, Math.round((camRef.current.x / WORLD_SIZE) * (GRID_SIZE - 1))));
      const approxY = Math.max(0, Math.min(GRID_SIZE - 1, Math.round((camRef.current.y / WORLD_SIZE) * (GRID_SIZE - 1))));
      return { x: approxX, y: approxY };
    },
  }));

  // Main 60 FPS Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    let rafId = 0;
    let lastTs = performance.now();
    let minimapTick = 0;
    let viewportTick = 0;
    let previousBounds = '';
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = container.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    };
    resize();
    window.addEventListener('resize', resize);

    const render = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const timeSec = now / 1000;
      const cam = camRef.current;
      const st = stateRef.current;

      // Smooth target transitions
      if (cam.targetX !== null && cam.targetY !== null) {
        const ease = 1 - Math.pow(0.001, dt);
        cam.x += (cam.targetX - cam.x) * ease;
        cam.y += (cam.targetY - cam.y) * ease;
        if (Math.hypot(cam.targetX - cam.x, cam.targetY - cam.y) < 1) {
          cam.x = cam.targetX;
          cam.y = cam.targetY;
          cam.targetX = null;
          cam.targetY = null;
        }
      } else {
        // Inertia
        cam.x += cam.vx * dt;
        cam.y += cam.vy * dt;
        const friction = Math.pow(0.04, dt);
        cam.vx *= friction;
        cam.vy *= friction;
        if (Math.abs(cam.vx) < 2) cam.vx = 0;
        if (Math.abs(cam.vy) < 2) cam.vy = 0;
      }

      if (cam.targetZoom !== null) {
        const zEase = 1 - Math.pow(0.001, dt);
        cam.zoom += (cam.targetZoom - cam.zoom) * zEase;
        if (Math.abs(cam.targetZoom - cam.zoom) < 0.002) {
          cam.zoom = cam.targetZoom;
          cam.targetZoom = null;
        }
      }

      // Clamp camera to world bounds
      cam.x = Math.max(0, Math.min(WORLD_SIZE, cam.x));
      cam.y = Math.max(0, Math.min(WORLD_SIZE, cam.y));

      const viewW = canvas.width / dpr;
      const viewH = canvas.height / dpr;
      const halfW = viewW / (2 * cam.zoom);
      const halfH = viewH / (2 * cam.zoom);
      const worldLeft = cam.x - halfW;
      const worldTop = cam.y - halfH;
      const worldRight = cam.x + halfW;
      const worldBottom = cam.y + halfH;

      viewportTick += 1;
      if (viewportTick % 12 === 0 && st.onViewportChange) {
        const toGrid = (value) => Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(((value - OUTER_MARGIN) / (WORLD_SIZE - OUTER_MARGIN * 2)) * GRID_SIZE)));
        const bounds = {
          min_x: Math.max(0, toGrid(worldLeft) - 3),
          max_x: Math.min(GRID_SIZE - 1, toGrid(worldRight) + 3),
          min_y: Math.max(0, toGrid(worldTop) - 3),
          max_y: Math.min(GRID_SIZE - 1, toGrid(worldBottom) + 3),
        };
        const boundsKey = `${bounds.min_x}:${bounds.max_x}:${bounds.min_y}:${bounds.max_y}`;
        if (boundsKey !== previousBounds) {
          previousBounds = boundsKey;
          st.onViewportChange(bounds);
        }
      }

      // Clear background
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#0d1526';
      ctx.fillRect(0, 0, viewW, viewH);

      // Apply world camera transform
      ctx.translate(viewW / 2, viewH / 2);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);

      // City island base & asphalt network
      ctx.fillStyle = '#1e293b';
      roundRect(ctx, 0, 0, WORLD_SIZE, WORLD_SIZE, 36);
      ctx.fill();

      // Subtle grass outer rim
      ctx.fillStyle = '#1a4731';
      roundRect(ctx, OUTER_MARGIN - 20, OUTER_MARGIN - 20, WORLD_SIZE - (OUTER_MARGIN - 20) * 2, WORLD_SIZE - (OUTER_MARGIN - 20) * 2, 22);
      ctx.fill();

      // FRUSTUM CULLING: compute visible block range
      const minBX = Math.max(0, Math.floor((worldLeft - OUTER_MARGIN) / BLOCK_STRIDE) - 1);
      const maxBX = Math.min(TOTAL_BLOCKS - 1, Math.floor((worldRight - OUTER_MARGIN) / BLOCK_STRIDE) + 1);
      const minBY = Math.max(0, Math.floor((worldTop - OUTER_MARGIN) / BLOCK_STRIDE) - 1);
      const maxBY = Math.min(TOTAL_BLOCKS - 1, Math.floor((worldBottom - OUTER_MARGIN) / BLOCK_STRIDE) + 1);

      // Draw paved streets only for visible range when zoomed in enough
      if (cam.zoom > 0.28) {
        ctx.fillStyle = '#334155';
        // Vertical roads
        for (let bx = minBX; bx <= maxBX + 1; bx++) {
          const rx = OUTER_MARGIN + bx * BLOCK_STRIDE - ROAD_WIDTH;
          if (bx > 0 && bx < TOTAL_BLOCKS) {
            ctx.fillRect(rx, Math.max(OUTER_MARGIN - 12, worldTop), ROAD_WIDTH, Math.min(WORLD_SIZE - OUTER_MARGIN + 12, worldBottom) - Math.max(OUTER_MARGIN - 12, worldTop));
            // Center dashed line
            if (cam.zoom > 0.45) {
              ctx.strokeStyle = 'rgba(250, 204, 21, 0.28)';
              ctx.lineWidth = 1.5;
              ctx.setLineDash([10, 12]);
              ctx.beginPath();
              ctx.moveTo(rx + ROAD_WIDTH / 2, Math.max(OUTER_MARGIN, worldTop));
              ctx.lineTo(rx + ROAD_WIDTH / 2, Math.min(WORLD_SIZE - OUTER_MARGIN, worldBottom));
              ctx.stroke();
              ctx.setLineDash([]);
            }
          }
        }
        // Horizontal roads
        for (let by = minBY; by <= maxBY + 1; by++) {
          const ry = OUTER_MARGIN + by * BLOCK_STRIDE - ROAD_WIDTH;
          if (by > 0 && by < TOTAL_BLOCKS) {
            ctx.fillRect(Math.max(OUTER_MARGIN - 12, worldLeft), ry, Math.min(WORLD_SIZE - OUTER_MARGIN + 12, worldRight) - Math.max(OUTER_MARGIN - 12, worldLeft), ROAD_WIDTH);
            if (cam.zoom > 0.45) {
              ctx.strokeStyle = 'rgba(250, 204, 21, 0.28)';
              ctx.lineWidth = 1.5;
              ctx.setLineDash([10, 12]);
              ctx.beginPath();
              ctx.moveTo(Math.max(OUTER_MARGIN, worldLeft), ry + ROAD_WIDTH / 2);
              ctx.lineTo(Math.min(WORLD_SIZE - OUTER_MARGIN, worldRight), ry + ROAD_WIDTH / 2);
              ctx.stroke();
              ctx.setLineDash([]);
            }
          }
        }
      }

      const lodDetailed = cam.zoom >= 0.42;
      const showPrices = cam.zoom >= 0.72;
      const showOwners = cam.zoom >= 0.62;
      const ownedMapCur = st.ownedMap;
      const myId = st.currentUserId;
      const sel = st.selectedCoords;

      // Render visible city blocks and plots (Frustum Culled!)
      for (let by = minBY; by <= maxBY; by++) {
        for (let bx = minBX; bx <= maxBX; bx++) {
          const blockX = OUTER_MARGIN + bx * BLOCK_STRIDE;
          const blockY = OUTER_MARGIN + by * BLOCK_STRIDE;

          // Sidewalk base for the block
          if (lodDetailed) {
            ctx.fillStyle = '#475569';
            roundRect(ctx, blockX - 3, blockY - 3, BLOCK_SPAN + 6, BLOCK_SPAN + 6, 8);
            ctx.fill();
          }

          for (let ly = 0; ly < BLOCK_COUNT; ly++) {
            const gy = by * BLOCK_COUNT + ly;
            const py = blockY + ly * PLOT_STEP;
            if (py + PLOT_SIZE < worldTop || py > worldBottom) continue;

            for (let lx = 0; lx < BLOCK_COUNT; lx++) {
              const gx = bx * BLOCK_COUNT + lx;
              const px = blockX + lx * PLOT_STEP;
              if (px + PLOT_SIZE < worldLeft || px > worldRight) continue;

              const id = houseIdFromCoords(gx, gy);
              const owned = ownedMapCur.get(id);
              const ring = calcRing(gx, gy);
              const isCenter = gx === CENTER_COORD && gy === CENTER_COORD;
              const isMine = Boolean(owned && myId && owned.owner_id === myId);
              const isSelected = Boolean(sel && sel.x === gx && sel.y === gy);
              const basePrice = owned ? Number(owned.base_price) : calcBasePrice(gx, gy);
              const affordable = !owned && st.balance >= basePrice;

              // Plot grass / ground fill
              if (owned) {
                ctx.fillStyle = isMine ? '#064e3b' : '#2e223d';
              } else {
                ctx.fillStyle = zoneGroundColor(ring);
              }
              roundRect(ctx, px, py, PLOT_SIZE, PLOT_SIZE, lodDetailed ? 7 : 3);
              ctx.fill();

              // Fast LOD when zoomed far out
              if (!lodDetailed) {
                if (owned) {
                  ctx.fillStyle = isMine ? '#34d399' : (owned.owner_color || '#fb7185');
                  roundRect(ctx, px + 6, py + 6, PLOT_SIZE - 12, PLOT_SIZE - 12, 4);
                  ctx.fill();
                } else if (isCenter) {
                  ctx.fillStyle = '#facc15';
                  roundRect(ctx, px + 4, py + 4, PLOT_SIZE - 8, PLOT_SIZE - 8, 4);
                  ctx.fill();
                } else if (affordable && st.currentUserId) {
                  ctx.strokeStyle = 'rgba(52, 211, 153, 0.32)';
                  ctx.lineWidth = 3;
                  ctx.stroke();
                }
                if (isSelected) {
                  ctx.strokeStyle = '#ffffff';
                  ctx.lineWidth = 8;
                  roundRect(ctx, px - 2, py - 2, PLOT_SIZE + 4, PLOT_SIZE + 4, 6);
                  ctx.stroke();
                }
                continue;
              }

              // Border cue: mine (emerald/cyan), rival (owner color), center (gold), affordable (soft emerald)
              if (isMine) {
                ctx.strokeStyle = '#34d399';
                ctx.lineWidth = 2.8;
                ctx.stroke();
              } else if (owned) {
                ctx.strokeStyle = owned.owner_color || '#fb7185';
                ctx.lineWidth = 2.4;
                ctx.stroke();
              } else if (isCenter) {
                ctx.strokeStyle = '#facc15';
                ctx.lineWidth = 3;
                ctx.stroke();
              } else if (affordable && myId) {
                ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
                ctx.lineWidth = 1.6;
                ctx.stroke();
              }

              // Draw building architecture
              drawHouseArchitecture(
                ctx,
                px,
                py,
                PLOT_SIZE,
                owned ? owned.level : 1,
                owned?.owner_color || '#f43f5e',
                Boolean(owned),
                isMine,
                Boolean(owned && Number(owned.rent_per_min) > 0),
                isCenter,
                timeSec
              );

              // Label chips
              if (!owned && showPrices && !isCenter) {
                ctx.fillStyle = affordable ? 'rgba(6, 78, 59, 0.82)' : 'rgba(15, 23, 42, 0.7)';
                roundRect(ctx, px + 10, py + PLOT_SIZE - 17, PLOT_SIZE - 20, 13, 4);
                ctx.fill();
                ctx.fillStyle = affordable ? '#6ee7b7' : '#e2e8f0';
                ctx.font = '700 8.5px "JetBrains Mono", monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(formatMoney(basePrice, true), px + PLOT_SIZE / 2, py + PLOT_SIZE - 10);
              } else if (owned && showOwners) {
                const tag = isMine ? 'TÚ' : (owned.owner_username || '?').slice(0, 7);
                ctx.fillStyle = isMine ? 'rgba(16, 185, 129, 0.92)' : 'rgba(15, 23, 42, 0.86)';
                roundRect(ctx, px + 6, py + 4, isMine ? 22 : Math.min(PLOT_SIZE - 12, tag.length * 5.8 + 10), 12, 4);
                ctx.fill();
                ctx.fillStyle = isMine ? '#052e16' : '#f8fafc';
                ctx.font = '800 7.5px "Plus Jakarta Sans", sans-serif';
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillText(tag, px + 10, py + 10);
              }

              // Selection highlight ring
              if (isSelected) {
                const p = 0.75 + 0.25 * Math.sin(timeSec * 6);
                ctx.strokeStyle = `rgba(255, 255, 255, ${p})`;
                ctx.lineWidth = 3.5;
                roundRect(ctx, px - 3, py - 3, PLOT_SIZE + 6, PLOT_SIZE + 6, 9);
                ctx.stroke();
              }
            }
          }
        }
      }

      // Draw decorative moving cars on visible avenues
      if (cam.zoom > 0.35) {
        const cars = carsRef.current;
        for (let i = 0; i < cars.length; i++) {
          const car = cars[i];
          car.pos += car.speed * dt;
          if (car.pos > WORLD_SIZE) car.pos = 0;
          if (car.pos < 0) car.pos = WORLD_SIZE;
          const cx = car.horiz ? car.pos : car.lanePos;
          const cy = car.horiz ? car.lanePos : car.pos;
          if (cx < worldLeft - 20 || cx > worldRight + 20 || cy < worldTop - 20 || cy > worldBottom + 20) {
            continue;
          }
          ctx.fillStyle = car.color;
          if (car.horiz) {
            roundRect(ctx, cx - 6, cy - 3, 12, 6, 2);
          } else {
            roundRect(ctx, cx - 3, cy - 6, 6, 12, 2);
          }
          ctx.fill();
        }
      }

      // Draw floating cash/feedback texts in world space
      const floats = st.floatingTexts || [];
      for (let i = 0; i < floats.length; i++) {
        const ft = floats[i];
        const age = (Date.now() - ft.createdAt) / 1000;
        if (age > 2.2) continue;
        const alpha = Math.max(0, 1 - age / 2.2);
        const wp = plotToWorld(ft.x, ft.y);
        ctx.globalAlpha = alpha;
        ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.strokeText(ft.text, wp.x + PLOT_SIZE / 2, wp.y - 6 - age * 38);
        ctx.fillStyle = ft.color || '#34d399';
        ctx.fillText(ft.text, wp.x + PLOT_SIZE / 2, wp.y - 6 - age * 38);
        ctx.globalAlpha = 1;
      }

      ctx.restore();

      // Update minimap at ~10 Hz (zero CPU waste)
      minimapTick++;
      if (minimapTick % 6 === 0 && minimapRef.current) {
        drawMinimap(minimapRef.current, cam, viewW, viewH, ownedMapCur, myId);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  // Pointer & Touch controls (pan + pinch-to-zoom + wheel zoom + click/tap)
  const gestureRef = useRef({
    pointers: new Map(),
    isDown: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    movedDist: 0,
    pinchStartDist: 0,
    pinchStartZoom: 1,
  });

  const handlePointerDown = (e) => {
    if (!stateRef.current.interactive) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const g = gestureRef.current;
    g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (g.pointers.size === 1) {
      g.isDown = true;
      g.startX = e.clientX;
      g.startY = e.clientY;
      g.lastX = e.clientX;
      g.lastY = e.clientY;
      g.lastTime = performance.now();
      g.movedDist = 0;
      camRef.current.targetX = null;
      camRef.current.targetY = null;
      camRef.current.vx = 0;
      camRef.current.vy = 0;
      setDragging(true);
    } else if (g.pointers.size === 2) {
      const pts = Array.from(g.pointers.values());
      g.pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      g.pinchStartZoom = camRef.current.zoom;
      g.movedDist = 999; // prevent tap selection after pinch
    }
  };

  const handlePointerMove = (e) => {
    const g = gestureRef.current;
    if (!g.pointers.has(e.pointerId)) return;
    g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (g.pointers.size === 2) {
      const pts = Array.from(g.pointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (g.pinchStartDist > 0) {
        const nextZoom = Math.min(2.2, Math.max(0.12, g.pinchStartZoom * (dist / g.pinchStartDist)));
        camRef.current.zoom = nextZoom;
        camRef.current.targetZoom = null;
      }
      return;
    }

    if (!g.isDown) return;
    const dx = e.clientX - g.lastX;
    const dy = e.clientY - g.lastY;
    const now = performance.now();
    const dt = Math.max(0.008, (now - g.lastTime) / 1000);
    g.movedDist += Math.hypot(dx, dy);
    g.lastX = e.clientX;
    g.lastY = e.clientY;
    g.lastTime = now;

    const cam = camRef.current;
    cam.x -= dx / cam.zoom;
    cam.y -= dy / cam.zoom;
    cam.vx = (-dx / cam.zoom) / dt * 0.45;
    cam.vy = (-dy / cam.zoom) / dt * 0.45;
  };

  const handlePointerUp = (e) => {
    const g = gestureRef.current;
    if (!g.pointers.has(e.pointerId)) return;
    const wasSingleTap = g.pointers.size === 1 && g.movedDist < 8;
    g.pointers.delete(e.pointerId);

    if (g.pointers.size === 0) {
      g.isDown = false;
      setDragging(false);
      if (wasSingleTap && stateRef.current.interactive) {
        const rect = canvasRef.current.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const cam = camRef.current;
        const wx = cam.x + (sx - rect.width / 2) / cam.zoom;
        const wy = cam.y + (sy - rect.height / 2) / cam.zoom;
        const plot = worldToPlot(wx, wy);
        if (plot) {
          stateRef.current.onSelectHouse?.(plot.x, plot.y);
        }
      } else {
        const p = worldToPlot(camRef.current.x, camRef.current.y) || {
          x: Math.max(0, Math.min(GRID_SIZE - 1, Math.round((camRef.current.x / WORLD_SIZE) * (GRID_SIZE - 1)))),
          y: Math.max(0, Math.min(GRID_SIZE - 1, Math.round((camRef.current.y / WORLD_SIZE) * (GRID_SIZE - 1)))),
        };
        stateRef.current.onCameraChange?.(p.x, p.y);
      }
    }
  };

  const handleWheel = (e) => {
    if (!stateRef.current.interactive) return;
    e.preventDefault();
    const rect = canvasRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const cam = camRef.current;
    cam.targetZoom = null;

    const wxBefore = cam.x + (mx - rect.width / 2) / cam.zoom;
    const wyBefore = cam.y + (my - rect.height / 2) / cam.zoom;

    const factor = e.deltaY < 0 ? 1.14 : 0.88;
    cam.zoom = Math.min(2.2, Math.max(0.12, cam.zoom * factor));

    const wxAfter = cam.x + (mx - rect.width / 2) / cam.zoom;
    const wyAfter = cam.y + (my - rect.height / 2) / cam.zoom;
    cam.x += wxBefore - wxAfter;
    cam.y += wyBefore - wyAfter;
  };

  // Minimap click-to-jump
  const handleMinimapClick = (e) => {
    const rect = minimapRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    camRef.current.targetX = Math.max(0, Math.min(WORLD_SIZE, nx * WORLD_SIZE));
    camRef.current.targetY = Math.max(0, Math.min(WORLD_SIZE, ny * WORLD_SIZE));
    camRef.current.vx = 0;
    camRef.current.vy = 0;
  };

  return (
    <>
      <div
        ref={containerRef}
        className={`city-canvas-wrap ${dragging ? 'is-dragging' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
      >
        <canvas ref={canvasRef} className="city-canvas" />
      </div>

      {interactive && (
        <div className="minimap-wrap" onClick={handleMinimapClick} title="Toca para viajar rápido">
          <canvas ref={minimapRef} width={120} height={120} className="minimap-canvas" />
          <span className="minimap-label">200×200 · VIP</span>
        </div>
      )}
    </>
  );
});

function drawMinimap(canvas, cam, viewW, viewH, ownedMap, myId) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h);

  // Subtle distance ring gradient
  const grad = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w * 0.65);
  grad.addColorStop(0, '#a16207');
  grad.addColorStop(0.28, '#3f6212');
  grad.addColorStop(0.6, '#166534');
  grad.addColorStop(1, '#14532d');
  ctx.fillStyle = grad;
  ctx.fillRect(2, 2, w - 4, h - 4);

  // Center landmark dot
  ctx.fillStyle = '#facc15';
  ctx.fillRect(w / 2 - 2, h / 2 - 2, 4, 4);

  // Owned houses
  ownedMap.forEach((house) => {
    const px = 2 + (house.x / GRID_SIZE) * (w - 4);
    const py = 2 + (house.y / GRID_SIZE) * (h - 4);
    ctx.fillStyle = myId && house.owner_id === myId ? '#34d399' : (house.owner_color || '#fb7185');
    ctx.fillRect(px - 1.2, py - 1.2, 2.8, 2.8);
  });

  // Viewport rectangle
  const vw = (viewW / cam.zoom / WORLD_SIZE) * w;
  const vh = (viewH / cam.zoom / WORLD_SIZE) * h;
  const vx = (cam.x / WORLD_SIZE) * w - vw / 2;
  const vy = (cam.y / WORLD_SIZE) * h - vh / 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(vx, vy, vw, vh);
}

export default CityCanvas;

