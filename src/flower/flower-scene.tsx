import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import {
  INITIAL_KINEMATICS,
  computeFlowerTargets,
  stepFlowerKinematics,
  type ApologyState,
  type FlowerKinematics,
} from "./apology-state";
import {
  createLeafGeometry,
  createLeafTexture,
  createPetalBumpTexture,
  createPetalGeometry,
  createPetalTexture,
  createSepalGeometry,
  createTaperedStemGeometry,
  createThornGeometry,
} from "./petal-geometry";

const GOLDEN_ANGLE = 2.39996323;
const PETAL_COUNT = 42;

interface PetalSpec {
  index: number;
  layerNorm: number; // 0 = innermost bud, 1 = outermost petal
  angle: number;
  radius: number;
  scale: number;
  yOffset: number;
  closedTilt: number;
  openTilt: number;
  rollZ: number;
  phase: number;
  tone: "inner" | "mid" | "outer";
  geoVariant: "inner" | "mid" | "outer";
}

function buildSpiralPetalSpecs(): PetalSpec[] {
  const specs: PetalSpec[] = [];
  for (let i = 0; i < PETAL_COUNT; i++) {
    const t = i / (PETAL_COUNT - 1); // 0..1 from tight inner bud to outer guard petals
    const angle = i * GOLDEN_ANGLE;
    // Slight deterministic organic variation
    const jitter = ((i * 17) % 11) / 11 - 0.5;

    const radius = 0.025 + Math.pow(t, 1.35) * 0.29;
    const scale = 0.44 + Math.pow(t, 0.85) * 0.68 + jitter * 0.05;
    const yOffset = (1 - t) * 0.14 - t * 0.07;

    // Tight upright bud in center, wider cupped petals outside
    const closedTilt = 0.05 + Math.pow(t, 1.45) * 0.44 + jitter * 0.03;
    const openTilt = 0.14 + Math.pow(t, 1.15) * 1.24 + jitter * 0.05;
    const rollZ = jitter * 0.1;

    const tone: "inner" | "mid" | "outer" =
      t < 0.34 ? "inner" : t < 0.7 ? "mid" : "outer";
    const geoVariant: "inner" | "mid" | "outer" =
      t < 0.3 ? "inner" : t < 0.68 ? "mid" : "outer";

    specs.push({
      index: i,
      layerNorm: t,
      angle,
      radius,
      scale,
      yOffset,
      closedTilt,
      openTilt,
      rollZ,
      phase: i * 0.43,
      tone,
      geoVariant,
    });
  }
  return specs;
}

interface RoseAssets {
  innerGeo: THREE.BufferGeometry;
  midGeo: THREE.BufferGeometry;
  outerGeo: THREE.BufferGeometry;
  leafGeo: THREE.BufferGeometry;
  sepalGeo: THREE.BufferGeometry;
  stemGeo: THREE.BufferGeometry;
  thornGeo: THREE.BufferGeometry;
  innerTex: THREE.CanvasTexture;
  midTex: THREE.CanvasTexture;
  outerTex: THREE.CanvasTexture;
  bumpTex: THREE.CanvasTexture;
  leafTex: THREE.CanvasTexture;
  innerMat: THREE.MeshPhysicalMaterial;
  midMat: THREE.MeshPhysicalMaterial;
  outerMat: THREE.MeshPhysicalMaterial;
  leafMat: THREE.MeshStandardMaterial;
  stemMat: THREE.MeshStandardMaterial;
  thornMat: THREE.MeshStandardMaterial;
}

interface RoseInstanceConfig {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
  phaseOffset: number;
  isHero?: boolean;
}

const ROSE_CLUSTER: readonly RoseInstanceConfig[] = [
  // Hero rose in the center
  { position: [0, 0, 0], rotation: [0.06, 0, 0], scale: 1.0, phaseOffset: 0, isHero: true },
  // Smaller companion roses behind it
  { position: [-1.38, -0.34, -1.25], rotation: [0.12, 0.42, 0.14], scale: 0.68, phaseOffset: 1.7 },
  { position: [1.42, -0.26, -1.18], rotation: [0.1, -0.45, -0.12], scale: 0.72, phaseOffset: 3.1 },
  { position: [0.22, 0.24, -1.85], rotation: [0.08, 0.2, -0.06], scale: 0.58, phaseOffset: 4.4 },
];

