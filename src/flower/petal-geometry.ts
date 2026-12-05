import * as THREE from "three";

export interface RosePetalGeometryOptions {
  width?: number;
  length?: number;
  cupDepth?: number;
  rollBack?: number;
  asymmetry?: number;
}

/**
 * Builds an organic, cupped rose petal with a narrow claw base, broad rounded blade,
 * rolled-back outer edges, and subtle longitudinal vein undulation.
 * Pivot sits at the base (0, 0, 0) growing along +Y.
 */
export function createPetalGeometry({
  width = 0.72,
  length = 1.05,
  cupDepth = 0.24,
  rollBack = 0.18,
  asymmetry = 0.03,
}: RosePetalGeometryOptions = {}): THREE.BufferGeometry {
  const segU = 20;
  const segV = 24;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = base, 1 = tip

    // Narrow rose-petal claw at base -> broad obovate blade -> softly rounded/cleft tip
    const baseExpand = Math.pow(v, 0.48);
    const tipTaper = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (v - 0.64) / 0.36), 2.1)));
    const widthEnv = v < 0.64 ? 0.11 + 0.89 * baseExpand : tipTaper;
    const halfW = width * 0.5 * Math.max(0.025, widthEnv);

    // Forward cup arch along length + rolled-back top rim
    const archZ = Math.sin(v * Math.PI * 0.92) * cupDepth - Math.pow(Math.max(0, v - 0.55) / 0.45, 2.1) * rollBack;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const s = (u - 0.5) * 2; // -1..1

      // Slight organic asymmetry & gentle cleft at top center
      const asymX = asymmetry * Math.sin(v * Math.PI) * (1 - Math.abs(s) * 0.3);
      const x = s * halfW + asymX;
      const tipNotch = Math.exp(-s * s * 10) * 0.025 * Math.pow(v, 4);
      const y = v * length - tipNotch;

      // Deep transverse cupping in the belly + rolled-back lateral/top edges
      const cup = (1 - s * s) * cupDepth * Math.sin(v * Math.PI * 0.9);
      const edgeFactor = Math.pow(Math.abs(s), 2.2) * Math.pow(Math.max(0, v - 0.35) / 0.65, 1.5);
      const edgeRoll = -edgeFactor * rollBack * 0.85;
      const veinRipple = Math.sin(s * Math.PI * 7) * 0.0035 * Math.sin(v * Math.PI);
      const z = archZ + cup + edgeRoll + veinRipple;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const row = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a serrated rose leaflet with toothed margins, midrib crease, and natural droop.
 */
export function createLeafGeometry(width = 0.46, length = 0.92): THREE.BufferGeometry {
  const segU = 14;
  const segV = 22;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const baseEnv = Math.sin(Math.pow(v, 0.78) * Math.PI);
    // Serrated rose-leaf margin teeth between v=0.14 and v=0.92
    const toothMask = v > 0.14 && v < 0.92 ? 1 : 0;
    const serration = 1 - toothMask * 0.11 * Math.pow(Math.abs(Math.sin(v * Math.PI * 11)), 0.7);
    const halfW = width * 0.5 * baseEnv * serration;
    const droopZ = -Math.pow(v, 1.85) * 0.24 + Math.sin(v * Math.PI) * 0.06;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const s = (u - 0.5) * 2;
      const x = s * halfW;
      const y = v * length;
      const midribFold = Math.abs(s) * 0.055 * Math.sin(v * Math.PI);
      const z = droopZ + midribFold;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const row = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a pointed, reflexed rose calyx sepal.
 */
export function createSepalGeometry(width = 0.2, length = 0.56): THREE.BufferGeometry {
  const segU = 8;
  const segV = 14;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const halfW = width * 0.5 * Math.pow(1 - v, 0.75) * (0.5 + 0.5 * Math.sin(v * Math.PI));
    const archZ = -Math.pow(v, 1.8) * 0.22;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const s = (u - 0.5) * 2;
      positions.push(s * halfW, v * length, archZ + (1 - s * s) * 0.025);
      uvs.push(u, v);
    }
  }

  const row = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a tapered botanical stem along a 3D curve.
 */
