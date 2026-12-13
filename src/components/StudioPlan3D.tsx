import React, { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { kelvinToCss } from '../data/presets';
import { LightRole, StudioLightState } from '../types/studio';

interface StudioPlan3DProps {
  lights: Record<LightRole, StudioLightState>;
  selectedLightId: LightRole | null;
  headYawDeg: number;
  onSelectLight: (id: LightRole | null) => void;
  onMoveLight: (id: LightRole, azimuth: number, elevation: number, distance: number) => void;
}

const VIEW_W = 292;
const VIEW_H = 216;
const CX = VIEW_W * 0.49;
const CY = VIEW_H * 0.62;
const SCALE = 30;

// Match exact 3/4 elevated angle from user's reference diagram (0° Frontal at bottom-right)
const CAM_YAW = (34 * Math.PI) / 180;
const CAM_PITCH = (33 * Math.PI) / 180;

const COS_Y = Math.cos(CAM_YAW);
const SIN_Y = Math.sin(CAM_YAW);
const COS_P = Math.cos(CAM_PITCH);
const SIN_P = Math.sin(CAM_PITCH);

interface ProjPoint {
  sx: number;
  sy: number;
  depth: number;
}

const PERSP_K = 0.055;

function project3D(x: number, y: number, z: number): ProjPoint {
  // Rotate around Y so +Z (0° frontal) swings to bottom-right
  const x1 = x * COS_Y + z * SIN_Y;
  const z1 = -x * SIN_Y + z * COS_Y;
  // Tilt around X for elevated studio perspective
  const y2 = y * COS_P - z1 * SIN_P;
  const z2 = y * SIN_P + z1 * COS_P;

  // Mild perspective foreshortening
  const persp = 1 / (1 - z2 * PERSP_K);
  return {
    sx: CX + x1 * SCALE * persp,
    sy: CY - y2 * SCALE * persp,
    depth: z2,
  };
}

function unprojectAtY(sx: number, sy: number, y: number): { x: number; z: number } | null {
  const u = (sx - CX) / SCALE;
  const v = (CY - sy) / SCALE;
  const denom = SIN_P - v * PERSP_K * COS_P;
  if (Math.abs(denom) < 0.01) return null;

  const z1 = (y * COS_P - v * (1 - PERSP_K * y * SIN_P)) / denom;
  const z2 = y * SIN_P + z1 * COS_P;
  const invPersp = 1 - z2 * PERSP_K;
  if (invPersp <= 0.1) return null;

  const x1 = u * invPersp;
  return {
    x: x1 * COS_Y - z1 * SIN_Y,
    z: x1 * SIN_Y + z1 * COS_Y,
  };
}

function buildRingPath(radius: number, steps = 48): string {
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const p = project3D(Math.sin(a) * radius, 0, Math.cos(a) * radius);
    d += i === 0 ? `M ${p.sx.toFixed(1)} ${p.sy.toFixed(1)}` : ` L ${p.sx.toFixed(1)} ${p.sy.toFixed(1)}`;
  }
  return `${d} Z`;
}

const LIGHT_ORDER: LightRole[] = ['key', 'fill', 'rim', 'bg'];

const SPOKE_ANGLES = [
  { deg: 0, label: '0° Frontal' },
  { deg: 45, label: '45°' },
  { deg: 90, label: '90°' },
  { deg: 135, label: '135°' },
  { deg: 180, label: '180°' },
  { deg: -135, label: '-135°' },
  { deg: -90, label: '-90°' },
  { deg: -45, label: '-45°' },
];

