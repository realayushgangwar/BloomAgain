import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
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
  createPetalGeometry,
  createPetalTexture,
} from "./petal-geometry";

interface PetalSpec {
  ring: number;
  angle: number;
  scale: number;
  yOffset: number;
  closedTilt: number;
  openTilt: number;
  phase: number;
  tone: "inner" | "mid" | "outer";
}

const RING_CONFIGS: readonly {
  count: number;
  scale: number;
  yOffset: number;
  closedTilt: number;
  openTilt: number;
  angleOffset: number;
  tone: "inner" | "mid" | "outer";
}[] = [
  { count: 6, scale: 0.62, yOffset: 0.04, closedTilt: 0.2, openTilt: 0.72, angleOffset: 0.15, tone: "inner" },
  { count: 8, scale: 0.82, yOffset: 0.01, closedTilt: 0.34, openTilt: 1.02, angleOffset: 0.52, tone: "inner" },
  { count: 10, scale: 1.0, yOffset: -0.02, closedTilt: 0.5, openTilt: 1.28, angleOffset: 0.25, tone: "mid" },
  { count: 10, scale: 1.14, yOffset: -0.06, closedTilt: 0.68, openTilt: 1.48, angleOffset: 0.58, tone: "outer" },
];

function buildPetalSpecs(): PetalSpec[] {
  const specs: PetalSpec[] = [];
  RING_CONFIGS.forEach((cfg, ring) => {
    for (let i = 0; i < cfg.count; i++) {
      const angle = (i / cfg.count) * Math.PI * 2 + cfg.angleOffset;
      specs.push({
        ring,
        angle,
        scale: cfg.scale * (0.95 + ((i * 7 + ring * 3) % 5) * 0.025),
        yOffset: cfg.yOffset,
        closedTilt: cfg.closedTilt,
        openTilt: cfg.openTilt,
        phase: ring * 0.9 + i * 0.55,
        tone: cfg.tone,
      });
    }
  });
  return specs;
}

interface BloomingFlowerProps {
  apologyState: ApologyState;
  onReady: () => void;
}

