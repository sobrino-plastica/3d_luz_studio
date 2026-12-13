import * as THREE from 'three';
import {
  createContactShadowTexture,
  createEyeballTexture,
  createFacialSkinTextures,
  createHairStrandTextures,
} from './textures';

export interface SculptedBustRig {
  group: THREE.Group;
  subjectGroup: THREE.Group;
  dispose: () => void;
}

function gaussian3(
  x: number,
  y: number,
  z: number,
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
): number {
  const dx = (x - cx) / sx;
  const dy = (y - cy) / sy;
  const dz = (z - cz) / sz;
  return Math.exp(-(dx * dx + dy * dy + dz * dz));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Sculpts the young woman's portrait head matching the reference bust:
 * heart-shaped jawline, petite rounded chin, upturned petite nose,
 * softly parted Cupid's-bow lips, and blue-grey almond eyes.
 */
function createReferenceFemaleHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 144, 108, -Math.PI / 2, Math.PI * 2);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x;
    const ny = v.y;
    const nz = v.z;

    let x = nx * 0.162;
    let y = ny * 0.226;
    let z = nz * 0.194;

    // Gentle cranial fullness
    const craniumBack = smoothstep(-0.1, 0.45, ny) * smoothstep(0.3, -0.45, nz);
    x *= 1 + craniumBack * 0.05;
    z -= craniumBack * 0.014;

    // Delicate heart-shaped lower face tapering smoothly to petite chin
    const lowerFace = smoothstep(0.14, -0.94, ny);
    const frontMask = smoothstep(-0.35, 0.42, nz);
    const jawTaper = 1 - lowerFace * 0.49 * (0.68 + 0.32 * frontMask);
    x *= jawTaper;

    // Subtle brow arch
    const browL = gaussian3(nx, ny, nz, 0.28, 0.18, 0.915, 0.2, 0.06, 0.18);
    const browR = gaussian3(nx, ny, nz, -0.28, 0.18, 0.915, 0.2, 0.06, 0.18);
    z += (browL + browR) * 0.008;

    // Orbital contours around almond eyes (ny ~ 0.055)
    const socketL = gaussian3(nx, ny, nz, 0.28, 0.055, 0.94, 0.145, 0.082, 0.18);
    const socketR = gaussian3(nx, ny, nz, -0.28, 0.055, 0.94, 0.145, 0.082, 0.18);
    z -= (socketL + socketR) * 0.02;

    // Petite upturned nose (delicate concave bridge + rounded tip + neat nostrils)
    const nasionDip = gaussian3(nx, ny, nz, 0, 0.08, 0.985, 0.075, 0.05, 0.14);
    const nasalBridge =
      gaussian3(nx, ny, nz, 0, -0.04, 0.985, 0.054, 0.14, 0.2) *
      smoothstep(0.16, -0.13, ny);
    const nasalTip = gaussian3(nx, ny, nz, 0, -0.165, 0.97, 0.065, 0.054, 0.2);
    const nostrilL = gaussian3(nx, ny, nz, 0.082, -0.195, 0.95, 0.046, 0.036, 0.15);
    const nostrilR = gaussian3(nx, ny, nz, -0.082, -0.195, 0.95, 0.046, 0.036, 0.15);
    const subNasale = gaussian3(nx, ny, nz, 0, -0.245, 0.945, 0.085, 0.028, 0.15);

    z -= nasionDip * 0.005;
    z += nasalBridge * 0.025 + nasalTip * 0.041 + (nostrilL + nostrilR) * 0.015;
    y += nasalTip * 0.004; // subtle retroussé lift
    z -= subNasale * 0.007;

    // Soft youthful cheekbones
    const cheekL = gaussian3(nx, ny, nz, 0.42, -0.1, 0.83, 0.24, 0.16, 0.26);
    const cheekR = gaussian3(nx, ny, nz, -0.42, -0.1, 0.83, 0.24, 0.16, 0.26);
    z += (cheekL + cheekR) * 0.017;
    x += Math.sign(nx) * (cheekL + cheekR) * 0.005;

    const midCheekL = gaussian3(nx, ny, nz, 0.34, -0.29, 0.83, 0.22, 0.15, 0.24);
    const midCheekR = gaussian3(nx, ny, nz, -0.34, -0.29, 0.83, 0.22, 0.15, 0.24);
    z += (midCheekL + midCheekR) * 0.008;

    // Softly parted Cupid's-bow lips (matching reference's expressive parted mouth)
    const philtrum = gaussian3(nx, ny, nz, 0, -0.285, 0.945, 0.032, 0.042, 0.16);
    const bowLift = Math.exp(-Math.pow((Math.abs(nx) - 0.052) / 0.042, 2)) * 0.008;
    const upperLip = gaussian3(nx, ny - bowLift, nz, 0, -0.338, 0.92, 0.132, 0.034, 0.2);
    const lipPart = gaussian3(nx, ny, nz, 0, -0.372, 0.905, 0.115, 0.016, 0.2);
    const lowerLip = gaussian3(nx, ny, nz, 0, -0.415, 0.885, 0.118, 0.039, 0.2);
    const chinCurve = gaussian3(nx, ny, nz, 0, -0.495, 0.85, 0.14, 0.036, 0.18);

    z -= philtrum * 0.004;
    z += upperLip * 0.019;
    z -= lipPart * 0.014;
    z += lowerLip * 0.021;
    z -= chinCurve * 0.009;

    // Petite delicate chin
    const chin = gaussian3(nx, ny, nz, 0, -0.68, 0.7, 0.16, 0.105, 0.25);
    z += chin * 0.016;
    y -= chin * 0.004;

    const neckEntry = smoothstep(-0.66, -0.98, ny) * smoothstep(0.4, -0.6, nz);
    y += neckEntry * 0.014;

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