export const StudioPlan3D: React.FC<StudioPlan3DProps> = ({
  lights,
  selectedLightId,
  headYawDeg,
  onSelectLight,
  onMoveLight,
}) => {
  const [minimized, setMinimized] = useState(false);
  const [draggingRole, setDraggingRole] = useState<LightRole | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragStateRef = useRef<{
    role: LightRole;
    ly: number;
    offsetSx: number;
    offsetSy: number;
  } | null>(null);

  const outerRing = useMemo(() => buildRingPath(3.25), []);
  const innerRing = useMemo(() => buildRingPath(1.85), []);

  const spokes = useMemo(
    () =>
      SPOKE_ANGLES.map(({ deg, label }) => {
        const rad = (deg * Math.PI) / 180;
        const p0 = project3D(0, 0, 0);
        const p1 = project3D(Math.sin(rad) * 3.25, 0, Math.cos(rad) * 3.25);
        const pLabel = project3D(Math.sin(rad) * 3.68, 0, Math.cos(rad) * 3.68);
        return { deg, label, p0, p1, pLabel };
      }),
    [],
  );

  // Camera tripod icon at 0° Frontal (distance ~2.35m)
  const cameraModel = useMemo(() => {
    const camZ = 2.42;
    const body = project3D(0, 0.92, camZ);
    const leg1 = project3D(-0.24, 0, camZ + 0.22);
    const leg2 = project3D(0.24, 0, camZ + 0.22);
    const leg3 = project3D(0, 0, camZ - 0.26);
    const lens = project3D(0, 0.92, camZ - 0.22);
    return { body, leg1, leg2, leg3, lens };
  }, []);

  // Bust silhouette at center (rotates with headYawDeg)
  const bustModel = useMemo(() => {
    const yawRad = (headYawDeg * Math.PI) / 180;
    const noseTip = project3D(Math.sin(yawRad) * 0.24, 1.04, Math.cos(yawRad) * 0.24);
    const headCenter = project3D(0, 1.05, 0);
    const base = project3D(0, 0.08, 0);
    const shL = project3D(Math.cos(yawRad) * 0.34, 0.62, -Math.sin(yawRad) * 0.34);
    const shR = project3D(-Math.cos(yawRad) * 0.34, 0.62, Math.sin(yawRad) * 0.34);
    return { noseTip, headCenter, base, shL, shR };
  }, [headYawDeg]);

  // Real-time 3D projection of all 4 studio lamps sorted back-to-front
  const lampItems = useMemo(() => {
    return LIGHT_ORDER.map((role) => {
      const st = lights[role];
      const azRad = (st.azimuth * Math.PI) / 180;
      const elRad = (st.elevation * Math.PI) / 180;
      // Map studio distance (1.5..4.5m) neatly onto 1.5..3.15m diagram radius
      const r = 1.15 + ((st.distance - 1.5) / 3.0) * 2.0;
      const cosEl = Math.cos(elRad);
      const lx = r * cosEl * Math.sin(azRad);
      const lz = r * cosEl * Math.cos(azRad);
      // Map elevation height onto clean 3D pole height
      const ly = Math.max(0.18, 1.02 + r * Math.sin(elRad) * 0.58);

      const floorPt = project3D(lx, 0, lz);
      const headPt = project3D(lx, ly, lz);
      const leg1 = project3D(lx - 0.2, 0, lz + 0.16);
      const leg2 = project3D(lx + 0.2, 0, lz + 0.16);
      const leg3 = project3D(lx, 0, lz - 0.22);

      // Target for light beam cone
      const targetPt =
        role === 'bg'
          ? project3D(Math.sin(azRad) * 0.5, 0.95, -3.1)
          : project3D(0, 1.0, 0);

      // Build soft cone polygon around targetPt perpendicular to beam vector in 2D
      const dx = targetPt.sx - headPt.sx;
      const dy = targetPt.sy - headPt.sy;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      const spread = role === 'bg' ? 22 : st.modifier === 'spot' ? 11 : 18;
      const tipSpread = 4;

      const conePoints = [
        `${(headPt.sx + nx * tipSpread).toFixed(1)},${(headPt.sy + ny * tipSpread).toFixed(1)}`,
        `${(targetPt.sx + nx * spread).toFixed(1)},${(targetPt.sy + ny * spread).toFixed(1)}`,
        `${(targetPt.sx - nx * spread).toFixed(1)},${(targetPt.sy - ny * spread).toFixed(1)}`,
        `${(headPt.sx - nx * tipSpread).toFixed(1)},${(headPt.sy - ny * tipSpread).toFixed(1)}`,
      ].join(' ');

      return {
        role,
        state: st,
        ly,
        floorPt,
        headPt,
        leg1,
        leg2,
        leg3,
        targetPt,
        conePoints,
        kelvinCss: kelvinToCss(st.kelvin),
      };
    }).sort((a, b) => a.headPt.depth - b.headPt.depth);
  }, [lights]);

  const activeLamp = selectedLightId ? lights[selectedLightId] : null;

  const clientToSvg = (clientX: number, clientY: number) => {
    const svgEl = svgRef.current;
    if (!svgEl) return null;
    const rect = svgEl.getBoundingClientRect();
    return {
      sx: ((clientX - rect.left) / Math.max(1, rect.width)) * VIEW_W,
      sy: ((clientY - rect.top) / Math.max(1, rect.height)) * VIEW_H,
    };
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    e.stopPropagation();

    const ptSvg = clientToSvg(e.clientX, e.clientY);
    if (!ptSvg) return;

    const worldPt = unprojectAtY(
      ptSvg.sx + drag.offsetSx,
      ptSvg.sy + drag.offsetSy,
      drag.ly,
    );
    if (!worldPt) return;

    const azDeg = Math.round((Math.atan2(worldPt.x, worldPt.z) * 180) / Math.PI);
    const st = lights[drag.role];
    const cosEl = Math.cos((st.elevation * Math.PI) / 180);

    let nextDist = st.distance;
    if (Math.abs(cosEl) > 0.45) {
      const rHoriz = Math.hypot(worldPt.x, worldPt.z);
      const rDiag = Math.max(1.15, Math.min(3.15, rHoriz / cosEl));
      nextDist = Number((1.5 + ((rDiag - 1.15) / 2.0) * 3.0).toFixed(2));
    }

    onMoveLight(drag.role, azDeg, st.elevation, nextDist);
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragStateRef.current) return;
    e.stopPropagation();
    dragStateRef.current = null;
    setDraggingRole(null);
    if (svgRef.current?.hasPointerCapture(e.pointerId)) {
      svgRef.current.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <aside
      aria-label="Esquema 3D en tiempo real de focos"
      className="pointer-events-auto absolute top-3 right-3 z-20 bg-[#11131a]/92 border border-white/15 rounded-xl shadow-2xl overflow-hidden w-[292px]"
    >
      {/* Header bar */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-display text-xs font-semibold text-white truncate">
            Esquema 3D en vivo
          </span>
          {activeLamp && (
            <span className="text-[11px] font-mono-tabular text-amber-300 shrink-0">
              {activeLamp.azimuth > 0 ? `+${activeLamp.azimuth}°` : `${activeLamp.azimuth}°`}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setMinimized((m) => !m)}
          aria-expanded={!minimized}
          aria-label={minimized ? 'Expandir esquema 3D' : 'Minimizar esquema 3D'}
          className="p-1 text-slate-400 hover:text-white rounded transition-colors"
        >
          {minimized ? (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {!minimized && (
        <div className="relative bg-[#0c0e13]">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            className={`w-full h-auto block select-none touch-none ${
              draggingRole ? 'cursor-grabbing' : ''
            }`}
            onPointerDown={(e) => {
              e.stopPropagation();
              onSelectLight(null);
            }}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={handleSvgPointerUp}
            onPointerCancel={handleSvgPointerUp}
          >
            <defs>
              {LIGHT_ORDER.map((role) => {
                const st = lights[role];
                return (
                  <linearGradient
                    key={`grad-${role}`}
                    id={`cone-grad-${role}`}
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor={kelvinToCss(st.kelvin)} stopOpacity="0.52" />
                    <stop offset="100%" stopColor={kelvinToCss(st.kelvin)} stopOpacity="0.03" />
                  </linearGradient>
                );
              })}
            </defs>

            {/* Studio circular floor disc & distance rings */}
            <path
              d={outerRing}
              fill="#171a23"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.2"
            />
            <path
              d={innerRing}
              fill="none"
              stroke="rgba(255,255,255,0.11)"
              strokeWidth="0.9"
            />

            {/* Radial degree spokes */}
            {spokes.map((s) => (
              <g key={s.deg}>
                <line
                  x1={s.p0.sx}
                  y1={s.p0.sy}
                  x2={s.p1.sx}
                  y2={s.p1.sy}
                  stroke={
                    s.deg === 0 || Math.abs(s.deg) === 90 || s.deg === 180
                      ? 'rgba(255,255,255,0.18)'
                      : 'rgba(255,255,255,0.08)'
                  }
                  strokeWidth={s.deg === 0 ? '1.1' : '0.8'}
                />
                {(s.deg === 0 || s.deg === 45 || s.deg === 90 || s.deg === 135 || s.deg === 180 || s.deg === -90 || s.deg === -45) && (
                  <text
                    x={s.pLabel.sx}
                    y={s.pLabel.sy}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={s.deg === 0 ? '#fbbf24' : 'rgba(203,213,225,0.65)'}
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {s.label}
                  </text>
                )}
              </g>
            ))}

            {/* Central Bust Silhouette */}
            <g>
              <line
                x1={bustModel.base.sx}
                y1={bustModel.base.sy}
                x2={bustModel.headCenter.sx}
                y2={bustModel.headCenter.sy}
                stroke="#475569"
                strokeWidth="3"
              />
              <path
                d={`M ${bustModel.shL.sx.toFixed(1)} ${bustModel.shL.sy.toFixed(1)} Q ${bustModel.headCenter.sx.toFixed(1)} ${(bustModel.headCenter.sy + 11).toFixed(1)} ${bustModel.shR.sx.toFixed(1)} ${bustModel.shR.sy.toFixed(1)} L ${bustModel.base.sx.toFixed(1)} ${bustModel.base.sy.toFixed(1)} Z`}
                fill="#cbd5e1"
                opacity="0.88"
              />
              <circle
                cx={bustModel.headCenter.sx}
                cy={bustModel.headCenter.sy}
                r="7.5"
                fill="#e2e8f0"
                stroke="#0f172a"
                strokeWidth="0.9"
              />
              {/* Face direction indicator */}
              <line
                x1={bustModel.headCenter.sx}
                y1={bustModel.headCenter.sy}
                x2={bustModel.noseTip.sx}
                y2={bustModel.noseTip.sy}
                stroke="#f59e0b"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </g>

            {/* Camera Tripod at 0° Frontal */}
            <g opacity="0.85">
              <line x1={cameraModel.body.sx} y1={cameraModel.body.sy} x2={cameraModel.leg1.sx} y2={cameraModel.leg1.sy} stroke="#94a3b8" strokeWidth="1.1" />
              <line x1={cameraModel.body.sx} y1={cameraModel.body.sy} x2={cameraModel.leg2.sx} y2={cameraModel.leg2.sy} stroke="#94a3b8" strokeWidth="1.1" />
              <line x1={cameraModel.body.sx} y1={cameraModel.body.sy} x2={cameraModel.leg3.sx} y2={cameraModel.leg3.sy} stroke="#94a3b8" strokeWidth="1.1" />
              <rect
                x={cameraModel.body.sx - 6}
                y={cameraModel.body.sy - 4.5}
                width="12"
                height="8"
                rx="1.5"
                fill="#64748b"
                stroke="#e2e8f0"
                strokeWidth="0.8"
              />
              <line
                x1={cameraModel.body.sx}
                y1={cameraModel.body.sy}
                x2={cameraModel.lens.sx}
                y2={cameraModel.lens.sy}
                stroke="#e2e8f0"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </g>

            {/* 4 Studio Lamps (sorted back-to-front) */}
            {lampItems.map((item) => {
              const isSelected = item.role === selectedLightId;
              const isOn = item.state.enabled;
              return (
                <g
                  key={item.role}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelectLight(item.role);
                    const ptSvg = clientToSvg(e.clientX, e.clientY);
                    if (!ptSvg) return;
                    dragStateRef.current = {
                      role: item.role,
                      ly: item.ly,
                      offsetSx: item.headPt.sx - ptSvg.sx,
                      offsetSy: item.headPt.sy - ptSvg.sy,
                    };
                    setDraggingRole(item.role);
                    svgRef.current?.setPointerCapture(e.pointerId);
                  }}
                  className={draggingRole === item.role ? 'cursor-grabbing' : 'cursor-grab'}
                >
                  {/* Light Beam Cone when ON (non-interactive so it never blocks grabs) */}
                  {isOn && (
                    <polygon
                      points={item.conePoints}
                      fill={`url(#cone-grad-${item.role})`}
                      opacity={0.35 + (item.state.intensity / 100) * 0.55}
                      pointerEvents="none"
                    />
                  )}

                  {/* Tripod Legs on Floor */}
                  <line x1={item.floorPt.sx} y1={item.floorPt.sy} x2={item.leg1.sx} y2={item.leg1.sy} stroke="#64748b" strokeWidth="0.9" />
                  <line x1={item.floorPt.sx} y1={item.floorPt.sy} x2={item.leg2.sx} y2={item.leg2.sy} stroke="#64748b" strokeWidth="0.9" />
                  <line x1={item.floorPt.sx} y1={item.floorPt.sy} x2={item.leg3.sx} y2={item.leg3.sy} stroke="#64748b" strokeWidth="0.9" />

                  {/* Vertical Stand Pole + wide invisible drag hit stroke */}
                  <line
                    x1={item.floorPt.sx}
                    y1={item.floorPt.sy}
                    x2={item.headPt.sx}
                    y2={item.headPt.sy}
                    stroke="transparent"
                    strokeWidth="12"
                  />
                  <line
                    x1={item.floorPt.sx}
                    y1={item.floorPt.sy}
                    x2={item.headPt.sx}
                    y2={item.headPt.sy}
                    stroke={isSelected ? '#fbbf24' : '#94a3b8'}
                    strokeWidth={isSelected ? '1.6' : '1.1'}
                  />

                  {/* Selection Halo */}
                  {isSelected && (
                    <circle
                      cx={item.headPt.sx}
                      cy={item.headPt.sy}
                      r="9.5"
                      fill="none"
                      stroke={item.state.uiColor}
                      strokeWidth="1.4"
                      strokeDasharray="2.5 2"
                    />
                  )}

                  {/* Wide invisible hit target for easy dragging */}
                  <circle
                    cx={item.headPt.sx}
                    cy={item.headPt.sy}
                    r="14"
                    fill="transparent"
                  />

                  {/* Lamp Head Housing */}
                  <circle
                    cx={item.headPt.sx}
                    cy={item.headPt.sy}
                    r={isSelected ? 5.8 : 4.8}
                    fill={isOn ? item.kelvinCss : '#334155'}
                    stroke={item.state.uiColor}
                    strokeWidth={isSelected ? '2' : '1.4'}
                  />

                  {/* Lamp Label */}
                  <text
                    x={item.headPt.sx}
                    y={item.headPt.sy - 11}
                    textAnchor="middle"
                    fill={isSelected ? '#ffffff' : 'rgba(226,232,240,0.82)'}
                    fontSize="8.5"
                    fontWeight={isSelected ? '700' : '500'}
                    fontFamily="DM Sans, sans-serif"
                    pointerEvents="none"
                  >
                    {item.state.shortLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </aside>
  );
};
