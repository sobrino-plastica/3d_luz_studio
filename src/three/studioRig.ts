import * as THREE from 'three';
import { kelvinToHex } from '../data/presets';
import { LightModifier, LightRole, StudioLightState } from '../types/studio';
import { createStudioFloorTexture } from './textures';

export const FACE_TARGET = new THREE.Vector3(0, 1.46, 0.02);

export function sphericalToWorld(
  azimuthDeg: number,
  elevationDeg: number,
  distance: number,
): THREE.Vector3 {
  const az = THREE.MathUtils.degToRad(azimuthDeg);
  const el = THREE.MathUtils.degToRad(elevationDeg);
  const cosEl = Math.cos(el);
  const sinEl = Math.sin(el);
  const minY = 0.14;
  const rawY = FACE_TARGET.y + distance * sinEl;
  const effectiveDist =
    rawY < minY && sinEl < -0.05
      ? Math.min(distance, (FACE_TARGET.y - minY) / -sinEl)
      : distance;

  return new THREE.Vector3(
    FACE_TARGET.x + effectiveDist * cosEl * Math.sin(az),
    Math.max(minY, FACE_TARGET.y + effectiveDist * sinEl),
    FACE_TARGET.z + effectiveDist * cosEl * Math.cos(az),
  );
}

export interface StudioLampRig {
  id: LightRole;
  spotLight: THREE.SpotLight;
  targetObj: THREE.Object3D;
  fixtureGroup: THREE.Group;
  headGroup: THREE.Group;
  standGroup: THREE.Group;
  hitProxy: THREE.Mesh;
  selectionRing: THREE.Mesh;
  aimLine: THREE.Line;
  emitterMat: THREE.MeshStandardMaterial;
  modifierGroups: Record<LightModifier, THREE.Group>;
  updateFromState: (state: StudioLightState, isSelected: boolean, isHovered: boolean) => void;
  dispose: () => void;
}

export interface StudioEnvironmentRig {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Creates the photographic studio floor (with angle protractor & distance rings)
 * and a curved dark cyclorama backdrop behind the bust.
 */
export function createStudioEnvironment(maxAnisotropy: number): StudioEnvironmentRig {
  const group = new THREE.Group();
  group.name = 'StudioEnvironment';

  const floorTex = createStudioFloorTexture(maxAnisotropy);
  const floorGeo = new THREE.PlaneGeometry(12, 12);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.88,
    metalness: 0.06,
    envMapIntensity: 0.1,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Curved Cyclorama backdrop (sin-fin) behind subject at z = -3.85
  const cycShape = new THREE.Shape();
  cycShape.moveTo(0, 0);
  cycShape.lineTo(1.2, 0);
  cycShape.quadraticCurveTo(0, 0, 0, 1.3);
  cycShape.lineTo(0, 5.2);

  const cycPoints = cycShape.getPoints(32);
  const cycWidth = 8.4;
  const cycSegs = cycPoints.length - 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= cycSegs; i++) {
    const pt = cycPoints[i];
    // pt.x goes forward toward subject, pt.y goes up
    const z = -3.85 + pt.x;
    const y = Math.max(0.012, pt.y + 0.012);
    const v = i / cycSegs;

    positions.push(-cycWidth / 2, y, z);
    uvs.push(0, v);
    positions.push(cycWidth / 2, y, z);
    uvs.push(1, v);

    if (i < cycSegs) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, d, a, d, c);
    }
  }

  const cycGeo = new THREE.BufferGeometry();
  cycGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  cycGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  cycGeo.setIndex(indices);
  cycGeo.computeVertexNormals();

  const cycMat = new THREE.MeshStandardMaterial({
    color: 0x3b4050,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.0,
    side: THREE.DoubleSide,
  });
  const cycMesh = new THREE.Mesh(cycGeo, cycMat);
  cycMesh.receiveShadow = true;
  group.add(cycMesh);

  const dispose = () => {
    floorGeo.dispose();
    floorMat.dispose();
    floorTex.dispose();
    cycGeo.dispose();
    cycMat.dispose();
  };

  return { group, dispose };
}

/**
 * Builds a composite procedural studio light stand + modifier housing (Softbox, Spot, Beauty Dish),
 * interactive raycast hit proxy, selection ring, and SpotLight.
 */
