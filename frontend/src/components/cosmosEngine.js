// src/components/cosmosEngine.js
// Motor do fundo cósmico (canvas puro, sem dependências).
// Otimizado para 60 FPS constantes no scroll e composição limpa em telas < 768px.

const TAU = Math.PI * 2;
const rand = (min, max) => min + Math.random() * (max - min);
const clamp01 = (value) => Math.min(1, Math.max(0, value));

const PALETTE = [
  [0.0, [255, 244, 250]],
  [0.25, [255, 150, 215]],
  [0.55, [170, 100, 255]],
  [1.0, [70, 135, 255]],
];

const colorAt = (u) => {
  for (let i = 1; i < PALETTE.length; i++) {
    if (u <= PALETTE[i][0]) {
      const [u0, c0] = PALETTE[i - 1];
      const [u1, c1] = PALETTE[i];
      const factor = (u - u0) / (u1 - u0);
      return c0.map((channel, idx) => Math.round(channel + (c1[idx] - channel) * factor));
    }
  }
  return PALETTE[PALETTE.length - 1][1];
};

export function createCosmos({
  canvas,
  aurora,
  width: W,
  height: H,
  dpr = 1,
  makeCanvas,
  mobileMode = 'balanced', // 'balanced' (galáxia embaixo + planeta) | 'minimal' (só aurora e estrelas)
  hole = { x: 0.88, y: 0.82 },
  galaxy = { x: 0.84, y: 0.17 },
  companion = { x: 0.29, y: 0.47 },
  quasar = { x: 0.12, y: 0.2 },
  planet = { x: 0.16, y: 0.74 },
}) {
  const createOffscreen =
    makeCanvas ||
    ((w, h) => {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w));
      c.height = Math.max(1, Math.round(h));
      return c;
    });

  const isMobile = W < 768;
  const isPortrait = H > W;
  const area = Math.max(0.45, (W * H) / (1280 * 720));
  const unit = Math.min(W, H);

  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });

  const auroraScale = isMobile ? 9 : 11;
  const lw = Math.max(32, Math.ceil(W / auroraScale));
  const lh = Math.max(32, Math.ceil(H / auroraScale));
  aurora.width = lw;
  aurora.height = lh;
  const actx = aurora.getContext('2d', { alpha: false });

  // ---------- Sprites reutilizáveis ----------
  const makeDot = (rgb) => {
    const c = createOffscreen(32, 32);
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.2, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.9)`);
    gr.addColorStop(0.55, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.22)`);
    gr.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, 32, 32);
    return c;
  };

  const makeCrossFlare = () => {
    const size = 128;
    const half = size / 2;
    const c = createOffscreen(size, size);
    const g = c.getContext('2d');

    const drawRay = (horizontal, lengthFactor, alpha) => {
      const len = half * lengthFactor;
      const grad = horizontal
        ? g.createLinearGradient(half - len, half, half + len, half)
        : g.createLinearGradient(half, half - len, half, half + len);
      grad.addColorStop(0, 'rgba(200,175,255,0)');
      grad.addColorStop(0.5, `rgba(255,250,255,${alpha})`);
      grad.addColorStop(1, 'rgba(200,175,255,0)');
      g.strokeStyle = grad;
      g.lineWidth = 2.2;
      g.beginPath();
      if (horizontal) {
        g.moveTo(half - len, half);
        g.lineTo(half + len, half);
      } else {
        g.moveTo(half, half - len);
        g.lineTo(half, half + len);
      }
      g.stroke();
    };

    drawRay(true, 1.0, 0.95);
    drawRay(false, 0.82, 0.8);
    return c;
  };

  const BUCKETS = 14;
  const ramp = Array.from({ length: BUCKETS }, (_, i) => makeDot(colorAt(i / (BUCKETS - 1))));
  const dotWhite = makeDot([235, 225, 255]);
  const dotPink = makeDot([255, 150, 215]);
  const dotBlue = makeDot([130, 175, 255]);
  const dotViolet = makeDot([175, 120, 255]);
  const dotCyan = makeDot([110, 200, 255]);
  const dotGold = makeDot([255, 215, 150]);
  const crossFlareSprite = makeCrossFlare();

  // ---------- 1) AURORA ESPACIAL ROXA ----------
  // Fundo base roxo cósmico profundo para nunca ficar preto chapado no mobile
  const auroraBaseGrad = actx.createLinearGradient(0, 0, 0, lh);
  auroraBaseGrad.addColorStop(0, '#0c061c');
  auroraBaseGrad.addColorStop(0.35, '#160b30');
  auroraBaseGrad.addColorStop(0.7, '#130929');
  auroraBaseGrad.addColorStop(1, '#090516');

  const auroraGlowGrad = actx.createRadialGradient(
    lw * 0.5,
    lh * 0.45,
    0,
    lw * 0.5,
    lh * 0.45,
    Math.max(lw, lh) * 0.75
  );
  auroraGlowGrad.addColorStop(0, 'rgba(135, 65, 235, 0.34)');
  auroraGlowGrad.addColorStop(0.55, 'rgba(85, 45, 165, 0.16)');
  auroraGlowGrad.addColorStop(1, 'rgba(12, 6, 28, 0)');

  // No mobile/retrato, aumentamos a altura e espaçamento vertical das cortinas
  // para preencher toda a tela sem espremer as ondas horizontais.
  const ribbonConfigs = isMobile || isPortrait
    ? [
        { rgb: [155, 85, 255], base: 0.32, amp: 0.06, f1: 1.0, s1: 0.02, f2: 2.2, s2: -0.03, h: 0.46, a: 0.36 },
        { rgb: [245, 95, 195], base: 0.56, amp: 0.06, f1: 0.9, s1: -0.016, f2: 2.0, s2: 0.025, h: 0.42, a: 0.25 },
        { rgb: [85, 130, 255], base: 0.80, amp: 0.07, f1: 1.2, s1: 0.015, f2: 2.5, s2: -0.022, h: 0.44, a: 0.28 },
      ]
    : [
        { rgb: [150, 80, 255], base: 0.30, amp: 0.07, f1: 1.6, s1: 0.02, f2: 4.1, s2: -0.032, h: 0.28, a: 0.32 },
        { rgb: [255, 90, 190], base: 0.45, amp: 0.06, f1: 1.2, s1: -0.016, f2: 3.4, s2: 0.026, h: 0.22, a: 0.22 },
        { rgb: [70, 140, 255], base: 0.60, amp: 0.08, f1: 2.1, s1: 0.014, f2: 5.0, s2: -0.024, h: 0.24, a: 0.26 },
      ];

  const ribbons = ribbonConfigs.map((ribbon, index) => {
    const c = createOffscreen(2, 64);
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, `rgba(${ribbon.rgb},0)`);
    gr.addColorStop(0.55, `rgba(${ribbon.rgb},0.55)`);
    gr.addColorStop(0.88, `rgba(${ribbon.rgb},0.95)`);
    gr.addColorStop(1, `rgba(${ribbon.rgb},0.12)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, 2, 64);
    return { ...ribbon, index, sprite: c };
  });

  const edgePower = isMobile ? 0.22 : 0.55;
  const rayFreqA = isMobile ? 14 : 36;
  const rayFreqB = isMobile ? 7 : 16;

  const drawAurora = (t) => {
    actx.globalCompositeOperation = 'source-over';
    actx.globalAlpha = 1;
    actx.fillStyle = auroraBaseGrad;
    actx.fillRect(0, 0, lw, lh);

    actx.fillStyle = auroraGlowGrad;
    actx.fillRect(0, 0, lw, lh);

    actx.globalCompositeOperation = 'lighter';
    for (const r of ribbons) {
      for (let x = 0; x < lw; x++) {
        const u = x / lw;
        const wave =
          Math.sin(u * r.f1 * TAU + t * r.s1 * TAU) * r.amp +
          Math.sin(u * r.f2 * TAU + t * r.s2 * TAU) * r.amp * 0.45;
        const ray =
          0.55 +
          0.45 *
            Math.sin(u * rayFreqA + t * 0.7 + r.index) *
            Math.sin(u * rayFreqB - t * 0.4 + r.index * 2);
        const y = (r.base + wave) * lh;
        const height = r.h * lh * (0.75 + 0.45 * ray);
        const edge = Math.pow(Math.max(0, Math.sin(Math.PI * u)), edgePower);
        actx.globalAlpha = r.a * (0.45 + 0.55 * ray) * (0.82 + 0.18 * Math.sin(t * 0.25 + r.index)) * edge;
        actx.drawImage(r.sprite, x, y - height, 1.8, height);
      }
    }
    actx.globalAlpha = 1;
    actx.globalCompositeOperation = 'source-over';
  };

  // ---------- 2) ESTRELAS ----------
  const starLayer = createOffscreen(Math.round(W * dpr), Math.round(H * dpr));
  {
    const g = starLayer.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const starCount = Math.round((isMobile ? 130 : 210) * area);
    for (let i = 0; i < starCount; i++) {
      const r = Math.random() < 0.88 ? rand(0.35, 0.9) : rand(0.9, 1.45);
      const tint = Math.random();
      g.fillStyle =
        tint < 0.7
          ? `rgba(240,235,255,${rand(0.25, 0.8)})`
          : tint < 0.88
            ? `rgba(170,200,255,${rand(0.3, 0.8)})`
            : `rgba(255,190,230,${rand(0.3, 0.7)})`;
      g.beginPath();
      g.arc(rand(0, W), rand(0, H), r, 0, TAU);
      g.fill();
    }
  }

  const twinkles = Array.from({ length: Math.round((isMobile ? 28 : 45) * area) }, () => ({
    x: rand(0, W),
    y: rand(0, H),
    s: rand(2.6, 5.6),
    spr: [dotWhite, dotWhite, dotBlue, dotPink][Math.floor(Math.random() * 4)],
    sp: rand(0.6, 2.2),
    ph: rand(0, TAU),
    a: rand(0.35, 0.88),
  }));

  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;
  const showBodies = !isMobile || mobileMode !== 'minimal';

  // ---------- 3) GALÁXIA ESPIRAL (Desktop: topo direito | Mobile: lateral inferior esquerda, longe do título) ----------
  let drawMainGalaxy = null;
  if (showBodies) {
    const makeGalaxy = (R, { arms = 2, wind = 3.0, stars = 2200 } = {}) => {
      const size = Math.ceil(R * 2.4);
      const c = createOffscreen(size, size);
      const g = c.getContext('2d');
      const m = size / 2;
      const bucket = (u) => ramp[Math.min(BUCKETS - 1, Math.floor(clamp01(u) * (BUCKETS - 1)))];
      const armPoint = (a, u, off = 0) => {
        const r = u * R;
        const th = (a / arms) * TAU + wind * Math.log(1 + r / (R * 0.14)) + off;
        return [m + Math.cos(th) * r, m + Math.sin(th) * r];
      };
      g.globalCompositeOperation = 'lighter';

      const haloGrad = g.createRadialGradient(m, m, 0, m, m, R * 1.15);
      haloGrad.addColorStop(0, 'rgba(190,120,255,0.34)');
      haloGrad.addColorStop(0.45, 'rgba(120,100,255,0.16)');
      haloGrad.addColorStop(1, 'rgba(80,120,255,0)');
      g.fillStyle = haloGrad;
      g.fillRect(0, 0, size, size);

      for (let a = 0; a < arms; a++) {
        for (let k = 0; k < 180; k++) {
          const u = 0.05 + (0.95 * k) / 180;
          const [x, y] = armPoint(a, u);
          const sz = R * (0.36 - 0.2 * u);
          const fade = clamp01((u - 0.05) / 0.3);
          g.globalAlpha = 0.17 * (1 - u * 0.5) * fade;
          g.drawImage(bucket(u * 0.95), x - sz / 2, y - sz / 2, sz, sz);
          const wide = R * (0.62 - 0.3 * u);
          g.globalAlpha = 0.045 * (1 - u * 0.4) * fade;
          g.drawImage(bucket(u * 0.9), x - wide / 2, y - wide / 2, wide, wide);
        }
      }

      for (let i = 0; i < stars; i++) {
        const u = Math.pow(Math.random(), 0.75);
        const [x0, y0] = armPoint(i % arms, u, rand(-1, 1) * 0.3 * (1 - u * 0.45));
        const spread = R * 0.055 * (0.6 + u);
        const sz = rand(1.3, 3.2);
        g.globalAlpha = rand(0.3, 0.9) * (1 - u * 0.35) * (0.25 + 0.75 * clamp01(u / 0.3));
        g.drawImage(
          Math.random() < 0.18 ? dotBlue : bucket(u * 0.9),
          x0 + gauss() * spread - sz / 2,
          y0 + gauss() * spread - sz / 2,
          sz,
          sz
        );
      }

      for (let i = 0; i < 38; i++) {
        const [x, y] = armPoint(i % arms, rand(0.25, 0.95), rand(-0.05, 0.05));
        const sz = rand(6, 13);
        g.globalAlpha = rand(0.6, 1);
        g.drawImage(dotPink, x - sz / 2, y - sz / 2, sz, sz);
      }

      const bulge = g.createRadialGradient(m, m, 0, m, m, R * 0.42);
      bulge.addColorStop(0, 'rgba(255,236,218,0.6)');
      bulge.addColorStop(0.22, 'rgba(255,190,212,0.38)');
      bulge.addColorStop(0.6, 'rgba(255,150,205,0.18)');
      bulge.addColorStop(1, 'rgba(170,110,255,0)');
      g.globalAlpha = 1;
      g.fillStyle = bulge;
      g.fillRect(0, 0, size, size);

      return { sprite: c, size };
    };

    // No mobile, desloca a galáxia para baixo na esquerda (y: 0.62) para não misturar com o título AURORA
    const galaxyPos = isMobile ? { x: 0.14, y: 0.62 } : galaxy;
    const gR = unit * (isMobile ? 0.18 : 0.19);
    const galMain = makeGalaxy(gR, { arms: 2, wind: 3.1, stars: isMobile ? 1200 : 2800 });
    const gx = W * galaxyPos.x;
    const gy = H * galaxyPos.y;
    const galAlpha = isMobile ? 0.76 : 0.95;

    drawMainGalaxy = (t) => {
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(-0.4);
      ctx.scale(1, 0.6);
      ctx.rotate(t * 0.022);
      ctx.globalAlpha = galAlpha;
      ctx.drawImage(galMain.sprite, -galMain.size / 2, -galMain.size / 2);
      ctx.restore();
    };
  }

  // ---------- 4) PLANETA ANELADO (Desktop: canto inferior esquerdo | Mobile: canto inferior direito como contrapeso) ----------
  let drawPlanet = null;
  if (showBodies) {
    const hash2 = (x, y, sd) => {
      let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(sd, 1274126177);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
    };
    const vnoise = (x, y, sd) => {
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      const xf = x - xi;
      const yf = y - yi;
      const u = xf * xf * (3 - 2 * xf);
      const v = yf * yf * (3 - 2 * yf);
      const a = hash2(xi, yi, sd);
      const b = hash2(xi + 1, yi, sd);
      const c = hash2(xi, yi + 1, sd);
      const d = hash2(xi + 1, yi + 1, sd);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
    const fbm = (x, y, sd) =>
      0.55 * vnoise(x, y, sd) + 0.28 * vnoise(x * 2.1, y * 2.1, sd + 1) + 0.17 * vnoise(x * 4.3, y * 4.3, sd + 2);
    const mix = (c0, c1, f) => [
      c0[0] + (c1[0] - c0[0]) * f,
      c0[1] + (c1[1] - c0[1]) * f,
      c0[2] + (c1[2] - c0[2]) * f,
    ];

    const planetPos = isMobile ? { x: 0.88, y: 0.86 } : planet;
    const pr = unit * (isMobile ? 0.068 : 0.07);
    const pcx = W * planetPos.x;
    const pcy = H * planetPos.y;
    const tiltP = 0.3;
    const phiP = -0.3;
    const cP = Math.cos(phiP);
    const sP = Math.sin(phiP);
    const LIGHT = (() => {
      const v = [-0.55, -0.6, 0.58];
      const n = Math.hypot(...v);
      return v.map((comp) => comp / n);
    })();
    const pSeed = Math.floor(Math.random() * 1000);

    const makeSphere = (radius, pixelColor) => {
      const size = Math.ceil(radius * 2.7);
      const c = createOffscreen(size, size);
      const g = c.getContext('2d');
      const m = size / 2;
      const img = new Uint8ClampedArray(size * size * 4);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dx = (x + 0.5 - m) / radius;
          const dy = (y + 0.5 - m) / radius;
          const rr = Math.hypot(dx, dy);
          const edge = clamp01((1 - rr) * radius * 0.8);
          if (edge <= 0) continue;
          const nz = Math.sqrt(Math.max(0, 1 - rr * rr));
          const diffuse = Math.max(0, dx * LIGHT[0] + dy * LIGHT[1] + nz * LIGHT[2]);
          const [r0, g0, b0] = pixelColor(dx, dy, nz);
          const lum = 0.1 + 0.95 * Math.pow(diffuse, 0.9);
          const fres = Math.pow(1 - nz, 2.2) * (0.35 + 0.65 * diffuse);
          const idx = (y * size + x) * 4;
          img[idx] = Math.min(255, r0 * lum + 130 * fres);
          img[idx + 1] = Math.min(255, g0 * lum + 110 * fres);
          img[idx + 2] = Math.min(255, b0 * lum + 255 * fres);
          img[idx + 3] = 255 * edge;
        }
      }
      g.putImageData(new ImageData(img, size, size), 0, 0);
      return { sprite: c, size };
    };

    const BAND = [
      [255, 218, 232],
      [240, 142, 205],
      [158, 104, 235],
      [78, 96, 205],
      [50, 34, 118],
    ];
    const bandColor = (t) => {
      const k = clamp01(t) * (BAND.length - 1);
      const i = Math.min(BAND.length - 2, Math.floor(k));
      return mix(BAND[i], BAND[i + 1], k - i);
    };
    const planetSphere = makeSphere(pr, (dx, dy, nz) => {
      const lat = dy;
      const warp = (fbm(dx * 3 + 5, dy * 9, pSeed) - 0.5) * 0.22;
      const band = 0.5 + 0.5 * Math.sin((lat + warp) * 9 + 1.4 * Math.sin(lat * 3.1));
      const t = clamp01(0.18 + 0.62 * band + 0.22 * Math.abs(lat) - 0.12 * nz * 0.2);
      const storm = Math.max(0, 1 - Math.hypot(dx - 0.28, dy - 0.32) / 0.2);
      return mix(bandColor(t), [255, 235, 245], storm * 0.5);
    });
    const moonSphereA = makeSphere(pr * 0.2, (dx, dy) => {
      const n = fbm(dx * 5 + 1, dy * 5 + 2, pSeed + 3);
      const crater =
        Math.max(0, 1 - Math.hypot(dx - 0.25, dy + 0.15) / 0.3) * 0.5 +
        Math.max(0, 1 - Math.hypot(dx + 0.3, dy - 0.3) / 0.22) * 0.4;
      const k = 0.75 + 0.5 * n - crater * 0.55;
      return [215 * k, 190 * k, 205 * k];
    });
    const moonSphereB = makeSphere(pr * 0.14, (dx, dy) => {
      const n = fbm(dx * 6 + 8, dy * 6 + 4, pSeed + 7);
      const k = 0.7 + 0.6 * n;
      return [150 * k, 175 * k, 230 * k];
    });

    const rockScale = isMobile ? 0.55 : 1;
    const ringLayers = [
      { a: 1.25, b: 1.5, n: Math.round(22 * rockScale), rgb: [255, 160, 205], size: [1.5, 2.8], al: [0.45, 0.85], band: 0.15 },
      { a: 1.6, b: 2.05, n: Math.round(52 * rockScale), rgb: [255, 232, 240], size: [1.5, 3.0], al: [0.55, 1], band: 0.24 },
      { a: 2.15, b: 2.42, n: Math.round(30 * rockScale), rgb: [175, 115, 255], size: [1.5, 2.8], al: [0.5, 1], band: 0.18 },
      { a: 2.55, b: 2.85, n: Math.round(26 * rockScale), rgb: [110, 195, 255], size: [1.5, 2.7], al: [0.45, 0.95], band: 0.14 },
      { a: 3.0, b: 3.1, n: Math.round(12 * rockScale), rgb: [230, 210, 255], size: [1.9, 3.6], al: [0.45, 0.9], band: 0.09 },
    ];

    const ringTexSize = Math.ceil(pr * 6.6);
    const ringTexHalf = ringTexSize / 2;
    const ringDiskSprite = createOffscreen(ringTexSize, ringTexSize);
    {
      const rg = ringDiskSprite.getContext('2d');
      rg.globalCompositeOperation = 'lighter';
      ringLayers.forEach((layer) => {
        const spr = makeDot(layer.rgb);
        const bakeCount = Math.max(40, layer.n * 14);
        for (let i = 0; i < bakeCount; i++) {
          const rr = pr * (layer.a + (layer.b - layer.a) * Math.random());
          const ang = rand(0, TAU);
          const sz = rand(layer.size[0], layer.size[1]);
          rg.globalAlpha = rand(layer.al[0], layer.al[1]) * 0.55;
          rg.drawImage(spr, ringTexHalf + Math.cos(ang) * rr - sz / 2, ringTexHalf + Math.sin(ang) * rr - sz / 2, sz, sz);
        }
      });
    }

    const rocks = [];
    ringLayers.forEach((layer) => {
      const spr = makeDot(layer.rgb);
      for (let i = 0; i < layer.n; i++) {
        const rr = pr * (layer.a + (layer.b - layer.a) * Math.random());
        const boulder = Math.random() < 0.16;
        rocks.push({
          rr,
          a: rand(0, TAU),
          w: 0.32 * Math.pow(1.6 / (rr / pr), 1.5),
          spr,
          s: rand(layer.size[0], layer.size[1]) * (boulder ? 1.8 : 1.15),
          al: rand(layer.al[0], layer.al[1]),
          z: rand(-0.012, 0.012) * pr,
          tw: rand(0.8, 3),
          ph: rand(0, TAU),
        });
      }
    });

    const moons = [
      { orbit: 4.1 * pr, tilt: 0.34, phi: -0.15, w: 0.26, a0: rand(0, TAU), r: pr * 0.2, sph: moonSphereA },
      { orbit: 3.5 * pr, tilt: 0.22, phi: -0.5, w: -0.4, a0: rand(0, TAU), r: pr * 0.14, sph: moonSphereB },
    ];

    const planetHaloGrad = ctx.createRadialGradient(pcx, pcy, pr * 0.8, pcx, pcy, pr * 3.4);
    planetHaloGrad.addColorStop(0, 'rgba(190,120,255,0.20)');
    planetHaloGrad.addColorStop(1, 'rgba(120,100,255,0)');

    const drawRocks = (t, back) => {
      for (const k of rocks) {
        const ang = k.a + k.w * t;
        const sn = Math.sin(ang);
        if ((sn < 0) !== back) continue;
        const ex = Math.cos(ang) * k.rr;
        const ey = sn * k.rr * tiltP + k.z;
        const x = pcx + ex * cP - ey * sP;
        const y = pcy + ex * sP + ey * cP;
        ctx.globalAlpha = Math.min(1, k.al * (0.65 + 0.35 * Math.sin(t * k.tw + k.ph)));
        ctx.drawImage(k.spr, x - k.s / 2, y - k.s / 2, k.s, k.s);
      }
    };

    const drawBands = (t, back) => {
      ctx.save();
      ctx.translate(pcx, pcy);
      ctx.rotate(phiP);
      ctx.scale(1, tiltP);
      ctx.beginPath();
      ctx.arc(0, 0, pr * 3.3, back ? Math.PI : 0, back ? TAU : Math.PI);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.clip();

      ctx.lineCap = 'butt';
      for (const layer of ringLayers) {
        ctx.strokeStyle = `rgb(${layer.rgb})`;
        ctx.lineWidth = (layer.b - layer.a) * pr;
        ctx.globalAlpha = layer.band;
        ctx.beginPath();
        ctx.arc(0, 0, ((layer.a + layer.b) / 2) * pr, back ? Math.PI : 0, back ? TAU : Math.PI);
        ctx.stroke();
      }
      ctx.rotate(t * 0.12);
      ctx.globalAlpha = 0.85;
      ctx.drawImage(ringDiskSprite, -ringTexHalf, -ringTexHalf);
      ctx.restore();
    };

    const moonPos = (m, t) => {
      const a = m.a0 + m.w * t;
      const sn = Math.sin(a);
      const ex = Math.cos(a) * m.orbit;
      const ey = sn * m.orbit * m.tilt;
      const cph = Math.cos(m.phi);
      const sph = Math.sin(m.phi);
      return { x: pcx + ex * cph - ey * sph, y: pcy + ex * sph + ey * cph, back: sn < 0, depth: sn };
    };

    const drawMoons = (t, back) => {
      for (const m of moons) {
        const p = moonPos(m, t);
        if (p.back !== back) continue;
        const sz = m.sph.size * (1 + 0.12 * p.depth);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.18;
        ctx.drawImage(dotViolet, p.x - m.r * 2.2, p.y - m.r * 2.2, m.r * 4.4, m.r * 4.4);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.drawImage(m.sph.sprite, p.x - sz / 2, p.y - sz / 2, sz, sz);
      }
    };

    drawPlanet = (t) => {
      const baseAlpha = isMobile ? 0.85 : 1;
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgb(200,180,255)';
      ctx.lineWidth = 1;
      for (const m of moons) {
        ctx.save();
        ctx.translate(pcx, pcy);
        ctx.rotate(m.phi);
        ctx.globalAlpha = 0.07 * baseAlpha;
        ctx.beginPath();
        ctx.ellipse(0, 0, m.orbit, m.orbit * m.tilt, 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }

      ctx.globalAlpha = baseAlpha;
      ctx.fillStyle = planetHaloGrad;
      ctx.fillRect(pcx - pr * 3.4, pcy - pr * 3.4, pr * 6.8, pr * 6.8);

      drawBands(t, true);
      drawRocks(t, true);
      drawMoons(t, true);

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = baseAlpha;
      ctx.drawImage(planetSphere.sprite, pcx - planetSphere.size / 2, pcy - planetSphere.size / 2);

      ctx.globalCompositeOperation = 'lighter';
      drawBands(t, false);
      drawRocks(t, false);
      drawMoons(t, false);
      ctx.globalAlpha = 1;
    };
  }

  // ---------- 5) CORPOS EXTRAS (APENAS DESKTOP >= 768px) ----------
  let drawRing = null;
  let drawQuasar = null;
  let drawBlackHole = null;

  if (!isMobile) {
    // Galáxia em anel
    const kx = W * companion.x;
    const ky = H * companion.y;
    const rR = unit * 0.09;
    const rSize = Math.ceil(rR * 2.6);
    const ringSprite = createOffscreen(rSize, rSize);
    const ringKnots = [];
    {
      const g = ringSprite.getContext('2d');
      const m = rSize / 2;
      g.globalCompositeOperation = 'lighter';
      const put = (spr, x, y, sz, al) => {
        g.globalAlpha = al;
        g.drawImage(spr, x - sz / 2, y - sz / 2, sz, sz);
      };
      const onRing = (radius, spread) => {
        const a = rand(0, TAU);
        const r = radius * (1 + gauss() * spread);
        return [m + Math.cos(a) * r, m + Math.sin(a) * r];
      };
      for (let i = 0; i < 140; i++) {
        const [x, y] = onRing(rR * 0.9, 0.03);
        put(i % 3 ? dotCyan : dotPink, x, y, rR * 0.3, 0.1);
      }
      for (let i = 0; i < 75; i++) {
        const [x, y] = onRing(rR * 0.42, 0.04);
        put(dotViolet, x, y, rR * 0.22, 0.07);
      }
      for (let i = 0; i < 1100; i++) {
        const [x, y] = onRing(rR * 0.9, 0.045);
        put(Math.random() < 0.25 ? dotWhite : dotCyan, x, y, rand(1.4, 3.2), rand(0.45, 1));
      }
      for (let i = 0; i < 300; i++) {
        const [x, y] = onRing(rR * 0.42, 0.05);
        put(Math.random() < 0.5 ? dotViolet : dotPink, x, y, rand(1.2, 2.5), rand(0.3, 0.8));
      }
      for (let sp = 0; sp < 7; sp++) {
        for (let k = 0; k < 55; k++) {
          const u = k / 55;
          const r = rR * (0.42 + 0.48 * u);
          const th = (sp * TAU) / 7 + 0.55 * u + gauss() * 0.02;
          put(Math.random() < 0.5 ? dotBlue : dotViolet, m + Math.cos(th) * r, m + Math.sin(th) * r, rand(1.2, 2.5), 0.4);
        }
      }
      const nuc = g.createRadialGradient(m, m, 0, m, m, rR * 0.24);
      nuc.addColorStop(0, 'rgba(255,238,195,0.95)');
      nuc.addColorStop(0.4, 'rgba(255,175,200,0.4)');
      nuc.addColorStop(1, 'rgba(255,150,205,0)');
      g.globalAlpha = 1;
      g.fillStyle = nuc;
      g.fillRect(0, 0, rSize, rSize);
      for (let i = 0; i < 14; i++) {
        ringKnots.push({
          a: rand(0, TAU),
          r: rR * (0.9 + gauss() * 0.03),
          s: rand(5, 9),
          ph: rand(0, TAU),
          sp: rand(0.8, 2.6),
          spr: i % 3 ? dotPink : dotWhite,
        });
      }
    }

    drawRing = (t) => {
      ctx.save();
      ctx.translate(kx, ky);
      ctx.rotate(0.5);
      ctx.scale(1, 0.78);
      ctx.rotate(-t * 0.05);
      ctx.globalAlpha = 0.92;
      ctx.drawImage(ringSprite, -rSize / 2, -rSize / 2);
      ctx.strokeStyle = 'rgb(170,225,255)';
      ctx.lineWidth = Math.max(1, rR * 0.03);
      for (let k = 0; k < 2; k++) {
        const p = (t * 0.15 + k * 0.5) % 1;
        ctx.globalAlpha = 0.55 * Math.pow(1 - p, 1.4);
        ctx.beginPath();
        ctx.arc(0, 0, rR * (0.12 + 0.86 * p), 0, TAU);
        ctx.stroke();
      }
      for (const n of ringKnots) {
        const f = 0.3 + 0.7 * Math.max(0, Math.sin(t * n.sp + n.ph));
        const sz = n.s * f;
        ctx.globalAlpha = f;
        ctx.drawImage(n.spr, Math.cos(n.a) * n.r - sz / 2, Math.sin(n.a) * n.r - sz / 2, sz, sz);
      }
      const pulse = 0.65 + 0.35 * Math.sin(t * 2.4);
      ctx.globalAlpha = 0.85 * pulse;
      ctx.drawImage(dotGold, -rR * 0.25, -rR * 0.25, rR * 0.5, rR * 0.5);
      ctx.restore();
    };

    // Quasar
    const qx = W * quasar.x;
    const qy = H * quasar.y;
    const qJet = unit * 0.3;
    const qBack = 0.55;
    const qR = unit * 0.058;
    const qRot = 0.6;
    const jw = Math.ceil(qJet * 0.8);
    const jh = Math.ceil(qJet * 2.2);
    const jetSprite = createOffscreen(jw, jh);
    {
      const g = jetSprite.getContext('2d');
      const mx = jw / 2;
      const my = jh / 2;
      for (const dir of [-1, 1]) {
        const len = dir < 0 ? qJet : qJet * qBack;
        const amp = dir < 0 ? 1 : 0.6;
        g.globalCompositeOperation = 'lighter';
        const cone = g.createLinearGradient(0, my, 0, my + dir * len);
        cone.addColorStop(0, `rgba(150,200,255,${0.42 * amp})`);
        cone.addColorStop(1, 'rgba(110,110,255,0)');
        g.globalAlpha = 1;
        g.fillStyle = cone;
        g.beginPath();
        g.moveTo(mx - 3, my);
        g.lineTo(mx - qJet * 0.09 * (len / qJet), my + dir * len);
        g.lineTo(mx + qJet * 0.09 * (len / qJet), my + dir * len);
        g.lineTo(mx + 3, my);
        g.fill();
        for (let k = 0; k < 200; k++) {
          const u = k / 200;
          const sz = qJet * (0.035 + 0.1 * u);
          const spr = u < 0.15 ? dotWhite : u < 0.5 ? dotCyan : u < 0.8 ? dotBlue : dotViolet;
          g.globalAlpha = 0.34 * amp * Math.pow(1 - u, 1.2);
          g.drawImage(spr, mx + gauss() * (0.012 + 0.07 * u) * qJet * 0.25 - sz / 2, my + dir * u * len - sz / 2, sz, sz);
        }
        const lg = g.createLinearGradient(0, my, 0, my + dir * len);
        lg.addColorStop(0, `rgba(255,255,255,${0.95 * amp})`);
        lg.addColorStop(0.35, `rgba(150,215,255,${0.6 * amp})`);
        lg.addColorStop(1, 'rgba(100,130,255,0)');
        g.globalAlpha = 1;
        g.strokeStyle = lg;
        g.lineWidth = Math.max(1.5, qJet * 0.013);
        g.beginPath();
        g.moveTo(mx, my);
        g.lineTo(mx, my + dir * len);
        g.stroke();
      }
    }

    const qHostGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, unit * 0.22);
    qHostGrad.addColorStop(0, 'rgba(200,130,255,0.32)');
    qHostGrad.addColorStop(0.5, 'rgba(110,110,255,0.13)');
    qHostGrad.addColorStop(1, 'rgba(80,120,255,0)');

    const qKnots = Array.from({ length: 10 }, (_, i) => ({
      u: Math.random(),
      dir: i % 3 ? -1 : 1,
      sp: rand(0.16, 0.32),
      s: rand(9, 16),
      ph: rand(0, TAU),
    }));
    const qDisk = Array.from({ length: 115 }, () => {
      const r = qR * (0.5 + 2.7 * Math.pow(Math.random(), 1.4));
      const u = (r - qR * 0.5) / (qR * 2.7);
      return {
        r,
        a: rand(0, TAU),
        w: 1.5 * Math.pow((qR * 0.5) / r, 1.5),
        bucket: Math.min(BUCKETS - 1, Math.floor(Math.pow(u, 0.8) * (BUCKETS - 1))),
        s: rand(3.2, 6.4) * (1 - u * 0.4),
        al: rand(0.55, 1),
      };
    });
    const qStars = Array.from({ length: 24 }, () => ({
      x: gauss() * unit * 0.1,
      y: gauss() * unit * 0.065,
      s: rand(2.2, 5),
      ph: rand(0, TAU),
      sp: rand(1, 3),
      spr: Math.random() < 0.5 ? dotWhite : dotBlue,
    }));

    drawQuasar = (t) => {
      ctx.save();
      ctx.translate(qx, qy);
      ctx.rotate(qRot);
      ctx.save();
      ctx.scale(1, 0.55);
      ctx.globalAlpha = 1;
      ctx.fillStyle = qHostGrad;
      ctx.fillRect(-unit * 0.22, -unit * 0.22, unit * 0.44, unit * 0.44);
      ctx.restore();

      for (const st of qStars) {
        const f = 0.3 + 0.7 * Math.max(0, Math.sin(t * st.sp + st.ph));
        ctx.globalAlpha = f * 0.9;
        ctx.drawImage(st.spr, st.x - st.s / 2, st.y - st.s / 2, st.s, st.s);
      }

      ctx.globalAlpha = 0.85 + 0.15 * Math.sin(t * 1.9);
      ctx.drawImage(jetSprite, -jw / 2, -jh / 2);

      for (const k of qKnots) {
        const len = k.dir < 0 ? qJet : qJet * qBack;
        const u = (k.u + t * k.sp) % 1;
        const x = Math.sin(u * 9 + t * 2.2 + k.ph) * u * qJet * 0.025;
        const y = k.dir * u * len;
        const sz = k.s * (1.1 - u * 0.5);
        ctx.globalAlpha = Math.pow(1 - u, 0.9) * (k.dir < 0 ? 0.95 : 0.6);
        ctx.drawImage(u < 0.4 ? dotWhite : dotCyan, x - sz / 2, y - sz / 2, sz, sz);
      }

      for (const p of qDisk) {
        const ang = p.a + p.w * t;
        ctx.globalAlpha = Math.min(1, p.al * (0.55 + 0.45 * -Math.cos(ang)) * (0.7 + 0.3 * Math.sin(2 * ang - t)));
        ctx.drawImage(ramp[p.bucket], Math.cos(ang) * p.r - p.s / 2, Math.sin(ang) * p.r * 0.3 - p.s / 2, p.s, p.s);
      }

      ctx.lineWidth = 1.6;
      [
        [1.0, 0.55, '255,200,235'],
        [1.7, 0.35, '200,140,255'],
        [2.6, 0.22, '110,170,255'],
      ].forEach(([m, al, rgb], i) => {
        ctx.globalAlpha = al * (0.8 + 0.2 * Math.sin(t * 1.5 + i));
        ctx.strokeStyle = `rgb(${rgb})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, qR * m, qR * m * 0.3, 0, 0, TAU);
        ctx.stroke();
      });

      const pulse = 0.9 + 0.1 * Math.sin(t * 3.1);
      for (const [rad, al, spr] of [
        [qR * 5.5, 0.55, dotViolet],
        [qR * 3, 0.8, dotPink],
        [qR * 1.4, 1, dotWhite],
      ]) {
        ctx.globalAlpha = al * pulse;
        ctx.drawImage(spr, -rad / 2, -rad / 2, rad, rad);
      }

      ctx.globalAlpha = 0.72 * pulse;
      const flareSpan = qR * 5.6;
      ctx.drawImage(crossFlareSprite, -flareSpan / 2, -flareSpan / 2, flareSpan, flareSpan);
      ctx.restore();
    };

    // Buraco Negro
    const hx = W * hole.x;
    const hy = H * hole.y;
    const rh = unit * 0.07;
    const diskIn = rh * 1.7;
    const diskOut = rh * 4.6;
    const tilt = 0.27;
    const phi = -0.2;
    const cphi = Math.cos(phi);
    const sphi = Math.sin(phi);

    const disk = Array.from({ length: 170 }, () => {
      const r = diskIn + (diskOut - diskIn) * Math.pow(Math.random(), 1.5);
      const u = (r - diskIn) / (diskOut - diskIn);
      return {
        r,
        a: rand(0, TAU),
        w: 0.85 * Math.pow(diskIn / r, 1.5),
        bucket: Math.min(BUCKETS - 1, Math.floor(Math.pow(u, 0.8) * (BUCKETS - 1))),
        s: rand(3.8, 7.4) * (1 - u * 0.4),
        al: rand(0.55, 1),
      };
    });

    const bhHaloParticles = Array.from({ length: 65 }, () => {
      const upper = Math.random() < 0.82;
      return {
        th: upper ? rand(Math.PI, TAU) : rand(0, Math.PI),
        rho: rh * (1.1 + 0.85 * Math.pow(Math.random(), 2.2)) * (upper ? 1 : 0.75),
        bucket: Math.floor(rand(0, 6)),
        s: rand(3.0, 5.6),
        al: upper ? rand(0.4, 0.85) : rand(0.2, 0.45),
      };
    });

    const bhGlowGrad = ctx.createRadialGradient(hx, hy, rh * 0.8, hx, hy, diskOut * 1.5);
    bhGlowGrad.addColorStop(0, 'rgba(190,110,255,0.30)');
    bhGlowGrad.addColorStop(0.35, 'rgba(255,100,190,0.10)');
    bhGlowGrad.addColorStop(1, 'rgba(80,120,255,0)');

    const bhBandGrad = ctx.createRadialGradient(0, 0, diskIn, 0, 0, diskOut);
    bhBandGrad.addColorStop(0, 'rgba(255,235,250,0.92)');
    bhBandGrad.addColorStop(0.18, 'rgba(255,140,210,0.65)');
    bhBandGrad.addColorStop(0.5, 'rgba(160,100,255,0.34)');
    bhBandGrad.addColorStop(1, 'rgba(70,130,255,0)');

    const bhHorizonGrad = ctx.createRadialGradient(hx, hy, rh * 0.82, hx, hy, rh * 1.3);
    bhHorizonGrad.addColorStop(0, 'rgba(0,0,0,1)');
    bhHorizonGrad.addColorStop(0.7, 'rgba(0,0,0,1)');
    bhHorizonGrad.addColorStop(1, 'rgba(0,0,0,0)');

    const bhLensGrad = ctx.createLinearGradient(hx - rh * 1.6, 0, hx + rh * 1.6, 0);
    bhLensGrad.addColorStop(0, 'rgba(255,225,245,1)');
    bhLensGrad.addColorStop(0.5, 'rgba(255,140,215,0.9)');
    bhLensGrad.addColorStop(1, 'rgba(150,100,255,0.7)');

    const drawDisk = (t, back) => {
      for (const p of disk) {
        const ang = p.a + p.w * t;
        const sn = Math.sin(ang);
        if ((sn < 0) !== back) continue;
        const ex = Math.cos(ang) * p.r;
        const ey = sn * p.r * tilt;
        const x = hx + ex * cphi - ey * sphi;
        const y = hy + ex * sphi + ey * cphi;
        const beam = 0.6 + 0.4 * -Math.cos(ang);
        ctx.globalAlpha = Math.min(1, p.al * beam);
        ctx.drawImage(ramp[p.bucket], x - p.s / 2, y - p.s / 2, p.s, p.s);
      }
    };

    const drawBand = (front) => {
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(phi);
      if (front) {
        ctx.beginPath();
        ctx.arc(0, 0, rh * 1.4, 0, Math.PI);
        ctx.closePath();
        ctx.clip();
      }
      ctx.scale(1, tilt);
      ctx.fillStyle = bhBandGrad;
      ctx.beginPath();
      ctx.arc(0, 0, diskOut, 0, TAU);
      ctx.arc(0, 0, diskIn, 0, TAU, true);
      ctx.fill();
      ctx.restore();
    };

    drawBlackHole = (t) => {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1;
      ctx.fillStyle = bhGlowGrad;
      ctx.fillRect(hx - diskOut * 1.6, hy - diskOut * 1.6, diskOut * 3.2, diskOut * 3.2);

      drawBand(false);
      drawDisk(t, true);

      for (const p of bhHaloParticles) {
        const flow = 0.6 + 0.4 * Math.sin(3 * p.th - t * 1.3);
        const x = hx + Math.cos(p.th) * p.rho;
        const y = hy + Math.sin(p.th) * p.rho * 0.92;
        ctx.globalAlpha = p.al * flow;
        ctx.drawImage(ramp[p.bucket], x - p.s / 2, y - p.s / 2, p.s, p.s);
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = bhHorizonGrad;
      ctx.beginPath();
      ctx.arc(hx, hy, rh * 1.3, 0, TAU);
      ctx.fill();

      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.strokeStyle = bhLensGrad;
      const drawLensArc = (radius, from, to, width, alpha) => {
        ctx.globalAlpha = alpha * (0.9 + 0.1 * Math.sin(t * 1.5));
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.arc(hx, hy, radius, from, to);
        ctx.stroke();
      };
      drawLensArc(rh * 1.3, Math.PI * 1.04, Math.PI * 1.96, rh * 0.5, 0.16);
      drawLensArc(rh * 1.2, Math.PI * 1.08, Math.PI * 1.92, rh * 0.2, 0.42);
      drawLensArc(rh * 1.15, Math.PI * 0.12, Math.PI * 0.88, rh * 0.12, 0.2);
      drawLensArc(rh * 1.03, 0, TAU, rh * 0.035, 0.55);

      drawBand(true);
      drawDisk(t, false);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    };
  }

  // ---------- 6) ESTRELAS BRILHANTES COM RAIOS (longe do topo central no mobile) ----------
  const brightCoords = isMobile
    ? [
        [0.08, 0.44, 15],
        [0.92, 0.52, 15],
      ]
    : [
        [0.06, 0.46, 26],
        [0.31, 0.08, 20],
        [0.2, 0.93, 22],
        [0.04, 0.9, 16],
        [0.62, 0.04, 18],
      ];

  const brights = brightCoords.map(([fx, fy, sz], i) => ({
    x: W * fx,
    y: H * fy,
    s: sz * Math.max(0.7, unit / 720),
    ph: i * 1.7,
  }));

  const drawBright = (b, t) => {
    const k = 0.72 + 0.28 * Math.sin(t * 0.9 + b.ph);
    const gs = b.s * 1.6 * k;
    ctx.globalAlpha = 0.9;
    ctx.drawImage(dotWhite, b.x - gs / 2, b.y - gs / 2, gs, gs);
    const span = b.s * 5.2 * k;
    ctx.globalAlpha = 0.62 * k;
    ctx.drawImage(crossFlareSprite, b.x - span / 2, b.y - span / 2, span, span);
  };

  // ---------- 7) POEIRA ESTELAR & ESTRELAS CADENTES ----------
  const dust = Array.from({ length: Math.round((isMobile ? 20 : 48) * area) }, () => ({
    x: rand(0, W),
    y: rand(0, H),
    s: rand(5, 15),
    spr: [dotPink, dotBlue, dotViolet][Math.floor(Math.random() * 3)],
    vx: rand(-6, 6),
    vy: rand(-4, 4),
    ph: rand(0, TAU),
    sp: rand(0.3, 1.1),
    a: rand(0.05, 0.16),
  }));

  let shooters = [];
  let nextShot = 2.5;
  const spawnShot = () => {
    const ang = rand(0.45, 0.8);
    const sp = rand(550, 850) * Math.max(0.7, W / 1280);
    shooters.push({
      x: rand(-0.05, 0.7) * W,
      y: rand(-0.05, 0.35) * H,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      len: rand(110, 210),
      life: 0,
      max: rand(0.9, 1.5),
      pink: Math.random() < 0.35,
    });
  };

  // ---------- RENDER LOOP (60 FPS) ----------
  let lastT = 0;
  const render = (t, forceAurora = false) => {
    let dt = t - lastT;
    if (dt < 0 || dt > 0.2) dt = 0.016;
    lastT = t;

    drawAurora(t, forceAurora);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(starLayer, 0, 0, W, H);

    ctx.globalCompositeOperation = 'lighter';
    for (const s of twinkles) {
      ctx.globalAlpha = s.a * (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph)));
      ctx.drawImage(s.spr, s.x - s.s / 2, s.y - s.s / 2, s.s, s.s);
    }

    if (drawMainGalaxy) drawMainGalaxy(t);
    if (drawRing) drawRing(t);
    if (drawQuasar) drawQuasar(t);

    for (const b of brights) drawBright(b, t);

    for (const d of dust) {
      d.x += (d.vx + Math.sin(t * 0.2 + d.ph) * 3) * dt;
      d.y += (d.vy + Math.cos(t * 0.17 + d.ph) * 2) * dt;
      if (d.x < -20) d.x = W + 20;
      else if (d.x > W + 20) d.x = -20;
      if (d.y < -20) d.y = H + 20;
      else if (d.y > H + 20) d.y = -20;
      ctx.globalAlpha = d.a * (0.6 + 0.4 * Math.sin(t * d.sp + d.ph));
      ctx.drawImage(d.spr, d.x - d.s / 2, d.y - d.s / 2, d.s, d.s);
    }

    if (drawPlanet) drawPlanet(t);
    if (drawBlackHole) drawBlackHole(t);

    if (t > nextShot) {
      spawnShot();
      nextShot = t + rand(isMobile ? 5 : 3.5, isMobile ? 10 : 8);
    }

    if (shooters.length > 0) {
      ctx.globalCompositeOperation = 'lighter';
      shooters = shooters.filter((s) => {
        s.life += dt;
        if (s.life > s.max) return false;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const f = Math.sin(Math.PI * clamp01(s.life / s.max));
        const mag = Math.hypot(s.vx, s.vy);
        const tx = s.x - (s.vx / mag) * s.len;
        const ty = s.y - (s.vy / mag) * s.len;
        const g = ctx.createLinearGradient(tx, ty, s.x, s.y);
        const rgb = s.pink ? '255,170,225' : '215,200,255';
        g.addColorStop(0, `rgba(${rgb},0)`);
        g.addColorStop(1, `rgba(255,255,255,${0.9 * f})`);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
        ctx.globalAlpha = f;
        ctx.drawImage(dotWhite, s.x - 5, s.y - 5, 10, 10);
        return true;
      });
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  return { render };
}