function createEyeAssembly(
  side: 1 | -1,
  eyeMat: THREE.Material,
  skinMat: THREE.Material,
  lashMat: THREE.Material,
): THREE.Group {
  const eyeGroup = new THREE.Group();
  const eyeX = side * 0.045;
  const eyeY = 1.472;
  const eyeZ = 0.165;

  const eyeGeo = new THREE.SphereGeometry(0.0192, 32, 24);
  eyeGeo.rotateY(-Math.PI / 2);
  const eyeball = new THREE.Mesh(eyeGeo, eyeMat);
  eyeball.position.set(eyeX, eyeY, eyeZ);
  eyeball.rotation.y = side * 0.02;
  eyeGroup.add(eyeball);

  const upperLidCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(eyeX - side * 0.019, eyeY - 0.002, eyeZ + 0.012),
    new THREE.Vector3(eyeX - side * 0.005, eyeY + 0.0072, eyeZ + 0.0192),
    new THREE.Vector3(eyeX + side * 0.011, eyeY + 0.0062, eyeZ + 0.0172),
    new THREE.Vector3(eyeX + side * 0.02, eyeY - 0.001, eyeZ + 0.009),
  ]);
  eyeGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(upperLidCurve, 18, 0.0046, 8, false), skinMat),
  );

  const lowerLidCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(eyeX - side * 0.018, eyeY - 0.003, eyeZ + 0.012),
    new THREE.Vector3(eyeX + side * 0.001, eyeY - 0.007, eyeZ + 0.0188),
    new THREE.Vector3(eyeX + side * 0.019, eyeY - 0.002, eyeZ + 0.009),
  ]);
  eyeGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(lowerLidCurve, 14, 0.0033, 8, false), skinMat),
  );

  // Feathered upper lashes
  const lashCount = 15;
  for (let i = 0; i < lashCount; i++) {
    const t = i / (lashCount - 1);
    const pt = upperLidCurve.getPointAt(0.08 + t * 0.88);
    const sweepOut = side * (0.0015 + t * 0.0065);
    const lift = 0.0045 + Math.sin(t * Math.PI) * 0.0035;
    const lashCurve = new THREE.CatmullRomCurve3([
      pt.clone().add(new THREE.Vector3(0, -0.001, 0.002)),
      pt.clone().add(new THREE.Vector3(sweepOut * 0.5, lift * 0.45, 0.0055)),
      pt.clone().add(new THREE.Vector3(sweepOut, lift, 0.0072)),
    ]);
    eyeGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(lashCurve, 6, 0.0008, 4, false), lashMat),
    );
  }

  // Subtle lower outer lashes
  for (let i = 0; i < 8; i++) {
    const t = 0.25 + (i / 7) * 0.7;
    const pt = lowerLidCurve.getPointAt(t);
    const lashCurve = new THREE.CatmullRomCurve3([
      pt.clone().add(new THREE.Vector3(0, 0.001, 0.002)),
      pt.clone().add(new THREE.Vector3(side * 0.002, -0.0032, 0.0045)),
    ]);
    eyeGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(lashCurve, 4, 0.00055, 4, false), lashMat),
    );
  }

  return eyeGroup;
}