export function createStudioLampRig(
  initialState: StudioLightState,
  isSoftwareGl: boolean,
): StudioLampRig {
  const id = initialState.id;

  // Real Three.js SpotLight (key, fill, and rim cast shadows including steep -80° nadir shadows)
  const spotLight = new THREE.SpotLight(0xffffff, 1, 18, Math.PI / 5, 0.7, 1.5);
  const canCastShadow = id === 'key' || id === 'fill' || id === 'rim';
  spotLight.castShadow = canCastShadow;
  if (canCastShadow) {
    const mapRes = id === 'key' && !isSoftwareGl ? 2048 : 1024;
    spotLight.shadow.mapSize.width = mapRes;
    spotLight.shadow.mapSize.height = mapRes;
    spotLight.shadow.camera.near = 0.25;
    spotLight.shadow.camera.far = 9.5;
    spotLight.shadow.bias = -0.00025;
    spotLight.shadow.normalBias = 0.018;
    spotLight.shadow.radius = 3.2;
  }

  const targetObj = new THREE.Object3D();
  targetObj.position.copy(FACE_TARGET);
  spotLight.target = targetObj;

  const fixtureGroup = new THREE.Group();
  fixtureGroup.name = `LampFixture_${id}`;

  const headGroup = new THREE.Group();
  fixtureGroup.add(headGroup);

  // Shared materials for lamp hardware
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e212a,
    roughness: 0.45,
    metalness: 0.65,
    envMapIntensity: 0.65,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xbec5d1,
    roughness: 0.22,
    metalness: 0.9,
    envMapIntensity: 0.95,
  });

  const accentColor = new THREE.Color(initialState.uiColor);
  const emitterMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 1.2,
    roughness: 0.3,
    metalness: 0.0,
  });

  // 1. Softbox modifier assembly (faces +Z in headGroup local space, since lookAt aims +Z)
  const softboxGroup = new THREE.Group();
  const sbShroudGeo = new THREE.CylinderGeometry(0.32, 0.11, 0.24, 4, 1);
  sbShroudGeo.rotateY(Math.PI / 4);
  sbShroudGeo.rotateX(Math.PI / 2);
  const sbShroud = new THREE.Mesh(sbShroudGeo, bodyMat);
  sbShroud.position.z = 0.02;
  softboxGroup.add(sbShroud);

  const sbDiffuserGeo = new THREE.PlaneGeometry(0.42, 0.42);
  const sbDiffuser = new THREE.Mesh(sbDiffuserGeo, emitterMat);
  sbDiffuser.position.z = 0.145;
  softboxGroup.add(sbDiffuser);

  const sbBackCap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 16), bodyMat);
  sbBackCap.rotation.x = Math.PI / 2;
  sbBackCap.position.z = -0.14;
  softboxGroup.add(sbBackCap);
  headGroup.add(softboxGroup);

  // 2. Hard Fresnel Spot / Barn-doors modifier assembly
  const spotGroup = new THREE.Group();
  const spotBarrelGeo = new THREE.CylinderGeometry(0.095, 0.088, 0.28, 24);
  spotBarrelGeo.rotateX(Math.PI / 2);
  const spotBarrel = new THREE.Mesh(spotBarrelGeo, bodyMat);
  spotGroup.add(spotBarrel);

  const spotRingGeo = new THREE.TorusGeometry(0.095, 0.012, 10, 24);
  const spotRing = new THREE.Mesh(spotRingGeo, chromeMat);
  spotRing.position.z = 0.14;
  spotGroup.add(spotRing);

  const spotLensGeo = new THREE.CircleGeometry(0.082, 24);
  const spotLens = new THREE.Mesh(spotLensGeo, emitterMat);
  spotLens.position.z = 0.142;
  spotGroup.add(spotLens);

  // 4 Barn doors
  const doorGeo = new THREE.BoxGeometry(0.14, 0.075, 0.008);
  const doorPositions: Array<[number, number, number, number]> = [
    [0, 0.125, -0.55, 0],
    [0, -0.125, 0.55, 0],
    [0.125, 0, 0, 0.55],
    [-0.125, 0, 0, -0.55],
  ];
  doorPositions.forEach(([dx, dy, rx, ry], idx) => {
    const door = new THREE.Mesh(doorGeo, bodyMat);
    door.position.set(dx, dy, 0.17);
    if (idx >= 2) door.rotation.z = Math.PI / 2;
    door.rotation.x += rx;
    door.rotation.y += ry;
    spotGroup.add(door);
  });
  headGroup.add(spotGroup);

  // 3. Parabolic Beauty Dish modifier assembly
  const dishGroup = new THREE.Group();
  const dishConeGeo = new THREE.CylinderGeometry(0.24, 0.07, 0.13, 32, 1, true);
  dishConeGeo.rotateX(Math.PI / 2);
  const dishConeMat = bodyMat.clone();
  dishConeMat.side = THREE.DoubleSide;
  const dishCone = new THREE.Mesh(dishConeGeo, dishConeMat);
  dishCone.position.z = 0.05;
  dishGroup.add(dishCone);

  const dishEmitGeo = new THREE.CircleGeometry(0.225, 32);
  const dishEmit = new THREE.Mesh(dishEmitGeo, emitterMat);
  dishEmit.position.z = 0.11;
  dishGroup.add(dishEmit);

  const dishCapGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.02, 24);
  dishCapGeo.rotateX(Math.PI / 2);
  const dishCap = new THREE.Mesh(dishCapGeo, chromeMat);
  dishCap.position.z = 0.125;
  dishGroup.add(dishCap);
  headGroup.add(dishGroup);

  const modifierGroups: Record<LightModifier, THREE.Group> = {
    softbox: softboxGroup,
    spot: spotGroup,
    beautydish: dishGroup,
  };

  // U-Yoke bracket around head
  const yokeGeo = new THREE.TorusGeometry(0.13, 0.01, 8, 20, Math.PI);
  const yokeMesh = new THREE.Mesh(yokeGeo, chromeMat);
  yokeMesh.rotation.z = Math.PI;
  yokeMesh.position.y = -0.04;
  headGroup.add(yokeMesh);

  // Selection & hover ring around fixture
  const ringGeo = new THREE.RingGeometry(0.27, 0.305, 40);
  const ringMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const selectionRing = new THREE.Mesh(ringGeo, ringMat);
  selectionRing.position.z = 0.08;
  headGroup.add(selectionRing);

  // Invisible hit proxy on layer 1 for effortless mouse/touch raycasting
  const hitGeo = new THREE.SphereGeometry(0.36, 16, 12);
  const hitMat = new THREE.MeshBasicMaterial({
    visible: false,
  });
  const hitProxy = new THREE.Mesh(hitGeo, hitMat);
  hitProxy.layers.enable(1);
  hitProxy.userData.lightId = id;
  headGroup.add(hitProxy);

  // Telescoping floor stand (lives in fixtureGroup root, drops from head down to floor y = 0)
  const standGroup = new THREE.Group();
  const poleGeo = new THREE.CylinderGeometry(0.015, 0.02, 1, 12);
  const poleMesh = new THREE.Mesh(poleGeo, bodyMat);
  standGroup.add(poleMesh);

  // Tripod 3-leg base
  for (let i = 0; i < 3; i++) {
    const legAngle = (i / 3) * Math.PI * 2;
    const legGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.36, 8);
    const leg = new THREE.Mesh(legGeo, bodyMat);
    leg.rotation.z = Math.PI / 2 - 0.35;
    leg.rotation.y = legAngle;
    leg.position.set(Math.cos(legAngle) * 0.14, 0.08, -Math.sin(legAngle) * 0.14);
    standGroup.add(leg);
  }
  fixtureGroup.add(standGroup);

  // Aiming beam line (shown when selected)
  const aimGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, 1),
  ]);
  const aimMat = new THREE.LineBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.45,
  });
  const aimLine = new THREE.Line(aimGeo, aimMat);

  const updateFromState = (
    state: StudioLightState,
    isSelected: boolean,
    isHovered: boolean,
  ) => {
    const worldPos = sphericalToWorld(state.azimuth, state.elevation, state.distance);
    spotLight.position.copy(worldPos);

    if (id === 'bg') {
      // Background light sits behind bust and aims squarely at cyclorama wall behind the silhouette
      const azRad = THREE.MathUtils.degToRad(state.azimuth);
      const aimX = THREE.MathUtils.clamp(Math.sin(azRad) * 0.6, -1.8, 1.8);
      const aimY = THREE.MathUtils.clamp(1.48 + (state.elevation / 60) * 0.55, 0.7, 2.8);
      targetObj.position.set(aimX, aimY, -3.75);
      // Keep lamp low enough behind shoulders/plinth if near 180° so it doesn't poke into portrait frame
      if (Math.abs(state.azimuth) > 150 && worldPos.y < 1.65) {
        spotLight.position.y = Math.min(worldPos.y, 1.15);
      }
    } else {
      targetObj.position.copy(FACE_TARGET);
    }

    // Position head at worldPos and aim +Z toward targetObj
    headGroup.position.copy(worldPos);
    headGroup.lookAt(targetObj.position);

    // Hide stand pole if near camera front axis (|az| < 22° and front) so it never blocks portrait camera
    const isNearCameraAxis = Math.abs(state.azimuth) < 22 && state.elevation > -35;
    standGroup.visible = !isNearCameraAxis && worldPos.y > 0.35;
    if (standGroup.visible) {
      const standHeight = Math.max(0.2, worldPos.y - 0.12);
      poleMesh.scale.y = standHeight;
      poleMesh.position.set(worldPos.x, standHeight / 2, worldPos.z);
      // Offset tripod legs to match X/Z
      standGroup.children.forEach((child, idx) => {
        if (idx > 0) {
          const legAngle = ((idx - 1) / 3) * Math.PI * 2;
          child.position.set(
            worldPos.x + Math.cos(legAngle) * 0.14,
            0.08,
            worldPos.z - Math.sin(legAngle) * 0.14,
          );
        }
      });
    }

    // Active modifier geometry visibility
    (Object.keys(modifierGroups) as LightModifier[]).forEach((mod) => {
      modifierGroups[mod].visible = state.modifier === mod;
    });

    // SpotLight physical parameters
    const kelvinColor = kelvinToHex(state.kelvin);
    spotLight.color.setHex(kelvinColor);

    if (id === 'bg') {
      spotLight.angle = THREE.MathUtils.degToRad(state.modifier === 'spot' ? 32 : 56);
      spotLight.penumbra = state.modifier === 'spot' ? 0.55 : 0.96;
    } else if (state.modifier === 'softbox') {
      spotLight.angle = THREE.MathUtils.degToRad(40);
      spotLight.penumbra = 0.92;
    } else if (state.modifier === 'beautydish') {
      spotLight.angle = THREE.MathUtils.degToRad(32);
      spotLight.penumbra = 0.62;
    } else {
      spotLight.angle = THREE.MathUtils.degToRad(22);
      spotLight.penumbra = 0.25;
    }

    // Physically calibrated intensity scaling for distance^2 decay
    const baseGain = id === 'bg' ? 88 : 24;
    const actualDist = worldPos.distanceTo(FACE_TARGET);
    const distanceComp = Math.pow(actualDist / 2.4, 1.35);
    spotLight.intensity = state.enabled
      ? (state.intensity / 100) * baseGain * distanceComp
      : 0;
    spotLight.decay = id === 'bg' ? 1.15 : 1.4;

    // Emitter face glow
    if (state.enabled) {
      emitterMat.color.setHex(0xffffff);
      emitterMat.emissive.setHex(kelvinColor);
      emitterMat.emissiveIntensity = 0.35 + (state.intensity / 100) * 1.45;
    } else {
      emitterMat.color.setHex(0x374151);
      emitterMat.emissive.setHex(0x000000);
      emitterMat.emissiveIntensity = 0;
    }

    // Selection ring & aim line
    ringMat.opacity = isSelected ? 0.92 : isHovered ? 0.52 : 0;
    aimLine.visible = isSelected;
    if (isSelected) {
      const posAttr = aimLine.geometry.attributes.position as THREE.BufferAttribute;
      posAttr.setXYZ(0, worldPos.x, worldPos.y, worldPos.z);
      posAttr.setXYZ(1, targetObj.position.x, targetObj.position.y, targetObj.position.z);
      posAttr.needsUpdate = true;
      aimMat.opacity = state.enabled ? 0.45 : 0.2;
    }
  };

  const dispose = () => {
    fixtureGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    aimGeo.dispose();
    aimMat.dispose();
  };

  return {
    id,
    spotLight,
    targetObj,
    fixtureGroup,
    headGroup,
    standGroup,
    hitProxy,
    selectionRing,
    aimLine,
    emitterMat,
    modifierGroups,
    updateFromState,
    dispose,
  };
}