const THORN_SPECS: readonly { y: number; angle: number; xOffset: number; zOffset: number }[] = [
  { y: -0.45, angle: 0.4, xOffset: 0.02, zOffset: -0.01 },
  { y: -0.92, angle: 2.6, xOffset: 0.01, zOffset: 0.02 },
  { y: -1.42, angle: 4.5, xOffset: -0.05, zOffset: 0.03 },
  { y: -1.92, angle: 1.2, xOffset: -0.06, zOffset: 0.05 },
  { y: -2.35, angle: 3.8, xOffset: -0.03, zOffset: 0.03 },
];

interface SingleRoseProps {
  config: RoseInstanceConfig;
  assets: RoseAssets;
  petalSpecs: PetalSpec[];
  kinematicsRef: React.RefObject<FlowerKinematics>;
  targetsRef: React.RefObject<ReturnType<typeof computeFlowerTargets>>;
}

function SingleRose({
  config,
  assets,
  petalSpecs,
  kinematicsRef,
  targetsRef,
}: SingleRoseProps) {
  const plantRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const petalRefs = useRef<(THREE.Group | null)[]>([]);
  const sepalRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(() => {
    const kin = kinematicsRef.current;
    const targets = targetsRef.current;
    if (!kin || !targets) return;

    const t = kin.elapsed + config.phaseOffset;
    const breath = Math.sin(t * 1.25) * 0.022;

    if (plantRef.current) {
      plantRef.current.rotation.z =
        config.rotation[2] + Math.sin(t * 0.6 * targets.swaySpeed) * 0.04;
      plantRef.current.rotation.x =
        config.rotation[0] + Math.cos(t * 0.48 * targets.swaySpeed) * 0.026;
      plantRef.current.position.y = Math.sin(t * 0.85) * 0.035;
    }

    if (headRef.current) {
      headRef.current.rotation.x =
        (config.isHero ? kin.bow : kin.bow * 0.7) + Math.sin(t * 0.8) * 0.02;
      headRef.current.rotation.y = Math.sin(t * 0.32) * 0.1;
    }

    // Petals open smoothly layer by layer, from outside (layerNorm=1) to inside (layerNorm=0)
    for (let i = 0; i < petalSpecs.length; i++) {
      const group = petalRefs.current[i];
      const spec = petalSpecs[i];
      if (!group || !spec) continue;
      const outerLead = spec.layerNorm * 0.36;
      const localBloom = Math.max(
        0,
        Math.min(1, (kin.bloom * 1.25 + outerLead - 0.18) / 1.07),
      );
      const eased = localBloom * localBloom * (3 - 2 * localBloom);
      const flutter = Math.sin(t * 1.35 + spec.phase) * (0.012 + kin.bloom * 0.014);
      group.rotation.x =
        spec.closedTilt + (spec.openTilt - spec.closedTilt) * eased + breath + flutter;
    }

    // Sepals curl downward as outer petals open
    for (let s = 0; s < 5; s++) {
      const sepal = sepalRefs.current[s];
      if (!sepal) continue;
      sepal.rotation.x = 1.45 + kin.bloom * 0.65;
    }
  });

  return (
    <group
      position={config.position}
      rotation={[0, config.rotation[1], 0]}
      scale={config.scale}
    >
      <group ref={plantRef}>
        {/* Tapered curved stem */}
        <mesh geometry={assets.stemGeo} material={assets.stemMat} castShadow receiveShadow />

        {/* Rose thorns along the stem */}
        {THORN_SPECS.map((th, idx) => (
          <group
            key={idx}
            position={[th.xOffset, th.y, th.zOffset]}
            rotation={[0, th.angle, 0]}
          >
            <mesh
              geometry={assets.thornGeo}
              material={assets.thornMat}
              position={[0, 0, 0.045]}
              castShadow
            />
          </group>
        ))}

        {/* Compound serrated rose leaf cluster (right) */}
        <group position={[0.04, -1.05, 0.02]} rotation={[0.92, 0.55, -0.42]}>
          <mesh geometry={assets.leafGeo} material={assets.leafMat} castShadow receiveShadow />
          <mesh
            geometry={assets.leafGeo}
            material={assets.leafMat}
            position={[0.14, 0.18, 0.01]}
            rotation={[0.08, 0, -0.58]}
            scale={0.68}
            castShadow
          />
          <mesh
            geometry={assets.leafGeo}
            material={assets.leafMat}
            position={[-0.14, 0.18, 0.01]}
            rotation={[0.08, 0, 0.58]}
            scale={0.68}
            castShadow
          />
        </group>

        {/* Compound serrated rose leaf cluster (left, lower) */}
        <group position={[-0.06, -1.58, 0.04]} rotation={[1.05, -2.35, 0.36]} scale={0.86}>
          <mesh geometry={assets.leafGeo} material={assets.leafMat} castShadow receiveShadow />
          <mesh
            geometry={assets.leafGeo}
            material={assets.leafMat}
            position={[0.14, 0.16, 0.01]}
            rotation={[0.08, 0, -0.56]}
            scale={0.66}
            castShadow
          />
          <mesh
            geometry={assets.leafGeo}
            material={assets.leafMat}
            position={[-0.14, 0.16, 0.01]}
            rotation={[0.08, 0, 0.56]}
            scale={0.66}
            castShadow
          />
        </group>

        {/* Rose head */}
        <group ref={headRef} position={[0, 0.04, 0]}>
          {/* Swollen green receptacle / rose hip */}
          <mesh position={[0, -0.09, 0]} scale={[1, 1.25, 1]} material={assets.stemMat}>
            <sphereGeometry args={[0.165, 18, 14]} />
          </mesh>

          {/* Five pointed calyx sepals */}
          {[0, 1, 2, 3, 4].map((idx) => (
            <group key={idx} rotation={[0, (idx / 5) * Math.PI * 2, 0]} position={[0, -0.05, 0]}>
              <mesh
                ref={(el) => {
                  sepalRefs.current[idx] = el;
                }}
                geometry={assets.sepalGeo}
                material={assets.leafMat}
                rotation={[1.45, 0, 0]}
                position={[0, 0, 0.12]}
                castShadow
              />
            </group>
          ))}

          {/* Spiral of 42 individual rose petals */}
          {petalSpecs.map((spec, idx) => {
            const mat =
              spec.tone === "inner"
                ? assets.innerMat
                : spec.tone === "mid"
                  ? assets.midMat
                  : assets.outerMat;
            const geo =
              spec.geoVariant === "inner"
                ? assets.innerGeo
                : spec.geoVariant === "mid"
                  ? assets.midGeo
                  : assets.outerGeo;

            return (
              <group key={idx} rotation={[0, spec.angle, 0]} position={[0, spec.yOffset, 0]}>
                <group
                  ref={(el) => {
                    petalRefs.current[idx] = el;
                  }}
                  position={[0, 0, spec.radius]}
                  rotation={[spec.closedTilt, 0, spec.rollZ]}
                  scale={spec.scale}
                >
                  <mesh geometry={geo} material={mat} castShadow receiveShadow />
                </group>
              </group>
            );
          })}
        </group>
      </group>
    </group>
  );
}