/**
 * Builds a sculpted, ZBrush-style beveled hair strap/ribbon along a 3D Catmull-Rom curve
 * with tapered ends and optional twist along the curve tangent.
 */
function createSculptedHairStrap(
  points: THREE.Vector3[],
  widthRadius: number,
  thicknessRatio = 0.36,
  tubularSegments = 36,
  taperStart = true,
  taperEnd = true,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const radialSegments = 8; // clean sculpted facet edges like the ZBrush hair straps in the reference
  const geo = new THREE.TubeGeometry(curve, tubularSegments, widthRadius, radialSegments, false);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const center = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const radialOut = new THREE.Vector3();
  const sideAxis = new THREE.Vector3();

  const headAnchor = new THREE.Vector3(0, 1.48, -0.02);
  const ringSize = radialSegments + 1;

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, center);
    curve.getTangentAt(t, tangent).normalize();

    radialOut.copy(center).sub(headAnchor);
    if (radialOut.lengthSq() < 0.0001) radialOut.set(0, 0, -1);
    radialOut.normalize();
    sideAxis.crossVectors(tangent, radialOut).normalize();

    let scale = 1.0;
    if (taperStart) {
      scale *= 0.42 + 0.58 * smoothstep(0.0, 0.22, t);
    }
    if (taperEnd) {
      scale *= 1.0 - smoothstep(0.62, 1.0, t) * 0.88;
    }

    for (let j = 0; j < ringSize; j++) {
      const idx = i * ringSize + j;
      v.fromBufferAttribute(pos, idx).sub(center);

      const alongRadial = v.dot(radialOut);
      const alongSide = v.dot(sideAxis);
      const alongTan = v.dot(tangent);

      v.copy(center)
        .addScaledVector(radialOut, alongRadial * thicknessRatio * scale)
        .addScaledVector(sideAxis, alongSide * scale)
        .addScaledVector(tangent, alongTan * scale);

      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Replicates the reference girl's sculpted updo hairstyle:
 * - Diagonal side-swept layered fringe across the forehead (from viewer-left high temple to viewer-right ear)
 * - Coiled chignon bun wrapped softly at the back of the head (exposing neck & shoulders)
 * - Two iconic wavy S-curved front tendrils hanging past the jawline toward the collarbones
 */
function createUpdoHairGroup(hairMat: THREE.Material): THREE.Group {
  const hairGroup = new THREE.Group();
  hairGroup.name = 'UpdoHair';

  // 1. Base Hair Cap underneath sculpted straps (prevents any scalp gaps)
  const capGeo = new THREE.SphereGeometry(1, 72, 54, -Math.PI / 2, Math.PI * 2);
  const pos = capGeo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x;
    const ny = v.y;
    const nz = v.z;

    // Diagonal swept hairline: higher on viewer-left (-X), swooping down toward +X ear
    const sweptLine = 0.44 - nx * 0.22;
    const faceOpen = smoothstep(-0.02, 0.48, nz) * smoothstep(sweptLine + 0.08, sweptLine - 0.34, ny);

    let x = nx * 0.172;
    let y = ny * 0.24;
    let z = nz * 0.205;

    x *= 1 - faceOpen * 0.18;
    z -= faceOpen * 0.048;

    // Tuck base neatly into nape above neck
    const napeTuck = smoothstep(-0.35, -0.95, ny) * smoothstep(0.25, -0.45, nz);
    x *= 1 - napeTuck * 0.22;
    z += napeTuck * 0.015;

    pos.setXYZ(i, x, y, z);
  }
  capGeo.computeVertexNormals();

  const capMesh = new THREE.Mesh(capGeo, hairMat);
  capMesh.position.set(0, 1.472, -0.012);
  capMesh.castShadow = true;
  capMesh.receiveShadow = true;
  hairGroup.add(capMesh);

  // 2. Diagonal Side-Swept Layered Fringe Straps (8 overlapping ribbons across forehead & crown)
  const fringeSpecs: Array<{ pts: Array<[number, number, number]>; w: number }> = [
    {
      pts: [
        [-0.14, 1.635, 0.06],
        [-0.04, 1.615, 0.145],
        [0.06, 1.565, 0.155],
        [0.145, 1.515, 0.09],
        [0.175, 1.465, -0.01],
      ],
      w: 0.024,
    },
    {
      pts: [
        [-0.135, 1.66, 0.045],
        [-0.03, 1.645, 0.135],
        [0.075, 1.59, 0.14],
        [0.16, 1.53, 0.075],
        [0.185, 1.47, -0.035],
      ],
      w: 0.025,
    },
    {
      pts: [
        [-0.12, 1.685, 0.025],
        [-0.01, 1.675, 0.115],
        [0.095, 1.615, 0.12],
        [0.175, 1.545, 0.05],
        [0.19, 1.475, -0.065],
      ],
      w: 0.026,
    },
    {
      pts: [
        [-0.1, 1.71, 0.0],
        [0.01, 1.7, 0.085],
        [0.115, 1.635, 0.09],
        [0.185, 1.555, 0.015],
        [0.185, 1.47, -0.1],
      ],
      w: 0.027,
    },
    {
      pts: [
        [-0.07, 1.725, -0.03],
        [0.04, 1.715, 0.05],
        [0.135, 1.645, 0.05],
        [0.19, 1.555, -0.03],
        [0.175, 1.455, -0.14],
      ],
      w: 0.028,
    },
    {
      pts: [
        [-0.03, 1.735, -0.06],
        [0.07, 1.715, 0.01],
        [0.15, 1.64, 0.005],
        [0.188, 1.54, -0.075],
        [0.155, 1.435, -0.17],
      ],
      w: 0.028,
    },
    // Left-side temple sweep tucking back toward ear/chignon
    {
      pts: [
        [-0.13, 1.65, 0.055],
        [-0.172, 1.56, 0.03],
        [-0.185, 1.46, -0.045],
        [-0.16, 1.38, -0.13],
      ],
      w: 0.026,
    },
    {
      pts: [
        [-0.11, 1.685, 0.02],
        [-0.172, 1.6, -0.02],
        [-0.188, 1.49, -0.1],
        [-0.145, 1.39, -0.18],
      ],
      w: 0.028,
    },
  ];

  fringeSpecs.forEach((s) => {
    const mesh = new THREE.Mesh(
      createSculptedHairStrap(
        s.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
        s.w,
        0.42,
        32,
        false,
        false,
      ),
      hairMat,
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    hairGroup.add(mesh);
  });

  // 3. Coiled Sculpted Chignon / Rear Updo Bun (layered coils wrapped at back & nape)
  const chignonSpecs: Array<{ pts: Array<[number, number, number]>; w: number }> = [
    // Upper crown back sweep
    {
      pts: [
        [0.02, 1.73, -0.1],
        [0.11, 1.67, -0.14],
        [0.17, 1.56, -0.145],
        [0.13, 1.42, -0.19],
        [0.02, 1.36, -0.215],
      ],
      w: 0.036,
    },
    {
      pts: [
        [-0.02, 1.73, -0.1],
        [-0.11, 1.67, -0.14],
        [-0.165, 1.55, -0.15],
        [-0.12, 1.41, -0.195],
        [-0.01, 1.35, -0.215],
      ],
      w: 0.036,
    },
    // Mid-back chignon coils
    {
      pts: [
        [0.155, 1.48, -0.09],
        [0.15, 1.42, -0.17],
        [0.06, 1.365, -0.225],
        [-0.05, 1.365, -0.225],
        [-0.135, 1.415, -0.18],
      ],
      w: 0.04,
    },
    {
      pts: [
        [0.14, 1.54, -0.11],
        [0.13, 1.48, -0.195],
        [0.04, 1.435, -0.235],
        [-0.06, 1.44, -0.23],
        [-0.14, 1.49, -0.17],
      ],
      w: 0.042,
    },
    {
      pts: [
        [0.11, 1.61, -0.14],
        [0.09, 1.55, -0.21],
        [0.0, 1.515, -0.24],
        [-0.09, 1.54, -0.21],
        [-0.12, 1.6, -0.14],
      ],
      w: 0.042,
    },
    // Lower nape bun roll (sits cleanly above the bare neck)
    {
      pts: [
        [0.12, 1.38, -0.12],
        [0.09, 1.325, -0.195],
        [0.0, 1.305, -0.215],
        [-0.09, 1.325, -0.195],
        [-0.12, 1.38, -0.12],
      ],
      w: 0.038,
    },
  ];

  chignonSpecs.forEach((s) => {
    const mesh = new THREE.Mesh(
      createSculptedHairStrap(
        s.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
        s.w,
        0.52,
        32,
        false,
        false,
      ),
      hairMat,
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    hairGroup.add(mesh);
  });

  // 4. Two Iconic S-Curved Face-Framing Tendrils (exact flow from reference portrait!)
  const leftTendrilPts = [
    new THREE.Vector3(-0.145, 1.62, 0.065),
    new THREE.Vector3(-0.17, 1.5, 0.075),
    new THREE.Vector3(-0.17, 1.37, 0.085),
    new THREE.Vector3(-0.135, 1.24, 0.095),
    new THREE.Vector3(-0.12, 1.13, 0.095),
    new THREE.Vector3(-0.145, 1.03, 0.092),
  ];
  const leftTendril = new THREE.Mesh(
    createSculptedHairStrap(leftTendrilPts, 0.022, 0.34, 40, false, true),
    hairMat,
  );
  leftTendril.castShadow = true;
  leftTendril.receiveShadow = true;
  hairGroup.add(leftTendril);

  const rightTendrilPts = [
    new THREE.Vector3(0.14, 1.59, 0.075),
    new THREE.Vector3(0.168, 1.46, 0.08),
    new THREE.Vector3(0.165, 1.33, 0.088),
    new THREE.Vector3(0.125, 1.21, 0.105),
    new THREE.Vector3(0.085, 1.11, 0.12),
    new THREE.Vector3(0.045, 1.045, 0.132),
  ];
  const rightTendril = new THREE.Mesh(
    createSculptedHairStrap(rightTendrilPts, 0.023, 0.34, 40, false, true),
    hairMat,
  );
  rightTendril.castShadow = true;
  rightTendril.receiveShadow = true;
  hairGroup.add(rightTendril);

  return hairGroup;
}

function createSculptedEar(side: 1 | -1, material: THREE.Material): THREE.Group {
  const earGroup = new THREE.Group();
  const outerShape = new THREE.Shape();
  outerShape.moveTo(0, 0.032);
  outerShape.bezierCurveTo(0.02, 0.036, 0.025, 0.01, 0.02, -0.014);
  outerShape.bezierCurveTo(0.014, -0.032, 0.002, -0.038, -0.005, -0.025);
  outerShape.bezierCurveTo(-0.01, -0.014, -0.008, 0.021, 0, 0.032);

  const earGeo = new THREE.ExtrudeGeometry(outerShape, {
    steps: 1,
    depth: 0.009,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 4,
  });
  earGeo.center();

  const earMesh = new THREE.Mesh(earGeo, material);
  earMesh.castShadow = true;
  earMesh.receiveShadow = true;
  if (side === -1) earMesh.scale.x = -1;
  earGroup.add(earMesh);

  earGroup.position.set(side * 0.158, 1.432, -0.02);
  earGroup.rotation.y = side * 0.24;
  earGroup.rotation.z = side * -0.06;
  return earGroup;
}

/**
 * Slender feminine neck, collarbones, bare rounded shoulders, and upper chest.
 */
function createBareShouldersNeckGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.078, 0.3, 0.56, 72, 36);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = (v.y + 0.28) / 0.56;
    const angle = Math.atan2(v.z, v.x);
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    const shoulderBlend = smoothstep(0.52, 0.0, t);
    const neckBlend = smoothstep(0.3, 0.86, t);

    const rx = THREE.MathUtils.lerp(0.285, 0.068, neckBlend) + shoulderBlend * 0.055;
    const rz = THREE.MathUtils.lerp(0.145, 0.072, neckBlend);

    let x = cosA * rx;
    let z = sinA * rz + neckBlend * 0.012;
    let y = v.y;

    // Graceful rounded shoulder drop
    y -= shoulderBlend * Math.pow(Math.abs(cosA), 2.1) * 0.078;

    // Subtle sternocleidomastoid line on slender neck
    const scmL = gaussian3(cosA, t, sinA, 0.45, 0.64, 0.85, 0.3, 0.24, 0.35);
    const scmR = gaussian3(cosA, t, sinA, -0.45, 0.64, 0.85, 0.3, 0.24, 0.35);
    z += (scmL + scmR) * 0.005;

    // Delicate collarbones
    const clavL = gaussian3(cosA, t, sinA, 0.46, 0.34, 0.85, 0.4, 0.065, 0.28);
    const clavR = gaussian3(cosA, t, sinA, -0.46, 0.34, 0.85, 0.4, 0.065, 0.28);
    z += (clavL + clavR) * 0.008;

    const notch = gaussian3(cosA, t, sinA, 0, 0.35, 0.96, 0.16, 0.075, 0.2);
    z -= notch * 0.007;

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Off-the-shoulder draped bust bodice matching the reference sculpture silhouette.
 */
function createDrapedBodiceGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.305, 0.215, 0.34, 72, 24);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = (v.y + 0.17) / 0.34; // 0 bottom -> 1 top neckline
    const angle = Math.atan2(v.z, v.x);
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    let rx = THREE.MathUtils.lerp(0.22, 0.325, smoothstep(0, 0.85, t));
    let rz = THREE.MathUtils.lerp(0.14, 0.175, smoothstep(0, 0.85, t));

    // Gentle bust fullness on front (+Z)
    const bustFront = smoothstep(0.1, 0.95, sinA) * smoothstep(0.15, 0.72, t) * smoothstep(1.0, 0.6, t);
    rz += bustFront * 0.042;

    // Diagonal sculptural drapery folds
    const foldWave = Math.sin(t * 14 + cosA * 3.5 + sinA * 2.0) * 0.006 * smoothstep(0.95, 0.2, t);
    rx += foldWave;
    rz += foldWave;

    const x = cosA * rx;
    const z = sinA * rz;
    // Soft scoop neckline dipping gently at front & back
    const y = v.y - smoothstep(0.65, 1.0, t) * Math.pow(Math.abs(cosA), 1.8) * 0.032;

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the realistic, warm skin-toned female studio portrait bust inspired by the reference sculpture,
 * grounded on a matte studio plinth at y = 0.
 */
