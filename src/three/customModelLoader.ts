import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export interface LoadedCustomBust {
  group: THREE.Group;
  setSkinTint: (enabled: boolean) => void;
  dispose: () => void;
}

const SKIN_TINT_COLOR = new THREE.Color(0xebbfa9);

/**
 * Parses an uploaded 3D model (.glb, .gltf, .obj, .fbx, .stl), normalizes its scale & pivot
 * so it stands cleanly atop the studio pedestal (y = 0.67 to y = 1.71, face centered at ~1.46),
 * enables real-time shadows, and keeps envMapIntensity = 0 for authentic darkroom silhouettes.
 */
export async function parseCustomModelBuffer(
  fileName: string,
  buffer: ArrayBuffer,
  initialSkinTint: boolean,
): Promise<LoadedCustomBust> {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  let rootObj: THREE.Object3D;

  if (ext === 'glb' || ext === 'gltf') {
    const loader = new GLTFLoader();
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    loader.setDRACOLoader(dracoLoader);
    loader.setMeshoptDecoder(MeshoptDecoder);
    try {
      const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
        loader.parse(buffer.slice(0), '', resolve, reject);
      });
      rootObj = gltf.scene;
    } finally {
      dracoLoader.dispose();
    }
  } else if (ext === 'obj') {
    const text = new TextDecoder().decode(buffer);
    const loader = new OBJLoader();
    rootObj = loader.parse(text);
  } else if (ext === 'fbx') {
    const loader = new FBXLoader();
    rootObj = loader.parse(buffer.slice(0), '');
  } else if (ext === 'stl') {
    const loader = new STLLoader();
    const geo = loader.parse(buffer.slice(0));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      color: 0xd9d4ce,
      roughness: 0.56,
      metalness: 0.0,
      envMapIntensity: 0.0,
    });
    rootObj = new THREE.Mesh(geo, mat);
  } else {
    throw new Error('Formato no compatible. Usa .glb, .gltf, .obj, .fbx o .stl.');
  }

  // Wrap inside a clean pivot group
  const wrapper = new THREE.Group();
  wrapper.name = 'CustomUploadedBust';
  wrapper.add(rootObj);

  // Align bundled human_male_head.glb (+X forward in export) to face studio camera (+Z)
  if (fileName.toLowerCase().includes('human_male_head')) {
    rootObj.rotation.y = -Math.PI / 2;
  }

  // Measure raw bounds and normalize onto pedestal top (y = 0.67, height = 1.04m)
  rootObj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rootObj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const targetHeight = 1.04;
  const maxDim = Math.max(size.y, 0.0001);
  const uniformScale = targetHeight / maxDim;

  rootObj.scale.multiplyScalar(uniformScale);
  rootObj.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(rootObj);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  // Place centered in X/Z and resting cleanly on top of studio plinth (y = 0.665)
  rootObj.position.x -= scaledCenter.x;
  rootObj.position.z -= scaledCenter.z;
  rootObj.position.y += 0.665 - scaledBox.min.y;

  // Track original material colors so Skin Tint can be toggled cleanly
  const materialRecords: Array<{
    mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
    originalColor: THREE.Color;
    hadMap: boolean;
  }> = [];

  wrapper.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;

      const mats = Array.isArray(child.material) ? child.material : [child.material];
      const converted = mats.map((m) => {
        if (
          m instanceof THREE.MeshStandardMaterial ||
          m instanceof THREE.MeshPhysicalMaterial
        ) {
          m.envMapIntensity = 0.0;
          if (!m.roughnessMap) {
            m.roughness = Math.max(0.42, Math.min(0.75, m.roughness));
          }
          m.metalness = Math.min(0.05, m.metalness);
          materialRecords.push({
            mat: m,
            originalColor: m.color.clone(),
            hadMap: Boolean(m.map),
          });
          return m;
        }

        // Convert basic/lambert/phong materials into PBR Standard for studio lighting
        const std = new THREE.MeshStandardMaterial({
          color: 'color' in m && m.color instanceof THREE.Color ? m.color.clone() : new THREE.Color(0xd8d3cd),
          map: 'map' in m ? (m.map as THREE.Texture | null) : null,
          roughness: 0.56,
          metalness: 0.0,
          envMapIntensity: 0.0,
        });
        materialRecords.push({
          mat: std,
          originalColor: std.color.clone(),
          hadMap: Boolean(std.map),
        });
        return std;
      });

      child.material = Array.isArray(child.material) ? converted : converted[0];
    }
  });

  const setSkinTint = (enabled: boolean) => {
    materialRecords.forEach(({ mat, originalColor }) => {
      if (enabled) {
        // Blend original gray/clay shading with warm skin tone while preserving eye/dark details
        const lum = originalColor.r * 0.3 + originalColor.g * 0.59 + originalColor.b * 0.11;
        const isDarkIrisOrLash = lum < 0.22;
        if (isDarkIrisOrLash) {
          mat.color.copy(originalColor);
        } else {
          mat.color.copy(originalColor).multiply(SKIN_TINT_COLOR).lerp(SKIN_TINT_COLOR, 0.45);
        }
      } else {
        mat.color.copy(originalColor);
      }
      mat.needsUpdate = true;
    });
  };

  setSkinTint(initialSkinTint);

  const dispose = () => {
    wrapper.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m && typeof m.dispose === 'function') {
            if ('map' in m && m.map) (m.map as THREE.Texture).dispose();
            if ('normalMap' in m && m.normalMap) (m.normalMap as THREE.Texture).dispose();
            if ('roughnessMap' in m && m.roughnessMap) (m.roughnessMap as THREE.Texture).dispose();
            m.dispose();
          }
        });
      }
    });
  };

  return { group: wrapper, setSkinTint, dispose };
}
