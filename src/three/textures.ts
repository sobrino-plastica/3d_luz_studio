import * as THREE from 'three';

function sphereToCanvas(nx: number, ny: number, nz: number, size: number): [number, number] {
  const phi = Math.atan2(nz, -nx);
  let u = (phi + Math.PI / 2) / (Math.PI * 2);
  if (u < 0) u += 1;
  if (u > 1) u -= 1;
  const theta = Math.acos(THREE.MathUtils.clamp(ny, -1, 1));
  const v = theta / Math.PI;
  return [u * size, v * size];
}

export function createStudioFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  const bgGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.52);
  bgGrad.addColorStop(0, '#181a22');
  bgGrad.addColorStop(0.55, '#121319');
  bgGrad.addColorStop(1, '#0c0d11');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1.5;
  const gridStep = size / 16;
  for (let i = 0; i <= 16; i++) {
    const pos = i * gridStep;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();
  }

  const pixelsPerMeter = size / 12;
  const rings = [
    { m: 1.5, label: '1.5 m' },
    { m: 2.5, label: '2.5 m' },
    { m: 3.5, label: '3.5 m' },
    { m: 4.5, label: '4.5 m' },
  ];

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 22px "JetBrains Mono", monospace';

  rings.forEach(({ m, label }) => {
    const r = m * pixelsPerMeter;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = m === 2.5 ? 'rgba(245, 158, 11, 0.22)' : 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = m === 2.5 ? 2.5 : 1.5;
    ctx.stroke();

    ctx.fillStyle = 'rgba(203, 213, 225, 0.32)';
    ctx.fillText(label, cx + r * 0.707, cy + r * 0.707);
  });

  const angles = [0, 30, 45, 60, 90, 120, 135, 180, -30, -45, -60, -90, -120, -135];
  const maxR = 4.6 * pixelsPerMeter;
  const minR = 0.55 * pixelsPerMeter;

  angles.forEach((deg) => {
    const rad = (deg * Math.PI) / 180;
    const dx = Math.sin(rad);
    const dz = Math.cos(rad);

    const isAxis = deg === 0 || Math.abs(deg) === 90 || deg === 180;
    const isRembrandt = Math.abs(deg) === 45;

    ctx.beginPath();
    ctx.moveTo(cx + dx * minR, cy + dz * minR);
    ctx.lineTo(cx + dx * maxR, cy + dz * maxR);
    ctx.strokeStyle = isAxis
      ? 'rgba(255, 255, 255, 0.14)'
      : isRembrandt
        ? 'rgba(245, 158, 11, 0.20)'
        : 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = isAxis || isRembrandt ? 2 : 1;
    ctx.stroke();

    const lr = 3.85 * pixelsPerMeter;
    const lx = cx + dx * lr;
    const ly = cy + dz * lr;
    ctx.fillStyle = deg === 0 ? 'rgba(245, 158, 11, 0.65)' : 'rgba(226, 232, 240, 0.36)';
    ctx.font = deg === 0 ? '600 24px "JetBrains Mono", monospace' : '500 21px "JetBrains Mono", monospace';
    const text = deg === 0 ? '0° EJE CÁMARA' : `${deg > 0 ? '+' : ''}${deg}°`;
    ctx.fillText(text, lx, ly);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 16, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Blue-grey realistic iris texture matching the reference bust portrait.
 */
export function createEyeballTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f2eeeb';
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const irisR = size * 0.175;

  const scleraGrad = ctx.createRadialGradient(cx, cy, irisR * 0.9, cx, cy, irisR * 2.3);
  scleraGrad.addColorStop(0, 'rgba(165, 155, 160, 0.28)');
  scleraGrad.addColorStop(1, 'rgba(242, 238, 235, 0)');
  ctx.fillStyle = scleraGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Deep slate-blue limbal ring
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.fillStyle = '#1b2b3a';
  ctx.fill();

  // Steel-blue / cerulean iris
  const irisGrad = ctx.createRadialGradient(cx, cy, irisR * 0.25, cx, cy, irisR * 0.92);
  irisGrad.addColorStop(0, '#7ca5cb');
  irisGrad.addColorStop(0.45, '#4b78a4');
  irisGrad.addColorStop(0.82, '#2d4e70');
  irisGrad.addColorStop(1, '#182838');
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 0.91, 0, Math.PI * 2);
  ctx.fillStyle = irisGrad;
  ctx.fill();

  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * irisR * 0.32, cy + Math.sin(a) * irisR * 0.32);
    ctx.lineTo(cx + Math.cos(a) * irisR * 0.88, cy + Math.sin(a) * irisR * 0.88);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(184, 214, 240, 0.32)' : 'rgba(18, 30, 44, 0.28)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 0.36, 0, Math.PI * 2);
  ctx.fillStyle = '#050709';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Natural warm skin-tone facial albedo, roughness, and micro-pore bump maps
 * calibrated to match the reference model's facial proportions (soft brows, defined lash lines,
 * petite button nose blush, softly parted rose-nude lips).
 */
