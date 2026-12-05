import * as THREE from "three";

/**
 * Builds an organic, cupped rose/peony petal with a soft S-curve profile
 * and delicately ruffled outer rim. Pivot sits at the base (0, 0, 0) growing along +Y.
 */
export function createPetalGeometry(
  width = 0.72,
  length = 1.15,
  cupDepth = 0.22,
  curlBack = 0.16,
): THREE.BufferGeometry {
  const segU = 18;
  const segV = 22;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = base, 1 = tip
    // Broad, softly rounded obovate rose/peony petal silhouette
    const baseTaper = Math.pow(v, 0.42);
    const tipRound = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (v - 0.62) / 0.38), 2)));
    const widthEnv = v < 0.62 ? 0.16 + 0.84 * baseTaper : tipRound;
    const halfW = width * 0.5 * Math.max(0.02, widthEnv);

    // Natural forward arch then gentle outward curl near tip
    const archZ = Math.sin(v * Math.PI * 0.95) * cupDepth - Math.pow(v, 2.4) * curlBack;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU; // 0..1 across width
      const s = (u - 0.5) * 2; // -1..1
      const x = s * halfW;
      const y = v * length;

      // Soft transverse cupping + subtle silk wave along upper rim
      const cup = (1 - s * s) * cupDepth * Math.sin(v * Math.PI * 0.88);
      const ruffle = Math.sin(s * Math.PI * 2) * 0.014 * Math.pow(v, 2.5);
      const z = archZ + cup + ruffle;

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
 * Builds a botanical leaf with a central midrib crease and gentle downward droop.
 */
export function createLeafGeometry(width = 0.52, length = 1.15): THREE.BufferGeometry {
  const segU = 12;
  const segV = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const widthEnv = Math.sin(Math.pow(v, 0.85) * Math.PI);
    const halfW = width * 0.5 * widthEnv;
    const droopZ = -Math.pow(v, 1.9) * 0.28 + Math.sin(v * Math.PI) * 0.08;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const s = (u - 0.5) * 2;
      const x = s * halfW;
      const y = v * length;
      const midribFold = Math.abs(s) * 0.065 * Math.sin(v * Math.PI);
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
 * Procedural velvety rose/peony petal texture with soft blush-to-crimson
 * shading and delicate botanical veining.
 */
export function createPetalTexture(tone: "inner" | "mid" | "outer"): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 512, 0, 0);
    if (tone === "inner") {
      grad.addColorStop(0, "#8f2238");
      grad.addColorStop(0.28, "#c23b56");
      grad.addColorStop(0.75, "#e0677d");
      grad.addColorStop(1, "#f2a5b2");
    } else if (tone === "mid") {
      grad.addColorStop(0, "#a82d46");
      grad.addColorStop(0.32, "#d4506a");
      grad.addColorStop(0.76, "#eb8b9c");
      grad.addColorStop(1, "#fad0d6");
    } else {
      grad.addColorStop(0, "#bc3e57");
      grad.addColorStop(0.35, "#e07084");
      grad.addColorStop(0.78, "#f3b0bc");
      grad.addColorStop(1, "#fde6e9");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Delicate radiating botanical veins
    ctx.strokeStyle = "rgba(255, 240, 244, 0.14)";
    ctx.lineWidth = 1.6;
    for (let i = -9; i <= 9; i++) {
      ctx.beginPath();
      ctx.moveTo(256 + i * 7, 512);
      ctx.quadraticCurveTo(256 + i * 24, 260, 256 + i * 32, 0);
      ctx.stroke();
    }

    // Subtle warm golden glow near the petal throat
    const throat = ctx.createRadialGradient(256, 512, 10, 256, 512, 160);
    throat.addColorStop(0, "rgba(246, 204, 134, 0.42)");
    throat.addColorStop(1, "rgba(246, 204, 134, 0)");
    ctx.fillStyle = throat;
    ctx.fillRect(0, 320, 512, 192);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Procedural botanical sage-olive leaf texture with central midrib and side veins.
 */
export function createLeafTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 512, 0, 0);
    grad.addColorStop(0, "#354d38");
    grad.addColorStop(0.5, "#4a6b4d");
    grad.addColorStop(1, "#6b8b65");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    ctx.strokeStyle = "rgba(182, 212, 168, 0.32)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(128, 512);
    ctx.lineTo(128, 12);
    ctx.stroke();

    ctx.lineWidth = 1.5;
    for (let i = 1; i <= 8; i++) {
      const y = 512 - i * 56;
      ctx.beginPath();
      ctx.moveTo(128, y);
      ctx.quadraticCurveTo(80, y - 22, 24, y - 54);
      ctx.moveTo(128, y);
      ctx.quadraticCurveTo(176, y - 22, 232, y - 54);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}