import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LoadedCustomBust, parseCustomModelBuffer } from '../three/customModelLoader';
import { createPortraitBust, SculptedBustRig } from '../three/headSculpt';
import {
  createStudioEnvironment,
  createStudioLampRig,
  FACE_TARGET,
  sphericalToWorld,
  StudioLampRig,
} from '../three/studioRig';
import { CameraPresetId, LightRole, StudioLightState } from '../types/studio';
import { StudioPlan3D } from './StudioPlan3D';

interface CameraPose {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_POSES: Record<CameraPresetId, CameraPose> = {
  portrait: {
    pos: new THREE.Vector3(-0.22, 1.44, 1.68),
    target: new THREE.Vector3(0, 1.38, 0.02),
  },
  threequarter: {
    pos: new THREE.Vector3(-2.05, 1.88, 3.15),
    target: new THREE.Vector3(0, 1.3, -0.1),
  },
  top: {
    pos: new THREE.Vector3(0, 6.2, 1.35),
    target: new THREE.Vector3(0, 1.2, -0.35),
  },
  profile: {
    pos: new THREE.Vector3(-2.15, 1.5, 0.55),
    target: new THREE.Vector3(0, 1.42, 0),
  },
};

export interface CustomModelPayload {
  fileName: string;
  buffer: ArrayBuffer;
  version: number;
  isDefault?: boolean;
}

export const ZOOM_MIN_DIST = 0.85;
export const ZOOM_MAX_DIST = 7.8;

export function zoomToDistance(zoomPct: number): number {
  const t = THREE.MathUtils.clamp(zoomPct, 0, 100) / 100;
  return ZOOM_MAX_DIST * Math.pow(ZOOM_MIN_DIST / ZOOM_MAX_DIST, t);
}

export function distanceToZoom(dist: number): number {
  const clamped = THREE.MathUtils.clamp(dist, ZOOM_MIN_DIST, ZOOM_MAX_DIST);
  const t = Math.log(clamped / ZOOM_MAX_DIST) / Math.log(ZOOM_MIN_DIST / ZOOM_MAX_DIST);
  return Math.round(THREE.MathUtils.clamp(t * 100, 0, 100));
}

export interface StudioViewportProps {
  lights: Record<LightRole, StudioLightState>;
  selectedLightId: LightRole | null;
  headYawDeg: number;
  ambientLevel: number;
  cameraPreset: CameraPresetId;
  cameraPresetTrigger: number;
  cameraZoom: number;
  zoomRequestId: number;
  onSyncZoom: (zoomPct: number) => void;
  customModel: CustomModelPayload | null;
  customSkinTint: boolean;
  isModelLoading?: boolean;
  captureRef?: React.MutableRefObject<(() => string | null) | null>;
  shutterFlash?: boolean;
  onCustomModelError: (msg: string) => void;
  onSelectLight: (id: LightRole | null) => void;
  onMoveLight: (id: LightRole, azimuth: number, elevation: number, distance: number) => void;
}

interface ScreenBadge {
  id: LightRole;
  shortLabel: string;
  enabled: boolean;
  uiColor: string;
  x: number;
  y: number;
  visible: boolean;
}

const LIGHT_ORDER: LightRole[] = ['key', 'fill', 'rim', 'bg'];

// Pre-allocated math helpers outside render loop
const _projVec = new THREE.Vector3();
const _headWorld = new THREE.Vector3(0, 1.42, 0);
const _chestWorld = new THREE.Vector3(0, 0.98, 0);
const _headProj = new THREE.Vector3();
const _chestProj = new THREE.Vector3();
const _badgeWorld = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _dragPlane = new THREE.Plane();
const _hitPoint = new THREE.Vector3();
const _prevHitPoint = new THREE.Vector3();
const _deltaWorld = new THREE.Vector3();
const _tangentAz = new THREE.Vector3();
const _tangentEl = new THREE.Vector3();
const _lampPos = new THREE.Vector3();

export const StudioViewport: React.FC<StudioViewportProps> = ({
  lights,
  selectedLightId,
  headYawDeg,
  ambientLevel,
  cameraPreset,
  cameraPresetTrigger,
  cameraZoom,
  zoomRequestId,
  onSyncZoom,
  customModel,
  customSkinTint,
  isModelLoading = false,
  captureRef,
  shutterFlash = false,
  onCustomModelError,
  onSelectLight,
  onMoveLight,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [hoveredLightId, setHoveredLightId] = useState<LightRole | null>(null);
  const [draggingLightId, setDraggingLightId] = useState<LightRole | null>(null);
  const [badges, setBadges] = useState<ScreenBadge[]>([]);

  // Mutable refs so React state updates never recreate WebGLRenderer
  const lightsRef = useRef(lights);
  lightsRef.current = lights;

  const selectedRef = useRef<LightRole | null>(selectedLightId);
  selectedRef.current = selectedLightId;

  const hoveredRef = useRef<LightRole | null>(hoveredLightId);
  hoveredRef.current = hoveredLightId;

  const onSelectRef = useRef(onSelectLight);
  onSelectRef.current = onSelectLight;

  const onMoveRef = useRef(onMoveLight);
  onMoveRef.current = onMoveLight;

  const onSyncZoomRef = useRef(onSyncZoom);
  onSyncZoomRef.current = onSyncZoom;

  const cameraZoomRef = useRef<number>(cameraZoom);
  cameraZoomRef.current = cameraZoom;

  const lastSyncedZoomRef = useRef<number>(cameraZoom);
  lastSyncedZoomRef.current = cameraZoom;

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    requestRender: () => void;
    bustRig: SculptedBustRig;
    customBust: LoadedCustomBust | null;
    hemiLight: THREE.HemisphereLight;
    lampRigs: Record<LightRole, StudioLampRig>;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    transitionTargetPose: CameraPose | null;
    updateBadges: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Software WebGL probe (per Three.js skill directive)
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c0d11);
    scene.fog = new THREE.FogExp2(0x0c0d11, 0.048);

    // Mandatory RoomEnvironment PMREM with minimal spill so skin/hair go true black when lights are OFF
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.08;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
    camera.position.copy(CAMERA_POSES.threequarter.pos);

    const controls = new OrbitControls(camera, canvas);
    controls.target.copy(CAMERA_POSES.threequarter.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.85;
    controls.maxDistance = 8.5;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.update();

    // Subtle studio room ambient fill (controllable from 0% to 30%)
    const hemiLight = new THREE.HemisphereLight(0xcbd5e1, 0x1e1b18, 0);
    scene.add(hemiLight);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const envRig = createStudioEnvironment(maxAnisotropy);
    scene.add(envRig.group);

    const bustRig = createPortraitBust(maxAnisotropy);
    bustRig.subjectGroup.visible = false;
    scene.add(bustRig.group);

    // Create 4 interactive studio lights
    const lampRigs = {} as Record<LightRole, StudioLampRig>;
    const hitProxies: THREE.Object3D[] = [];
    LIGHT_ORDER.forEach((role) => {
      const rig = createStudioLampRig(lightsRef.current[role], isSoftwareGl);
      lampRigs[role] = rig;
      scene.add(rig.spotLight);
      scene.add(rig.targetObj);
      scene.add(rig.fixtureGroup);
      scene.add(rig.aimLine);
      hitProxies.push(rig.hitProxy);
      rig.updateFromState(
        lightsRef.current[role],
        selectedRef.current === role,
        false,
      );
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Projected 2D screen badges for 3D lights (only shown when hovered/selected & never occluding face/bust)
    const updateBadges = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.updateMatrixWorld();

      const distHead = camera.position.distanceTo(_headWorld);
      const distChest = camera.position.distanceTo(_chestWorld);
      const fovRad = THREE.MathUtils.degToRad(camera.fov);
      const pxPerMeterHead = h / (2 * Math.tan(fovRad / 2) * Math.max(0.4, distHead));
      const pxPerMeterChest = h / (2 * Math.tan(fovRad / 2) * Math.max(0.4, distChest));

      _headProj.copy(_headWorld).project(camera);
      _chestProj.copy(_chestWorld).project(camera);
      const hx = ((_headProj.x + 1) / 2) * w;
      const hy = ((-_headProj.y + 1) / 2) * h;
      const cx = ((_chestProj.x + 1) / 2) * w;
      const cy = ((-_chestProj.y + 1) / 2) * h;

      const headSafeX = 0.34 * pxPerMeterHead + 44;
      const headSafeY = 0.40 * pxPerMeterHead + 28;
      const chestSafeX = 0.42 * pxPerMeterChest + 44;
      const chestSafeY = 0.34 * pxPerMeterChest + 24;

      const next: ScreenBadge[] = LIGHT_ORDER.map((role) => {
        const st = lightsRef.current[role];
        const rig = lampRigs[role];
        _badgeWorld.copy(rig.headGroup.position);
        _badgeWorld.y += 0.34;
        _projVec.copy(_badgeWorld).project(camera);

        const inFront = _projVec.z >= -1 && _projVec.z <= 1;
        const sx = ((_projVec.x + 1) / 2) * w;
        const sy = ((-_projVec.y + 1) / 2) * h;

        const distBadge = camera.position.distanceTo(_badgeWorld);
        const behindBust = distBadge > distHead - 0.14;
        const overlapsHead =
          behindBust &&
          _headProj.z >= -1 &&
          _headProj.z <= 1 &&
          Math.abs(sx - hx) < headSafeX &&
          Math.abs(sy - hy) < headSafeY;
        const overlapsChest =
          behindBust &&
          _chestProj.z >= -1 &&
          _chestProj.z <= 1 &&
          Math.abs(sx - cx) < chestSafeX &&
          Math.abs(sy - cy) < chestSafeY;

        const isActiveOrHovered =
          selectedRef.current === role || hoveredRef.current === role;

        const visible =
          isActiveOrHovered &&
          inFront &&
          !overlapsHead &&
          !overlapsChest &&
          sx > 36 &&
          sx < w - 36 &&
          sy > 60 &&
          sy < h - 90;

        return {
          id: role,
          shortLabel: st.shortLabel,
          enabled: st.enabled,
          uiColor: st.uiColor,
          x: sx,
          y: sy,
          visible,
        };
      });
      setBadges(next);
    };

    // On-demand rendering with software-WebGL pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let transitionTargetPose: CameraPose | null = null;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        renderDirty = false;
        const dt = Math.min(0.1, (now - lastTime) / 1000);
        lastTime = now;

        // Smooth camera preset transition
        if (transitionTargetPose) {
          if (isSoftwareGl) {
            camera.position.copy(transitionTargetPose.pos);
            controls.target.copy(transitionTargetPose.target);
            transitionTargetPose = null;
          } else {
            const lambda = 9;
            camera.position.x = THREE.MathUtils.damp(
              camera.position.x,
              transitionTargetPose.pos.x,
              lambda,
              dt,
            );
            camera.position.y = THREE.MathUtils.damp(
              camera.position.y,
              transitionTargetPose.pos.y,
              lambda,
              dt,
            );
            camera.position.z = THREE.MathUtils.damp(
              camera.position.z,
              transitionTargetPose.pos.z,
              lambda,
              dt,
            );
            controls.target.x = THREE.MathUtils.damp(
              controls.target.x,
              transitionTargetPose.target.x,
              lambda,
              dt,
            );
            controls.target.y = THREE.MathUtils.damp(
              controls.target.y,
              transitionTargetPose.target.y,
              lambda,
              dt,
            );
            controls.target.z = THREE.MathUtils.damp(
              controls.target.z,
              transitionTargetPose.target.z,
              lambda,
              dt,
            );

            if (
              camera.position.distanceTo(transitionTargetPose.pos) < 0.01 &&
              controls.target.distanceTo(transitionTargetPose.target) < 0.01
            ) {
              camera.position.copy(transitionTargetPose.pos);
              controls.target.copy(transitionTargetPose.target);
              transitionTargetPose = null;
            } else {
              renderDirty = true;
            }
          }
        }

        const changed = controls.update();
        if (changed && !isSoftwareGl) {
          renderDirty = true;
        }

        const currentZoom = distanceToZoom(camera.position.distanceTo(controls.target));
        if (currentZoom !== lastSyncedZoomRef.current) {
          lastSyncedZoomRef.current = currentZoom;
          onSyncZoomRef.current(currentZoom);
        }

        renderer.render(scene, camera);
        updateBadges();

        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    // Raycasting & 3D Lamp Drag Interaction
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let activeDragId: LightRole | null = null;
    let downEmpty = false;
    let downClientX = 0;
    let downClientY = 0;
    let lastHoverCheck = 0;

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitProxies, false);

      if (hits.length > 0) {
        downEmpty = false;
        const lightId = hits[0].object.userData.lightId as LightRole;
        activeDragId = lightId;
        setDraggingLightId(lightId);
        onSelectRef.current(lightId);
        controls.enabled = false;
        transitionTargetPose = null;

        const st = lightsRef.current[lightId];
        _lampPos.copy(sphericalToWorld(st.azimuth, st.elevation, st.distance));
        camera.getWorldDirection(_camDir);
        _dragPlane.setFromNormalAndCoplanarPoint(_camDir, _lampPos);
        raycaster.ray.intersectPlane(_dragPlane, _prevHitPoint);

        canvas.setPointerCapture(e.pointerId);
      } else {
        downEmpty = true;
        downClientX = e.clientX;
        downClientY = e.clientY;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      updateNdc(e.clientX, e.clientY);

      if (activeDragId) {
        raycaster.setFromCamera(pointerNdc, camera);
        if (raycaster.ray.intersectPlane(_dragPlane, _hitPoint)) {
          _deltaWorld.copy(_hitPoint).sub(_prevHitPoint);
          _prevHitPoint.copy(_hitPoint);

          const st = lightsRef.current[activeDragId];
          let nextAz = st.azimuth;
          let nextEl = st.elevation;
          let nextDist = st.distance;

          camera.getWorldDirection(_camDir);

          if (_camDir.y < -0.65) {
            // Overhead / top-down view: map directly on horizontal XZ plane
            const relX = _hitPoint.x - FACE_TARGET.x;
            const relZ = _hitPoint.z - FACE_TARGET.z;
            nextAz = THREE.MathUtils.radToDeg(Math.atan2(relX, relZ));
            nextDist = THREE.MathUtils.clamp(Math.hypot(relX, relZ), 1.5, 4.5);
          } else {
            // Spherical tangent mapping so dragging always feels continuous around 360°
            const azRad = THREE.MathUtils.degToRad(st.azimuth);
            const elRad = THREE.MathUtils.degToRad(st.elevation);

            _tangentAz.set(Math.cos(azRad), 0, -Math.sin(azRad));
            _tangentEl.set(
              -Math.sin(elRad) * Math.sin(azRad),
              Math.cos(elRad),
              -Math.sin(elRad) * Math.cos(azRad),
            );

            const azProj = _deltaWorld.dot(_tangentAz);
            const elProj = _deltaWorld.dot(_tangentEl);

            // Prevent stall at exact ±90° silhouette limb by blending radial screen horizontal motion
            const rightAxis = new THREE.Vector3().crossVectors(_camDir, camera.up).normalize();
            const screenRightDelta = _deltaWorld.dot(rightAxis);
            const limbFactor = 1 - Math.min(1, Math.abs(rightAxis.dot(_tangentAz)));
            const azDeltaDeg =
              ((azProj + screenRightDelta * limbFactor * 0.45) / Math.max(1.2, st.distance)) *
              (180 / Math.PI) *
              1.15;

            const elDeltaDeg =
              ((elProj + _deltaWorld.y * 0.35) / Math.max(1.2, st.distance)) *
              (180 / Math.PI);

            nextAz = st.azimuth + azDeltaDeg;
            // Wrap azimuth into [-180, 180]
            if (nextAz > 180) nextAz -= 360;
            if (nextAz < -180) nextAz += 360;

            const minEl = activeDragId === 'key' || activeDragId === 'fill' ? -80 : -32;
            nextEl = THREE.MathUtils.clamp(st.elevation + elDeltaDeg, minEl, 78);
          }

          onMoveRef.current(
            activeDragId,
            Math.round(nextAz),
            Math.round(nextEl),
            Number(nextDist.toFixed(2)),
          );
        }
        return;
      }

      // Hover detection (throttled ~25fps)
      const now = performance.now();
      if (now - lastHoverCheck < 40) return;
      lastHoverCheck = now;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitProxies, false);
      const hitId = hits.length > 0 ? (hits[0].object.userData.lightId as LightRole) : null;
      if (hitId !== hoveredRef.current) {
        hoveredRef.current = hitId;
        setHoveredLightId(hitId);
        LIGHT_ORDER.forEach((role) => {
          lampRigs[role].updateFromState(
            lightsRef.current[role],
            selectedRef.current === role,
            hitId === role,
          );
        });
        requestRender();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (activeDragId) {
        activeDragId = null;
        setDraggingLightId(null);
        controls.enabled = true;
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } else if (downEmpty) {
        downEmpty = false;
        const movedPx = Math.hypot(e.clientX - downClientX, e.clientY - downClientY);
        if (movedPx < 6 && selectedRef.current !== null) {
          onSelectRef.current(null);
        }
      }
    };

    const onControlsStart = () => {
      transitionTargetPose = null;
    };
    const onControlsChange = () => {
      requestRender();
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    controls.addEventListener('start', onControlsStart);
    controls.addEventListener('change', onControlsChange);

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    sceneRefs.current = {
      scene,
      requestRender,
      bustRig,
      customBust: null,
      hemiLight,
      lampRigs,
      camera,
      controls,
      get transitionTargetPose() {
        return transitionTargetPose;
      },
      set transitionTargetPose(pose: CameraPose | null) {
        transitionTargetPose = pose;
      },
      updateBadges,
    };

    if (captureRef) {
      captureRef.current = () => {
        LIGHT_ORDER.forEach((role) => {
          lampRigs[role].updateFromState(lightsRef.current[role], false, false);
        });
        renderer.render(scene, camera);
        const dataUrl = renderer.domElement.toDataURL('image/png');
        LIGHT_ORDER.forEach((role) => {
          lampRigs[role].updateFromState(
            lightsRef.current[role],
            selectedRef.current === role,
            hoveredRef.current === role,
          );
        });
        requestRender();
        return dataUrl;
      };
    }

    requestRender();

    return () => {
      if (captureRef) {
        captureRef.current = null;
      }
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('change', onControlsChange);
      controls.dispose();
      envRig.dispose();
      bustRig.dispose();
      if (sceneRefs.current?.customBust) {
        scene.remove(sceneRefs.current.customBust.group);
        sceneRefs.current.customBust.dispose();
      }
      LIGHT_ORDER.forEach((r) => lampRigs[r].dispose());
      envRT.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
      sceneRefs.current = null;
    };
  }, []);

  // Sync light states & selection without tearing down WebGL
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    LIGHT_ORDER.forEach((role) => {
      refs.lampRigs[role].updateFromState(
        lights[role],
        selectedLightId === role,
        hoveredLightId === role,
      );
    });
    refs.requestRender();
  }, [lights, selectedLightId, hoveredLightId]);

  // Sync bust head yaw rotation
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const yawRad = THREE.MathUtils.degToRad(headYawDeg);
    refs.bustRig.group.rotation.y = yawRad;
    if (refs.customBust) {
      refs.customBust.group.rotation.y = yawRad;
    }
    refs.requestRender();
  }, [headYawDeg]);

  // Load or clear custom 3D model (.glb / .gltf / .obj / .fbx / .stl)
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    let cancelled = false;

    const cleanupPrevious = () => {
      if (refs.customBust) {
        refs.scene.remove(refs.customBust.group);
        refs.customBust.dispose();
        refs.customBust = null;
      }
    };

    if (!customModel) {
      cleanupPrevious();
      refs.bustRig.subjectGroup.visible = !isModelLoading;
      refs.requestRender();
      return;
    }

    parseCustomModelBuffer(customModel.fileName, customModel.buffer, customSkinTint)
      .then((loaded) => {
        if (cancelled) {
          loaded.dispose();
          return;
        }
        cleanupPrevious();
        loaded.group.rotation.y = refs.bustRig.group.rotation.y;
        refs.scene.add(loaded.group);
        refs.customBust = loaded;
        refs.bustRig.subjectGroup.visible = false;
        refs.requestRender();
      })
      .catch((err) => {
        if (!cancelled) {
          refs.bustRig.subjectGroup.visible = true;
          refs.requestRender();
          onCustomModelError(
            err instanceof Error ? err.message : 'No se pudo cargar el archivo 3D.',
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [customModel, isModelLoading]);

  // Sync skin tint toggle on loaded custom model
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || !refs.customBust) return;
    refs.customBust.setSkinTint(customSkinTint);
    refs.requestRender();
  }, [customSkinTint]);

  // Sync ambient studio room light
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.hemiLight.intensity = (ambientLevel / 100) * 1.1;
    refs.requestRender();
  }, [ambientLevel]);

  // Trigger smooth camera preset transition
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || cameraPresetTrigger === 0) return;
    const targetPose = CAMERA_POSES[cameraPreset];
    refs.transitionTargetPose = {
      pos: targetPose.pos.clone(),
      target: targetPose.target.clone(),
    };
    refs.requestRender();
  }, [cameraPreset, cameraPresetTrigger]);

  // Apply explicit Zoom slider change to camera distance along current view ray
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || zoomRequestId === 0) return;
    refs.transitionTargetPose = null;
    const dir = refs.camera.position.clone().sub(refs.controls.target);
    if (dir.lengthSq() < 0.0001) {
      dir.set(0, 0, 1);
    } else {
      dir.normalize();
    }
    const zoomVal = cameraZoomRef.current;
    const nextDist = zoomToDistance(zoomVal);
    refs.camera.position.copy(refs.controls.target).addScaledVector(dir, nextDist);
    lastSyncedZoomRef.current = zoomVal;
    refs.controls.update();
    refs.requestRender();
  }, [zoomRequestId]);

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-[#0c0d11]"
      style={{
        cursor: draggingLightId ? 'grabbing' : hoveredLightId ? 'grab' : 'default',
      }}
    >
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Projected 3D Light Labels (selectable DOM elements over canvas) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
        {badges.map((b) => {
          if (!b.visible) return null;
          const isSelected = b.id === selectedLightId;
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => onSelectLight(b.id)}
              style={{
                transform: `translate3d(${b.x}px, ${b.y}px, 0) translate(-50%, -100%)`,
              }}
              className={`pointer-events-auto absolute top-0 left-0 px-2.5 py-1 rounded-md text-xs font-medium tracking-tight transition-colors duration-150 whitespace-nowrap border flex items-center gap-1.5 ${
                isSelected
                  ? 'bg-[#181b23]/95 text-white border-amber-400/80 shadow-md'
                  : 'bg-[#12141a]/88 text-slate-300 border-white/15 hover:border-white/35 hover:text-white'
              }`}
            >
              <span
                className="w-2 h-2 rounded-sm shrink-0"
                style={{
                  backgroundColor: b.enabled ? b.uiColor : '#4b5563',
                }}
              />
              <span>{b.shortLabel}</span>
              <span className="text-[10px] font-mono-tabular text-slate-400">
                {b.enabled ? 'ON' : 'OFF'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Top-Right Real-Time 3D Studio Lighting Scheme Mini-Diagram */}
      <StudioPlan3D
        lights={lights}
        selectedLightId={selectedLightId}
        headYawDeg={headYawDeg}
        onSelectLight={onSelectLight}
        onMoveLight={onMoveLight}
      />

      {/* Camera Shutter Flash Feedback */}
      {shutterFlash && (
        <div className="pointer-events-none absolute inset-0 z-25 bg-white/35 transition-opacity duration-150" />
      )}

      {/* Subtle Model Loading Indicator */}
      {isModelLoading && !customModel && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="px-4 py-2 rounded-lg bg-[#13151c]/90 border border-white/12 text-xs font-medium text-slate-200 shadow-lg">
            Cargando busto 3D...
          </div>
        </div>
      )}

      {/* WebGL Context Lost Graceful Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0c0d11] text-center p-6">
          <div className="max-w-md border border-white/10 bg-[#15171e] rounded-xl p-6">
            <h2 className="font-display text-lg font-semibold text-white mb-2">
              Contexto 3D pausado
            </h2>
            <p className="text-sm text-slate-400">
              El navegador suspendió temporalmente la vista WebGL. Recarga la página si no se
              restaura automáticamente.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