export function createTaperedStemGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  baseRadius = 0.068,
  tipRadius = 0.044,
  tubularSegments = 28,
  radialSegments = 12,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);

    // Gentle swell right at the top under the receptacle
    const hipSwell = t > 0.92 ? Math.pow((t - 0.92) / 0.08, 2) * 0.028 : 0;
    const radius = baseRadius + (tipRadius - baseRadius) * t + hipSwell;

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      normal.x = cos * N.x + sin * B.x;
      normal.y = cos * N.y + sin * B.y;
      normal.z = cos * N.z + sin * B.z;
      normal.normalize();

      vertex.x = P.x + radius * normal.x;
      vertex.y = P.y + radius * normal.y;
      vertex.z = P.z + radius * normal.z;

      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(j / radialSegments, t);
    }
  }

  const row = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      const c = (i + 1) * row + (j + 1);
      const d = i * row + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds a curved, sharp rose thorn/prickle extending along +Z and hooking slightly down (-Y).
 */
export function createThornGeometry(length = 0.13, baseRadius = 0.026): THREE.BufferGeometry {
  const segV = 8;
  const segU = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const r = baseRadius * Math.pow(1 - v, 1.35);
    const centerZ = v * length;
    const centerY = -Math.pow(v, 2.0) * length * 0.42;

    for (let iu = 0; iu <= segU; iu++) {
      const theta = (iu / segU) * Math.PI * 2;
      // Slightly compressed laterally like a real rose prickle
      const x = Math.cos(theta) * r * 0.65;
      const y = centerY + Math.sin(theta) * r * 1.15;
      positions.push(x, y, centerZ);
      uvs.push(iu / segU, v);
    }
  }

  const row = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * row + iu;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Procedural deep velvet red rose petal texture: darker burgundy-crimson at the base,
 * rich velvet red in the body, softer rose-crimson at the edges, with delicate veins.
 */
export function createPetalTexture(tone: "inner" | "mid" | "outer"): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 512, 0, 0);
    if (tone === "inner") {
      grad.addColorStop(0, "#2b030a");
      grad.addColorStop(0.22, "#590817");
      grad.addColorStop(0.62, "#8c1026");
      grad.addColorStop(1, "#b5213a");
    } else if (tone === "mid") {
      grad.addColorStop(0, "#38050f");
      grad.addColorStop(0.25, "#6f0c1f");
      grad.addColorStop(0.68, "#a81832");
      grad.addColorStop(1, "#cf344d");
    } else {
      grad.addColorStop(0, "#450713");
      grad.addColorStop(0.28, "#821026");
      grad.addColorStop(0.72, "#bd223c");
      grad.addColorStop(1, "#df4e65");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle radial darkening at the very claw base
    const baseShadow = ctx.createRadialGradient(256, 512, 8, 256, 512, 175);
    baseShadow.addColorStop(0, "rgba(22, 2, 7, 0.65)");
    baseShadow.addColorStop(1, "rgba(22, 2, 7, 0)");
    ctx.fillStyle = baseShadow;
    ctx.fillRect(0, 320, 512, 192);

    // Delicate radiating botanical veins (dark & soft highlight)
    ctx.lineWidth = 1.4;
    for (let i = -11; i <= 11; i++) {
      ctx.strokeStyle = i % 2 === 0 ? "rgba(42, 4, 12, 0.22)" : "rgba(255, 165, 180, 0.08)";
      ctx.beginPath();
      ctx.moveTo(256 + i * 6, 512);
      ctx.bezierCurveTo(
        256 + i * 16,
        360,
        256 + i * 26,
        180,
        256 + i * 31,
        0,
      );
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Grayscale procedural vein & velvet micro-bump texture for MeshPhysicalMaterial.
 */
export function createPetalBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = "#a8a8a8";
    ctx.lineWidth = 1.2;
    for (let i = -9; i <= 9; i++) {
      ctx.beginPath();
      ctx.moveTo(128 + i * 3, 256);
      ctx.quadraticCurveTo(128 + i * 12, 130, 128 + i * 16, 0);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Procedural deep botanical green rose leaf texture with midrib and lateral veins.
 */
export function createLeafTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 512, 0, 0);
    grad.addColorStop(0, "#1c331e");
    grad.addColorStop(0.45, "#2b4d2e");
    grad.addColorStop(1, "#416b40");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Central midrib
    ctx.strokeStyle = "rgba(155, 198, 140, 0.38)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(128, 512);
    ctx.lineTo(128, 10);
    ctx.stroke();

    // Lateral veins angling toward serrated margins
    ctx.lineWidth = 1.4;
    for (let i = 1; i <= 10; i++) {
      const y = 512 - i * 46;
      ctx.beginPath();
      ctx.moveTo(128, y);
      ctx.quadraticCurveTo(78, y - 18, 18, y - 46);
      ctx.moveTo(128, y);
      ctx.quadraticCurveTo(178, y - 18, 238, y - 46);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