export function createPortraitBust(maxAnisotropy: number): SculptedBustRig {
  const group = new THREE.Group();
  group.name = 'PortraitBust';

  const subjectGroup = new THREE.Group();
  subjectGroup.name = 'DefaultSubjectBust';
  group.add(subjectGroup);

  const { albedoMap, roughnessMap, bumpMap } = createFacialSkinTextures(maxAnisotropy);
  const { hairMap, hairBump } = createHairStrandTextures(maxAnisotropy);
  const eyeTex = createEyeballTexture(maxAnisotropy);
  const shadowTex = createContactShadowTexture();

  const faceMat = new THREE.MeshPhysicalMaterial({
    map: albedoMap,
    roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
    clearcoat: 0.08,
    clearcoatRoughness: 0.58,
    sheen: 0.22,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xf6cab8),
    bumpMap,
    bumpScale: 0.0008,
    envMapIntensity: 0.0,
  });

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xe5b9a3),
    roughness: 0.54,
    metalness: 0.0,
    clearcoat: 0.06,
    clearcoatRoughness: 0.62,
    sheen: 0.2,
    sheenRoughness: 0.74,
    sheenColor: new THREE.Color(0xf6cab8),
    bumpMap,
    bumpScale: 0.0008,
    envMapIntensity: 0.0,
  });

  const hairMat = new THREE.MeshPhysicalMaterial({
    map: hairMap,
    bumpMap: hairBump,
    bumpScale: 0.0026,
    roughness: 0.46,
    metalness: 0.03,
    sheen: 0.52,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color(0xe8d5ba),
    envMapIntensity: 0.0,
  });

  const bodiceMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xc8afa1),
    roughness: 0.78,
    metalness: 0.0,
    envMapIntensity: 0.0,
  });

  const lashMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x16110e),
    roughness: 0.65,
    metalness: 0.0,
    envMapIntensity: 0.0,
  });

  const eyeMat = new THREE.MeshPhysicalMaterial({
    map: eyeTex,
    roughness: 0.05,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 0.02,
  });

  // 1. Head
  const headGeo = createReferenceFemaleHeadGeometry();
  const headMesh = new THREE.Mesh(headGeo, faceMat);
  headMesh.position.set(0, 1.46, 0);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  subjectGroup.add(headMesh);

  // 2 & 3. Blue-Grey Almond Eyes + Eyelids + Lashes
  subjectGroup.add(createEyeAssembly(1, eyeMat, skinMat, lashMat));
  subjectGroup.add(createEyeAssembly(-1, eyeMat, skinMat, lashMat));

  // 4. Sculpted Updo Hair (diagonal fringe, rear coiled bun, 2 S-curved tendrils)
  subjectGroup.add(createUpdoHairGroup(hairMat));

  // 5 & 6. Ears (left ear subtly visible behind tendril just like reference)
  subjectGroup.add(createSculptedEar(1, skinMat));
  subjectGroup.add(createSculptedEar(-1, skinMat));

  // 7. Slender Neck & Bare Shoulders
  const neckGeo = createBareShouldersNeckGeometry();
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.position.set(0, 1.045, -0.015);
  neckMesh.castShadow = true;
  neckMesh.receiveShadow = true;
  subjectGroup.add(neckMesh);

  // 8. Off-the-shoulder Draped Bodice Bust
  const bodiceGeo = createDrapedBodiceGeometry();
  const bodiceMesh = new THREE.Mesh(bodiceGeo, bodiceMat);
  bodiceMesh.position.set(0, 0.85, -0.012);
  bodiceMesh.castShadow = true;
  bodiceMesh.receiveShadow = true;
  subjectGroup.add(bodiceMesh);

  // 9. Studio Pedestal Plinth (grounded at y = 0)
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x161820,
    roughness: 0.45,
    metalness: 0.5,
    envMapIntensity: 0.25,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x262934,
    roughness: 0.3,
    metalness: 0.75,
    envMapIntensity: 0.4,
  });

  const plinthTopRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.16, 0.045, 48),
    collarMat,
  );
  plinthTopRing.position.set(0, 0.67, -0.012);
  plinthTopRing.castShadow = false;
  plinthTopRing.receiveShadow = true;
  group.add(plinthTopRing);

  const plinthStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.068, 0.63, 32),
    plinthMat,
  );
  plinthStem.position.set(0, 0.335, -0.012);
  plinthStem.castShadow = false;
  plinthStem.receiveShadow = true;
  group.add(plinthStem);

  const plinthBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.24, 0.04, 48),
    plinthMat,
  );
  plinthBase.position.set(0, 0.02, -0.012);
  plinthBase.castShadow = false;
  plinthBase.receiveShadow = true;
  group.add(plinthBase);

  // 10. Ground Contact Shadow
  const contactGeo = new THREE.PlaneGeometry(1.15, 1.15);
  contactGeo.rotateX(-Math.PI / 2);
  const contactPlane = new THREE.Mesh(
    contactGeo,
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    }),
  );
  contactPlane.position.set(0, 0.004, -0.012);
  group.add(contactPlane);

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    albedoMap.dispose();
    roughnessMap.dispose();
    bumpMap.dispose();
    hairMap.dispose();
    hairBump.dispose();
    eyeTex.dispose();
    shadowTex.dispose();
  };

  return { group, subjectGroup, dispose };
}