interface RoseClusterProps {
  apologyState: ApologyState;
  onReady: () => void;
  isMobile: boolean;
  isWeakDevice: boolean;
}

function RoseCluster({
  apologyState,
  onReady,
  isMobile,
  isWeakDevice,
}: RoseClusterProps) {
  const readySignaled = useRef(false);
  const kinematicsRef = useRef<FlowerKinematics>({ ...INITIAL_KINEMATICS });
  const stateRef = useRef<ApologyState>(apologyState);
  stateRef.current = apologyState;
  const targetsRef = useRef(computeFlowerTargets(apologyState));

  const fallingPetalsRef = useRef<THREE.InstancedMesh>(null);
  const motesRef = useRef<THREE.InstancedMesh>(null);

  const petalSpecs = useMemo(() => buildSpiralPetalSpecs(), []);

  const assets = useMemo<RoseAssets>(() => {
    const innerGeo = createPetalGeometry({
      width: 0.58,
      length: 0.96,
      cupDepth: 0.25,
      rollBack: 0.08,
      asymmetry: 0.02,
    });
    const midGeo = createPetalGeometry({
      width: 0.72,
      length: 1.08,
      cupDepth: 0.24,
      rollBack: 0.16,
      asymmetry: 0.03,
    });
    const outerGeo = createPetalGeometry({
      width: 0.86,
      length: 1.18,
      cupDepth: 0.21,
      rollBack: 0.24,
      asymmetry: 0.035,
    });
    const leafGeo = createLeafGeometry(0.46, 0.92);
    const sepalGeo = createSepalGeometry(0.2, 0.56);
    const thornGeo = createThornGeometry(0.13, 0.026);

    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -2.75, 0),
      new THREE.Vector3(-0.08, -1.75, 0.06),
      new THREE.Vector3(0.04, -0.82, -0.03),
      new THREE.Vector3(0, 0.02, 0),
    ]);
    const stemGeo = createTaperedStemGeometry(stemCurve, 0.072, 0.046, 28, 12);

    const innerTex = createPetalTexture("inner");
    const midTex = createPetalTexture("mid");
    const outerTex = createPetalTexture("outer");
    const bumpTex = createPetalBumpTexture();
    const leafTex = createLeafTexture();

    const sheenColor = new THREE.Color("#ff8ea3");
    const innerMat = new THREE.MeshPhysicalMaterial({
      map: innerTex,
      bumpMap: bumpTex,
      bumpScale: 0.014,
      roughness: 0.7,
      metalness: 0.0,
      sheen: 1.0,
      sheenRoughness: 0.55,
      sheenColor,
      side: THREE.DoubleSide,
    });
    const midMat = new THREE.MeshPhysicalMaterial({
      map: midTex,
      bumpMap: bumpTex,
      bumpScale: 0.015,
      roughness: 0.66,
      metalness: 0.0,
      sheen: 1.0,
      sheenRoughness: 0.52,
      sheenColor,
      side: THREE.DoubleSide,
    });
    const outerMat = new THREE.MeshPhysicalMaterial({
      map: outerTex,
      bumpMap: bumpTex,
      bumpScale: 0.016,
      roughness: 0.64,
      metalness: 0.0,
      sheen: 1.0,
      sheenRoughness: 0.5,
      sheenColor,
      side: THREE.DoubleSide,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      map: leafTex,
      roughness: 0.58,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const stemMat = new THREE.MeshStandardMaterial({
      color: "#2a472c",
      roughness: 0.72,
      metalness: 0.02,
    });
    const thornMat = new THREE.MeshStandardMaterial({
      color: "#4a332a",
      roughness: 0.65,
      metalness: 0.04,
    });

    return {
      innerGeo,
      midGeo,
      outerGeo,
      leafGeo,
      sepalGeo,
      stemGeo,
      thornGeo,
      innerTex,
      midTex,
      outerTex,
      bumpTex,
      leafTex,
      innerMat,
      midMat,
      outerMat,
      leafMat,
      stemMat,
      thornMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      assets.innerGeo.dispose();
      assets.midGeo.dispose();
      assets.outerGeo.dispose();
      assets.leafGeo.dispose();
      assets.sepalGeo.dispose();
      assets.stemGeo.dispose();
      assets.thornGeo.dispose();
      assets.innerTex.dispose();
      assets.midTex.dispose();
      assets.outerTex.dispose();
      assets.bumpTex.dispose();
      assets.leafTex.dispose();
      assets.innerMat.dispose();
      assets.midMat.dispose();
      assets.outerMat.dispose();
      assets.leafMat.dispose();
      assets.stemMat.dispose();
      assets.thornMat.dispose();
    };
  }, [assets]);

  const fallingPetalSeeds = useMemo(() => {
    const count = isWeakDevice ? 14 : 30;
    return Array.from({ length: count }, (_, i) => ({
      x: (((i * 37) % 100) / 100 - 0.5) * 4.6,
      y: (((i * 53) % 100) / 100) * 4.5 - 1.5,
      z: (((i * 29) % 100) / 100 - 0.5) * 3.0 - 0.4,
      speedY: 0.22 + ((i * 13) % 7) * 0.035,
      swayAmp: 0.18 + ((i * 7) % 5) * 0.04,
      rotSpeed: 0.4 + ((i * 11) % 5) * 0.15,
      scale: 0.22 + ((i * 19) % 6) * 0.035,
      phase: i * 1.1,
    }));
  }, [isWeakDevice]);

  const moteSeeds = useMemo(() => {
    const count = isWeakDevice ? 16 : 32;
    return Array.from({ length: count }, (_, i) => {
      const a = i * GOLDEN_ANGLE;
      return {
        angle: a,
        radius: 0.75 + ((i * 19) % 10) * 0.2,
        baseY: -0.6 + ((i * 13) % 12) * 0.24,
        speed: 0.18 + ((i * 7) % 5) * 0.05,
        size: 0.01 + ((i * 11) % 4) * 0.0035,
      };
    });
  }, [isWeakDevice]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((_, rawDelta) => {
    const targets = computeFlowerTargets(stateRef.current);
    targetsRef.current = targets;
    const kin = kinematicsRef.current;
    stepFlowerKinematics(kin, targets, rawDelta);

    const t = kin.elapsed;

    // Slowly falling rose petals
    if (fallingPetalsRef.current) {
      for (let i = 0; i < fallingPetalSeeds.length; i++) {
        const p = fallingPetalSeeds[i];
        const cycleY = 2.6 - ((2.6 - p.y + t * p.speedY) % 4.8);
        const x = p.x + Math.sin(t * 0.9 + p.phase) * p.swayAmp;
        const z = p.z + Math.cos(t * 0.7 + p.phase) * p.swayAmp * 0.6;
        dummy.position.set(x, cycleY, z);
        dummy.rotation.set(
          t * p.rotSpeed + p.phase,
          t * p.rotSpeed * 0.65,
          Math.sin(t + p.phase) * 0.5,
        );
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();
        fallingPetalsRef.current.setMatrixAt(i, dummy.matrix);
      }
      fallingPetalsRef.current.instanceMatrix.needsUpdate = true;
    }

    // Subtle floating warm light motes
    if (motesRef.current) {
      const liftBoost = 0.6 + kin.radiance * 0.9;
      for (let i = 0; i < moteSeeds.length; i++) {
        const m = moteSeeds[i];
        const cycle = ((m.baseY + t * m.speed * liftBoost + 1.2) % 3.4) - 0.9;
        const orbit = m.angle + t * 0.18;
        const r = m.radius + Math.sin(t * 0.8 + i) * 0.12;
        dummy.position.set(Math.cos(orbit) * r, cycle, Math.sin(orbit) * r);
        const fade = Math.sin(Math.max(0, Math.min(1, (cycle + 0.9) / 3.4)) * Math.PI);
        const s = m.size * fade * (0.65 + kin.radiance * 0.75);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(Math.max(0.001, s));
        dummy.updateMatrix();
        motesRef.current.setMatrixAt(i, dummy.matrix);
      }
      motesRef.current.instanceMatrix.needsUpdate = true;
    }

    if (!readySignaled.current) {
      readySignaled.current = true;
      onReady();
    }
  });

  // Shift rose cluster up on mobile so it stays clear of the bottom overlay card
  const clusterY = isMobile ? 0.82 : 0.32;

  return (
    <group position={[0, clusterY, 0]}>
      {ROSE_CLUSTER.map((cfg, idx) => (
        <SingleRose
          key={idx}
          config={cfg}
          assets={assets}
          petalSpecs={petalSpecs}
          kinematicsRef={kinematicsRef}
          targetsRef={targetsRef}
        />
      ))}

      {/* Slowly falling rose petals (instanced, reusing outer petal geometry & material) */}
      <instancedMesh
        ref={fallingPetalsRef}
        args={[assets.outerGeo, assets.outerMat, fallingPetalSeeds.length]}
      />

      {/* Soft ambient motes */}
      <instancedMesh ref={motesRef} args={[undefined, undefined, moteSeeds.length]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial
          color="#ffdca8"
          emissive="#f5b873"
          emissiveIntensity={0.65}
          roughness={0.35}
        />
      </instancedMesh>
    </group>
  );
}

/**
 * Gentle bloom + subtle depth-of-field post-processing on capable devices.
 */
function PostEffects({ enabled }: { enabled: boolean }) {
  const { gl, scene, camera, size } = useThree();

  const composer = useMemo(() => {
    if (!enabled) return null;
    const comp = new EffectComposer(gl);
    comp.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(size.width, size.height),
      0.16, // gentle strength — never washes out petal detail
      0.38, // soft radius
      0.86, // high threshold so only highlights bloom
    );
    comp.addPass(bloom);

    const bokeh = new BokehPass(scene, camera, {
      focus: 5.5,
      aperture: 0.00014,
      maxblur: 0.0035,
    });
    comp.addPass(bokeh);
    comp.addPass(new OutputPass());
    return comp;
  }, [enabled, gl, scene, camera]);

  useEffect(() => {
    if (!composer) return;
    composer.setSize(size.width, size.height);
  }, [composer, size.width, size.height]);

  useEffect(() => {
    return () => {
      composer?.dispose();
    };
  }, [composer]);

  useFrame(() => {
    if (composer) {
      composer.render();
    }
  }, 1);

  return null;
}