export function createFacialSkinTextures(maxAnisotropy: number): {
  albedoMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 1024;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;

  ctx.fillStyle = '#e7bda7';
  ctx.fillRect(0, 0, size, size);

  const paintGlow = (
    nx: number,
    ny: number,
    nz: number,
    rx: number,
    ry: number,
    colorStops: Array<[number, string]>,
  ) => {
    const [cx, cy] = sphereToCanvas(nx, ny, nz, size);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    colorStops.forEach(([stop, col]) => g.addColorStop(stop, col));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Warm luminosity on forehead, nose bridge & chin
  paintGlow(0, 0.38, 0.92, 120, 75, [
    [0, 'rgba(247, 218, 202, 0.38)'],
    [1, 'rgba(247, 218, 202, 0)'],
  ]);
  paintGlow(0, -0.02, 0.99, 22, 58, [
    [0, 'rgba(249, 222, 206, 0.36)'],
    [1, 'rgba(249, 222, 206, 0)'],
  ]);
  paintGlow(0, -0.62, 0.78, 48, 38, [
    [0, 'rgba(243, 210, 192, 0.3)'],
    [1, 'rgba(243, 210, 192, 0)'],
  ]);

  // Rosy cheek & nose-tip warmth
  [-1, 1].forEach((side) => {
    paintGlow(side * 0.4, -0.1, 0.91, 62, 44, [
      [0, 'rgba(220, 134, 124, 0.32)'],
      [0.65, 'rgba(224, 148, 136, 0.12)'],
      [1, 'rgba(224, 148, 136, 0)'],
    ]);
  });
  paintGlow(0, -0.165, 0.985, 20, 15, [
    [0, 'rgba(222, 146, 136, 0.24)'],
    [1, 'rgba(222, 146, 136, 0)'],
  ]);

  // Eyes: soft lid crease + defined dark upper/lower lash contour + natural brows (matching reference)
  [-1, 1].forEach((side) => {
    paintGlow(side * 0.28, 0.1, 0.955, 34, 16, [
      [0, 'rgba(155, 106, 94, 0.35)'],
      [0.7, 'rgba(176, 126, 114, 0.12)'],
      [1, 'rgba(176, 126, 114, 0)'],
    ]);

    const [ex1, ey1] = sphereToCanvas(side * 0.18, 0.055, 0.98, size);
    const [ex2, ey2] = sphereToCanvas(side * 0.28, 0.078, 0.958, size);
    const [ex3, ey3] = sphereToCanvas(side * 0.37, 0.055, 0.928, size);
    ctx.beginPath();
    ctx.moveTo(ex1, ey1);
    ctx.quadraticCurveTo(ex2, ey2 - 3, ex3, ey3);
    ctx.strokeStyle = 'rgba(34, 22, 18, 0.72)';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Eyebrow strokes (fuller, slightly straight-arched like reference)
    const [bx1, by1] = sphereToCanvas(side * 0.145, 0.17, 0.975, size);
    const [bx2, by2] = sphereToCanvas(side * 0.285, 0.195, 0.935, size);
    const [bx3, by3] = sphereToCanvas(side * 0.425, 0.165, 0.89, size);
    for (let s = 0; s < 36; s++) {
      const t = s / 35;
      const it = 1 - t;
      const px = it * it * bx1 + 2 * it * t * bx2 + t * t * bx3;
      const py = it * it * by1 + 2 * it * t * by2 + t * t * by3;
      ctx.beginPath();
      ctx.moveTo(px - side * 2, py + 4);
      ctx.lineTo(px + side * 4.5, py - 4);
      ctx.strokeStyle = `rgba(42, 30, 24, ${0.32 + (1 - Math.abs(t - 0.4)) * 0.34})`;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }
  });

  // Softly parted full rose-nude lips at ny ~ -0.37
  const [lipCx, lipCy] = sphereToCanvas(0, -0.37, 0.928, size);
  const [lipLx] = sphereToCanvas(-0.175, -0.365, 0.91, size);
  const [lipRx] = sphereToCanvas(0.175, -0.365, 0.91, size);
  const lipHalfW = Math.abs(lipRx - lipLx) * 0.54;

  ctx.save();
  ctx.filter = 'blur(2.2px)';
  ctx.beginPath();
  ctx.moveTo(lipCx - lipHalfW, lipCy);
  ctx.bezierCurveTo(
    lipCx - lipHalfW * 0.42,
    lipCy - 14,
    lipCx - lipHalfW * 0.17,
    lipCy - 15,
    lipCx,
    lipCy - 9,
  );
  ctx.bezierCurveTo(
    lipCx + lipHalfW * 0.17,
    lipCy - 15,
    lipCx + lipHalfW * 0.42,
    lipCy - 14,
    lipCx + lipHalfW,
    lipCy,
  );
  ctx.bezierCurveTo(
    lipCx + lipHalfW * 0.52,
    lipCy + 20,
    lipCx - lipHalfW * 0.52,
    lipCy + 20,
    lipCx - lipHalfW,
    lipCy,
  );
  ctx.closePath();
  const lipGrad = ctx.createLinearGradient(0, lipCy - 16, 0, lipCy + 20);
  lipGrad.addColorStop(0, 'rgba(184, 98, 94, 0.78)');
  lipGrad.addColorStop(0.42, 'rgba(164, 78, 76, 0.85)');
  lipGrad.addColorStop(0.55, 'rgba(196, 108, 102, 0.84)');
  lipGrad.addColorStop(1, 'rgba(180, 96, 92, 0.65)');
  ctx.fillStyle = lipGrad;
  ctx.fill();
  ctx.restore();

  // Softly parted center mouth shadow (matches reference's slightly open parted lips)
  ctx.beginPath();
  ctx.ellipse(lipCx, lipCy + 0.5, lipHalfW * 0.42, 2.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(54, 22, 24, 0.75)';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(lipCx - lipHalfW * 0.9, lipCy + 0.5);
  ctx.quadraticCurveTo(lipCx, lipCy + 2.0, lipCx + lipHalfW * 0.9, lipCy + 0.5);
  ctx.strokeStyle = 'rgba(84, 34, 36, 0.65)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Roughness Map
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#929292';
  rctx.fillRect(0, 0, size, size);

  const paintRough = (
    nx: number,
    ny: number,
    nz: number,
    rx: number,
    ry: number,
    innerAlpha: number,
  ) => {
    const [cx, cy] = sphereToCanvas(nx, ny, nz, size);
    rctx.save();
    rctx.translate(cx, cy);
    rctx.scale(1, ry / rx);
    const g = rctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(68, 68, 68, ${innerAlpha})`);
    g.addColorStop(1, 'rgba(68, 68, 68, 0)');
    rctx.fillStyle = g;
    rctx.beginPath();
    rctx.arc(0, 0, rx, 0, Math.PI * 2);
    rctx.fill();
    rctx.restore();
  };

  paintRough(0, 0.38, 0.92, 100, 68, 0.65);
  paintRough(0, -0.02, 0.99, 22, 56, 0.75);
  paintRough(0.4, -0.1, 0.91, 52, 36, 0.7);
  paintRough(-0.4, -0.1, 0.91, 52, 36, 0.7);
  paintRough(0, -0.37, 0.928, 42, 22, 0.92);

  // Micro-pore bump map
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bctx = bumpCanvas.getContext('2d')!;
  const img = bctx.createImageData(256, 256);
  const data = img.data;
  let seed = 2026;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < data.length; i += 4) {
    const v = Math.floor(120 + rand() * 16);
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  bctx.putImageData(img, 0, 0);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = Math.min(8, maxAnisotropy);
  albedoMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = Math.min(8, maxAnisotropy);
  roughnessMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(6, 6);
  bumpMap.needsUpdate = true;

  return { albedoMap, roughnessMap, bumpMap };
}

/**
 * Generates sculpted warm champagne-blonde hair strap textures matching the reference bust.
 */
export function createHairStrandTextures(maxAnisotropy: number): {
  hairMap: THREE.CanvasTexture;
  hairBump: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#cbb393';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 360; i++) {
    const x = rand() * size;
    const w = 1 + rand() * 2.5;
    const shade = rand();
    ctx.fillStyle =
      shade > 0.7
        ? 'rgba(232, 214, 188, 0.42)'
        : shade > 0.35
          ? 'rgba(182, 156, 124, 0.38)'
          : 'rgba(138, 114, 88, 0.4)';
    ctx.fillRect(x, 0, w, size);

    const bVal = Math.floor(96 + shade * 64);
    bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bctx.fillRect(x, 0, w, size);
  }

  const hairMap = new THREE.CanvasTexture(colorCanvas);
  hairMap.colorSpace = THREE.SRGBColorSpace;
  hairMap.wrapS = THREE.RepeatWrapping;
  hairMap.wrapT = THREE.RepeatWrapping;
  hairMap.repeat.set(2, 2);
  hairMap.anisotropy = Math.min(8, maxAnisotropy);
  hairMap.needsUpdate = true;

  const hairBump = new THREE.CanvasTexture(bumpCanvas);
  hairBump.wrapS = THREE.RepeatWrapping;
  hairBump.wrapT = THREE.RepeatWrapping;
  hairBump.repeat.set(2, 2);
  hairBump.needsUpdate = true;

  return { hairMap, hairBump };
}