function BloomingFlower({ apologyState, onReady }: BloomingFlowerProps) {
  const readySignaled = useRef(false);
  const kinematicsRef = useRef<FlowerKinematics>({ ...INITIAL_KINEMATICS });
  const stateRef = useRef<ApologyState>(apologyState);
  stateRef.current = apologyState;

  const plantRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const petalRefs = useRef<(THREE.Group | null)[]>([]);
  const motesRef = useRef<THREE.InstancedMesh>(null);
  const coreLightRef = useRef<THREE.PointLight>(null);

  const petalSpecs = useMemo(() => buildPetalSpecs(), []);

  const assets = useMemo(() => {
    const innerGeo = createPetalGeometry(0.68, 1.05, 0.24, 0.12);
    const outerGeo = createPetalGeometry(0.84, 1.22, 0.22, 0.22);
    const leafGeo = createLeafGeometry(0.58, 1.25);
    const sepalGeo = createLeafGeometry(0.24, 0.62);

    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -2.55, 0),
      new THREE.Vector3(-0.08, -1.65, 0.06),
      new THREE.Vector3(0.05, -0.75, -0.04),
      new THREE.Vector3(0, 0.02, 0),
    ]);
    const stemGeo = new THREE.TubeGeometry(stemCurve, 28, 0.065, 12, false);

    const innerTex = createPetalTexture("inner");
    const midTex = createPetalTexture("mid");
    const outerTex = createPetalTexture("outer");
    const leafTex = createLeafTexture();

    const innerMat = new THREE.MeshStandardMaterial({
      map: innerTex,
      roughness: 0.58,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const midMat = new THREE.MeshStandardMaterial({
      map: midTex,
      roughness: 0.56,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const outerMat = new THREE.MeshStandardMaterial({
      map: outerTex,
      roughness: 0.54,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      map: leafTex,
      roughness: 0.64,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const stemMat = new THREE.MeshStandardMaterial({
      color: "#436145",
      roughness: 0.72,
      metalness: 0.02,
    });

    return { innerGeo, outerGeo, leafGeo, sepalGeo, stemGeo, innerTex, midTex, outerTex, leafTex, innerMat, midMat, outerMat, leafMat, stemMat };
  }, []);

  useEffect(() => {
    return () => {
      assets.innerGeo.dispose();
      assets.outerGeo.dispose();
      assets.leafGeo.dispose();
      assets.sepalGeo.dispose();
      assets.stemGeo.dispose();
      assets.innerTex.dispose();
      assets.midTex.dispose();
      assets.outerTex.dispose();
      assets.leafTex.dispose();
      assets.innerMat.dispose();
      assets.midMat.dispose();
      assets.outerMat.dispose();
      assets.leafMat.dispose();
      assets.stemMat.dispose();
    };
  }, [assets]);

  const stamens = useMemo(() => {
    const list: { x: number; z: number; h: number; tiltX: number; tiltZ: number }[] = [];
    for (let i = 0; i < 24; i++) {
      const r = 0.05 + (i / 24) * 0.2;
      const a = i * 2.39996; // golden angle
      list.push({
        x: Math.cos(a) * r,
        z: Math.sin(a) * r,
        h: 0.26 + (1 - r * 2.5) * 0.14,
        tiltX: Math.sin(a) * r * 1.4,
        tiltZ: -Math.cos(a) * r * 1.4,
      });
    }
    return list;
  }, []);

  const moteSeeds = useMemo(() => {
    const list: { angle: number; radius: number; baseY: number; speed: number; size: number }[] = [];
    for (let i = 0; i < 36; i++) {
      const a = i * 2.39996;
      list.push({
        angle: a,
        radius: 0.65 + ((i * 19) % 10) * 0.18,
        baseY: -0.6 + ((i * 13) % 12) * 0.24,
        speed: 0.22 + ((i * 7) % 5) * 0.07,
        size: 0.011 + ((i * 11) % 4) * 0.004,
      });
    }
    return list;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((_, rawDelta) => {
    const targets = computeFlowerTargets(stateRef.current);
    const kin = kinematicsRef.current;
    stepFlowerKinematics(kin, targets, rawDelta);

    const t = kin.elapsed;
    const breath = Math.sin(t * 1.35) * 0.028;

    if (plantRef.current) {
      plantRef.current.rotation.z = Math.sin(t * 0.65 * targets.swaySpeed) * 0.045;
      plantRef.current.rotation.x = Math.cos(t * 0.5 * targets.swaySpeed) * 0.03;
      plantRef.current.position.y = Math.sin(t * 0.9) * 0.045;
    }

    if (headRef.current) {
      headRef.current.rotation.x = kin.bow + Math.sin(t * 0.85) * 0.025;
      headRef.current.rotation.y = Math.sin(t * 0.35) * 0.12;
    }

    for (let i = 0; i < petalSpecs.length; i++) {
      const group = petalRefs.current[i];
      const spec = petalSpecs[i];
      if (!group || !spec) continue;
      // Outer rings open slightly earlier than inner rings for a natural unfurl
      const ringOffset = (3 - spec.ring) * 0.08;
      const localBloom = Math.max(0, Math.min(1, (kin.bloom + ringOffset) / (1 + ringOffset * 0.4)));
      const eased = localBloom * localBloom * (3 - 2 * localBloom);
      const flutter = Math.sin(t * 1.5 + spec.phase) * (0.018 + kin.bloom * 0.018);
      const tilt = spec.closedTilt + (spec.openTilt - spec.closedTilt) * eased + breath + flutter;
      group.rotation.x = tilt;
    }

    if (coreLightRef.current) {
      coreLightRef.current.intensity = 0.5 + kin.radiance * 2.2 + Math.sin(t * 2.1) * 0.15;
    }

    if (motesRef.current) {
      const liftBoost = 0.6 + kin.radiance * 1.1;
      for (let i = 0; i < moteSeeds.length; i++) {
        const m = moteSeeds[i];
        if (!m) continue;
        const cycle = (m.baseY + t * m.speed * liftBoost + 1.2) % 3.4 - 0.9;
        const orbit = m.angle + t * 0.22;
        const r = m.radius + Math.sin(t * 0.9 + i) * 0.12;
        dummy.position.set(Math.cos(orbit) * r, cycle, Math.sin(orbit) * r);
        const fade = Math.sin(Math.max(0, Math.min(1, (cycle + 0.9) / 3.4)) * Math.PI);
        const s = m.size * fade * (0.65 + kin.radiance * 0.85);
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

  return (
    <group position={[0, 0.42, 0]}>
      <group ref={plantRef}>
        {/* Curved botanical stem */}
        <mesh geometry={assets.stemGeo} material={assets.stemMat} castShadow receiveShadow />

        {/* Two sculptural stem leaves */}
        <group position={[0.04, -1.05, 0.02]} rotation={[0.95, 0.55, -0.45]}>
          <mesh geometry={assets.leafGeo} material={assets.leafMat} castShadow receiveShadow />
        </group>
        <group position={[-0.06, -1.52, 0.04]} rotation={[1.05, -2.35, 0.38]} scale={0.86}>
          <mesh geometry={assets.leafGeo} material={assets.leafMat} castShadow receiveShadow />
        </group>

        {/* Flower head */}
        <group ref={headRef} position={[0, 0.04, 0]}>
          {/* Green receptacle & calyx sepals */}
          <mesh position={[0, -0.07, 0]} material={assets.stemMat}>
            <sphereGeometry args={[0.19, 18, 14]} />
          </mesh>
          {[0, 1, 2, 3, 4].map((idx) => (
            <group key={idx} rotation={[0, (idx / 5) * Math.PI * 2, 0]} position={[0, -0.06, 0]}>
              <mesh geometry={assets.sepalGeo} material={assets.leafMat} rotation={[1.82, 0, 0]} />
            </group>
          ))}

          {/* Warm golden stamen heart */}
          <pointLight ref={coreLightRef} position={[0, 0.32, 0]} color="#ffd58a" distance={3.2} decay={2} intensity={1.1} />
          <mesh position={[0, 0.06, 0]}>
            <sphereGeometry args={[0.16, 16, 14]} />
            <meshStandardMaterial color="#d89b32" roughness={0.5} emissive="#a86414" emissiveIntensity={0.25} />
          </mesh>
          {stamens.map((st, idx) => (
            <group key={idx} position={[st.x, 0.06, st.z]} rotation={[st.tiltX, 0, st.tiltZ]}>
              <mesh position={[0, st.h * 0.5, 0]}>
                <cylinderGeometry args={[0.008, 0.011, st.h, 6]} />
                <meshStandardMaterial color="#e8b85b" roughness={0.55} />
              </mesh>
              <mesh position={[0, st.h, 0]}>
                <sphereGeometry args={[0.025, 8, 8]} />
                <meshStandardMaterial color="#f8d275" roughness={0.4} emissive="#d49328" emissiveIntensity={0.35} />
              </mesh>
            </group>
          ))}

          {/* Layered unfurling petals */}
          {petalSpecs.map((spec, idx) => {
            const mat =
              spec.tone === "inner"
                ? assets.innerMat
                : spec.tone === "mid"
                  ? assets.midMat
                  : assets.outerMat;
            const geo = spec.ring < 2 ? assets.innerGeo : assets.outerGeo;
            return (
              <group key={idx} rotation={[0, spec.angle, 0]} position={[0, spec.yOffset, 0]}>
                <group
                  ref={(el) => {
                    petalRefs.current[idx] = el;
                  }}
                  rotation={[spec.closedTilt, 0, 0]}
                  scale={spec.scale}
                >
                  <mesh geometry={geo} material={mat} castShadow receiveShadow />
                </group>
              </group>
            );
          })}
        </group>
      </group>

      {/* Rising sunlit pollen motes */}
      <instancedMesh ref={motesRef} args={[undefined, undefined, moteSeeds.length]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial color="#f5cf82" emissive="#e5a94c" emissiveIntensity={0.7} roughness={0.35} />
      </instancedMesh>
    </group>
  );
}

export interface FlowerSceneProps {
  apologyState: ApologyState;
  onReady: () => void;
}

export function FlowerScene({ apologyState, onReady }: FlowerSceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0.35, 2.05, 5.45], fov: 36, near: 0.1, far: 30 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
    >
      <color attach="background" args={["#f7f1ec"]} />
      <fog attach="fog" args={["#f7f1ec", 8.5, 18]} />

      <hemisphereLight args={["#fff8f0", "#d9c2b8", 0.95]} />
      <directionalLight
        position={[4.2, 6.2, 4.5]}
        intensity={1.75}
        color="#fff0dc"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-4.5, 2.8, -3.2]} intensity={0.7} color="#f7c8d2" />

      {/* Local image-based lighting — zero external CDN fetches */}
      <Environment resolution={256}>
        <Lightformer intensity={2.2} color="#fff6eb" position={[0, 5, 2]} scale={[8, 6, 1]} />
        <Lightformer intensity={1.3} color="#ffd8de" position={[-5, 2, -2]} rotation-y={Math.PI / 2} scale={[8, 4, 1]} />
        <Lightformer intensity={1.1} color="#e8eef7" position={[5, 1, -1]} rotation-y={-Math.PI / 2} scale={[8, 4, 1]} />
      </Environment>

      <BloomingFlower apologyState={apologyState} onReady={onReady} />

      <ContactShadows position={[0, -2.2, 0]} opacity={0.28} scale={6.5} blur={2.6} far={4} color="#6b4448" />

      <OrbitControls
        enablePan={false}
        enableZoom={true}
        minDistance={3.2}
        maxDistance={7.2}
        minPolarAngle={Math.PI * 0.18}
        maxPolarAngle={Math.PI * 0.62}
        target={[0, 0.1, 0]}
        autoRotate
        autoRotateSpeed={0.55}
        enableDamping
        dampingFactor={0.06}
      />
    </Canvas>
  );
}