export interface FlowerSceneProps {
  apologyState: ApologyState;
  onReady: () => void;
}

export function FlowerScene({ apologyState, onReady }: FlowerSceneProps) {
  const [deviceInfo, setDeviceInfo] = useState({
    isMobile: false,
    isWeakDevice: false,
  });

  useEffect(() => {
    const update = () => {
      const isMobile = window.innerWidth < 768;
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const lowCores =
        typeof navigator.hardwareConcurrency === "number" &&
        navigator.hardwareConcurrency <= 4;
      setDeviceInfo({
        isMobile,
        isWeakDevice: isMobile || reducedMotion || lowCores,
      });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const cameraPos: [number, number, number] = deviceInfo.isMobile
    ? [0.25, 2.05, 6.8]
    : [0.35, 1.95, 5.45];

  const orbitTarget: [number, number, number] = deviceInfo.isMobile
    ? [0, -0.15, 0]
    : [0, 0.1, 0];

  return (
    <Canvas
      shadows
      dpr={deviceInfo.isMobile ? [1, 1.5] : [1, 2]}
      camera={{ position: cameraPos, fov: 36, near: 0.1, far: 30 }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.04,
      }}
    >
      <color attach="background" args={["#f7f1ec"]} />
      <fog attach="fog" args={["#f7f1ec", 9.0, 19]} />

      <hemisphereLight args={["#fff6ee", "#cbb3aa", 0.9]} />

      {/* Warm key light with soft shadows */}
      <directionalLight
        position={[4.2, 6.2, 4.5]}
        intensity={1.85}
        color="#ffeedb"
        castShadow
        shadow-mapSize-width={deviceInfo.isWeakDevice ? 512 : 1024}
        shadow-mapSize-height={deviceInfo.isWeakDevice ? 512 : 1024}
        shadow-radius={4}
        shadow-bias={-0.0004}
      />

      {/* Pink rim light to catch the velvet sheen on petal edges */}
      <directionalLight position={[-4.5, 3.2, -3.5]} intensity={1.15} color="#ff9ebc" />

      {/* Subtle warm under-fill */}
      <pointLight position={[0.5, -0.5, 2.5]} intensity={0.45} color="#ffd8c2" distance={6} />

      {/* Local image-based lighting — zero external CDN fetches */}
      <Environment resolution={256}>
        <Lightformer intensity={2.1} color="#fff6eb" position={[0, 5, 2]} scale={[8, 6, 1]} />
        <Lightformer
          intensity={1.5}
          color="#ffb8cc"
          position={[-5, 2, -2]}
          rotation-y={Math.PI / 2}
          scale={[8, 4, 1]}
        />
        <Lightformer
          intensity={1.0}
          color="#e8eef7"
          position={[5, 1, -1]}
          rotation-y={-Math.PI / 2}
          scale={[8, 4, 1]}
        />
      </Environment>

      <RoseCluster
        apologyState={apologyState}
        onReady={onReady}
        isMobile={deviceInfo.isMobile}
        isWeakDevice={deviceInfo.isWeakDevice}
      />

      <ContactShadows
        position={[0, deviceInfo.isMobile ? -1.8 : -2.3, 0]}
        opacity={0.26}
        scale={7}
        blur={2.8}
        far={4.5}
        color="#5e3a3e"
      />

      <OrbitControls
        enablePan={false}
        enableZoom={true}
        minDistance={3.2}
        maxDistance={8.2}
        minPolarAngle={Math.PI * 0.18}
        maxPolarAngle={Math.PI * 0.62}
        target={orbitTarget}
        autoRotate
        autoRotateSpeed={0.5}
        enableDamping
        dampingFactor={0.06}
      />

      <PostEffects enabled={!deviceInfo.isWeakDevice} />
    </Canvas>
  );
}
