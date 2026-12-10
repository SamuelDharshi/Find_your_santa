"use client";
import { useMemo, useRef, type MutableRefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Float, Sparkles, Stars } from "@react-three/drei";
import * as THREE from "three";

export type SceneState = { scroll: number; hold: number; pointer: { x: number; y: number } };

const RED = "#c8102e", FUR = "#fbfbf6", SKIN = "#f2b79a", GOLD = "#ffc857", PINE = "#14683f";

/** A modelled Santa Claus: hat, beard, belt, boots, sack. `awake` (0..1) makes him wave and glow. */
function Santa({ state }: { state: MutableRefObject<SceneState> }) {
  const root = useRef<THREE.Group>(null);
  const arm = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const hop = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const belly = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, a = state.current.hold, p = state.current.pointer;
    if (arm.current) arm.current.rotation.z = 2.5 + Math.sin(t * (3 + a * 3)) * (0.14 + a * 0.2); // friendly wave
    if (armL.current) armL.current.rotation.z = -0.5 + Math.sin(t * 2) * 0.03; // holds the reins
    if (head.current) { head.current.rotation.y += (p.x * 0.5 - head.current.rotation.y) * 0.08; head.current.rotation.x += (-p.y * 0.2 - head.current.rotation.x) * 0.08; }
    if (belly.current) belly.current.scale.y = 1 + Math.sin(t * (2 + a * 5)) * 0.015 * (1 + a * 3);
    if (root.current) root.current.rotation.y = Math.sin(t * 0.4) * 0.06;
  });
  return (
    <group ref={root}><group ref={hop}>
      {/* boots */}
      {[-0.25, 0.25].map((x) => (
        <group key={x} position={[x, 0, 0.04]}>
          <mesh position={[0, 0.17, 0]}><cylinderGeometry args={[0.17, 0.19, 0.34, 20]} /><meshStandardMaterial color="#17120f" roughness={0.55} /></mesh>
          <mesh position={[0, 0.06, 0.1]}><boxGeometry args={[0.36, 0.12, 0.5]} /><meshStandardMaterial color="#17120f" roughness={0.5} /></mesh>
          <mesh position={[0, 0.36, 0]}><torusGeometry args={[0.18, 0.05, 10, 24]} /><meshStandardMaterial color={FUR} roughness={1} /></mesh>
        </group>
      ))}
      {/* legs */}
      {[-0.25, 0.25].map((x) => <mesh key={x} position={[x, 0.62, 0]}><cylinderGeometry args={[0.18, 0.2, 0.5, 18]} /><meshStandardMaterial color={RED} roughness={0.8} /></mesh>)}
      {/* coat */}
      <mesh ref={belly} position={[0, 1.38, 0]} scale={[1, 1, 0.86]}><sphereGeometry args={[0.72, 40, 32]} /><meshStandardMaterial color={RED} roughness={0.75} /></mesh>
      <mesh position={[0, 0.98, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.86, 1]}><torusGeometry args={[0.66, 0.1, 16, 48]} /><meshStandardMaterial color={FUR} roughness={1} /></mesh>
      <mesh position={[0, 1.36, 0.6]}><boxGeometry args={[0.13, 0.78, 0.05]} /><meshStandardMaterial color={FUR} roughness={1} /></mesh>
      {/* belt */}
      <mesh position={[0, 1.2, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.86, 1]}><torusGeometry args={[0.7, 0.085, 12, 48]} /><meshStandardMaterial color="#17120f" roughness={0.4} /></mesh>
      <mesh position={[0, 1.2, 0.64]}><boxGeometry args={[0.24, 0.22, 0.05]} /><meshStandardMaterial color={GOLD} metalness={0.9} roughness={0.25} emissive={GOLD} emissiveIntensity={0.25} /></mesh>
      <mesh position={[0, 1.2, 0.67]}><boxGeometry args={[0.13, 0.12, 0.04]} /><meshStandardMaterial color="#17120f" /></mesh>
      {/* left arm (raised, holds a cookie) */}
      <group ref={armL} position={[-0.68, 1.75, 0]} rotation={[0, 0, -0.5]}>
        <mesh position={[0, -0.3, 0]}><capsuleGeometry args={[0.15, 0.42, 8, 16]} /><meshStandardMaterial color={RED} roughness={0.8} /></mesh>
        <mesh position={[0, -0.62, 0]}><torusGeometry args={[0.15, 0.05, 10, 20]} /><meshStandardMaterial color={FUR} roughness={1} /></mesh>
        <mesh position={[0, -0.76, 0]}><sphereGeometry args={[0.15, 18, 14]} /><meshStandardMaterial color="#17120f" /></mesh>
      </group>
      {/* right arm (waves) */}
      <group ref={arm} position={[0.68, 1.75, 0]} rotation={[0, 0, 2.5]}>
        <mesh position={[0, -0.3, 0]}><capsuleGeometry args={[0.15, 0.42, 8, 16]} /><meshStandardMaterial color={RED} roughness={0.8} /></mesh>
        <mesh position={[0, -0.62, 0]}><torusGeometry args={[0.15, 0.05, 10, 20]} /><meshStandardMaterial color={FUR} roughness={1} /></mesh>
        <mesh position={[0, -0.76, 0]}><sphereGeometry args={[0.15, 18, 14]} /><meshStandardMaterial color="#17120f" /></mesh>
      </group>
      {/* head */}
      <group ref={head} position={[0, 2.28, 0.04]}>
        <mesh><sphereGeometry args={[0.36, 32, 28]} /><meshStandardMaterial color={SKIN} roughness={0.7} /></mesh>
        {[-0.14, 0.14].map((x) => (
          <group key={x}>
            <mesh position={[x, 0.05, 0.31]}><sphereGeometry args={[0.04, 12, 12]} /><meshStandardMaterial color="#10131f" /></mesh>
            <mesh position={[x, 0.13, 0.3]} rotation={[0, 0, x > 0 ? -0.2 : 0.2]}><capsuleGeometry args={[0.025, 0.12, 4, 8]} /><meshStandardMaterial color={FUR} roughness={1} /></mesh>
            <mesh position={[x * 1.5, -0.04, 0.3]}><sphereGeometry args={[0.07, 12, 12]} /><meshStandardMaterial color="#f08a8a" roughness={0.8} transparent opacity={0.65} /></mesh>
          </group>
        ))}
        <mesh position={[0, -0.02, 0.35]}><sphereGeometry args={[0.065, 14, 14]} /><meshStandardMaterial color="#e98f87" roughness={0.6} /></mesh>
        {/* beard + moustache */}
        <mesh position={[0, -0.3, 0.1]} scale={[1.05, 1.15, 0.8]}><sphereGeometry args={[0.34, 30, 24]} /><meshStandardMaterial color={FUR} roughness={1} /></mesh>
        <mesh position={[-0.13, -0.11, 0.31]} rotation={[0, 0, 0.5]} scale={[1.5, 0.7, 0.8]}><sphereGeometry args={[0.1, 16, 14]} /><meshStandardMaterial color={FUR} roughness={1} /></mesh>
        <mesh position={[0.13, -0.11, 0.31]} rotation={[0, 0, -0.5]} scale={[1.5, 0.7, 0.8]}><sphereGeometry args={[0.1, 16, 14]} /><meshStandardMaterial color={FUR} roughness={1} /></mesh>
        <mesh position={[0, -0.2, 0.33]} rotation={[0, 0, Math.PI]}><torusGeometry args={[0.07, 0.016, 8, 16, Math.PI]} /><meshStandardMaterial color="#8e2a2a" /></mesh>
        {/* hat */}
        <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.34, 0.1, 14, 40]} /><meshStandardMaterial color={FUR} roughness={1} /></mesh>
        <mesh position={[-0.06, 0.62, 0]} rotation={[0, 0, 0.35]}><coneGeometry args={[0.34, 0.8, 28]} /><meshStandardMaterial color={RED} roughness={0.8} /></mesh>
        <mesh position={[-0.33, 0.95, 0]}><sphereGeometry args={[0.11, 18, 16]} /><meshStandardMaterial color={FUR} roughness={1} /></mesh>
      </group>
    </group></group>
  );
}


const BROWN = "#8b5a2b", BELLY = "#d9b78a";
function Reindeer({ phase, lead = false, state }: { phase: number; lead?: boolean; state: MutableRefObject<SceneState> }) {
  const legs = useRef<(THREE.Group | null)[]>([]);
  const body = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * (7 + state.current.hold * 3) + phase;
    legs.current.forEach((g, i) => { if (g) g.rotation.z = Math.sin(t + (i % 2 ? Math.PI : 0) + (i > 1 ? 1.2 : 0)) * 0.7; });
    if (body.current) body.current.position.y = Math.sin(t * 0.5) * 0.05;
  });
  return (
    <group ref={body}>
      <mesh position={[0, 0.62, 0]} rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[0.2, 0.62, 8, 16]} /><meshStandardMaterial color={BROWN} roughness={0.9} /></mesh>
      <mesh position={[0.05, 0.5, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.7, 1, 0.9]}><capsuleGeometry args={[0.17, 0.5, 6, 12]} /><meshStandardMaterial color={BELLY} roughness={1} /></mesh>
      {/* neck + head */}
      <mesh position={[0.5, 0.92, 0]} rotation={[0, 0, -0.7]}><capsuleGeometry args={[0.1, 0.34, 6, 10]} /><meshStandardMaterial color={BROWN} roughness={0.9} /></mesh>
      <group position={[0.72, 1.12, 0]}>
        <mesh><sphereGeometry args={[0.15, 18, 16]} /><meshStandardMaterial color={BROWN} roughness={0.9} /></mesh>
        <mesh position={[0.16, -0.05, 0]} scale={[1.3, 0.8, 0.8]}><sphereGeometry args={[0.1, 14, 12]} /><meshStandardMaterial color="#6e4520" roughness={0.9} /></mesh>
        <mesh position={[0.27, -0.03, 0]}><sphereGeometry args={[0.055, 14, 12]} /><meshStandardMaterial color={lead ? "#ff2a2a" : "#2a1a10"} emissive={lead ? "#ff1a1a" : "#000"} emissiveIntensity={lead ? 1.6 : 0} /></mesh>
        {[-0.07, 0.07].map((z) => <mesh key={z} position={[0.1, 0.06, z]}><sphereGeometry args={[0.022, 8, 8]} /><meshStandardMaterial color="#10131f" /></mesh>)}
        {[-0.09, 0.09].map((z) => (
          <group key={z} position={[-0.04, 0.12, z]} rotation={[z > 0 ? 0.5 : -0.5, 0, 0.35]}>
            <mesh position={[0, 0.14, 0]}><cylinderGeometry args={[0.013, 0.02, 0.3, 6]} /><meshStandardMaterial color="#e8d9b8" /></mesh>
            <mesh position={[0.07, 0.24, 0]} rotation={[0, 0, -0.9]}><cylinderGeometry args={[0.01, 0.015, 0.16, 6]} /><meshStandardMaterial color="#e8d9b8" /></mesh>
            <mesh position={[-0.05, 0.3, 0]} rotation={[0, 0, 0.7]}><cylinderGeometry args={[0.01, 0.015, 0.14, 6]} /><meshStandardMaterial color="#e8d9b8" /></mesh>
          </group>
        ))}
      </group>
      {/* harness collar with a bell */}
      <mesh position={[0.4, 0.85, 0]} rotation={[0, 0, -0.7]}><torusGeometry args={[0.11, 0.025, 8, 16]} /><meshStandardMaterial color={RED} /></mesh>
      <mesh position={[0.43, 0.74, 0]}><sphereGeometry args={[0.04, 10, 10]} /><meshStandardMaterial color={GOLD} metalness={0.9} roughness={0.25} /></mesh>
      <mesh position={[-0.5, 0.7, 0]} rotation={[0, 0, 0.9]}><coneGeometry args={[0.05, 0.2, 8]} /><meshStandardMaterial color={FUR} /></mesh>
      {/* legs: pivot at the hip */}
      {([[0.3, 0.1], [0.3, -0.1], [-0.3, 0.1], [-0.3, -0.1]] as const).map(([x, z], i) => (
        <group key={i} ref={(g) => { legs.current[i] = g; }} position={[x, 0.5, z]}>
          <mesh position={[0, -0.26, 0]}><cylinderGeometry args={[0.04, 0.03, 0.52, 8]} /><meshStandardMaterial color={BROWN} /></mesh>
          <mesh position={[0, -0.54, 0]}><sphereGeometry args={[0.045, 8, 8]} /><meshStandardMaterial color="#2a1a10" /></mesh>
        </group>
      ))}
    </group>
  );
}

/** Santa arrives from the night sky: sleigh, 8 reindeer (Rudolph leads), a sack and presents. */
function Sleigh({ state }: { state: MutableRefObject<SceneState> }) {
  const root = useRef<THREE.Group>(null);
  const tilt = useRef<THREE.Group>(null);
  const t0 = useRef<number | null>(null);
  const START = useMemo(() => new THREE.Vector3(17, 12, -11), []);
  const MID = useMemo(() => new THREE.Vector3(8, 10, -3), []);
  const END = useMemo(() => new THREE.Vector3(4.5, 2.9, 0.2), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const at = (u: number, out: THREE.Vector3) => out.copy(START).multiplyScalar((1 - u) * (1 - u)).addScaledVector(MID, 2 * u * (1 - u)).addScaledVector(END, u * u);
  useFrame(({ clock }) => {
    if (t0.current === null) t0.current = clock.elapsedTime;
    const t = clock.elapsedTime - t0.current, u = Math.min(1, t / 6.5), e = 1 - Math.pow(1 - u, 3);
    if (!root.current || !tilt.current) return;
    at(e, root.current.position);
    const hover = u >= 1 ? 1 : 0;
    root.current.position.y += hover * (Math.sin(clock.elapsedTime * 1.6) * 0.12 + state.current.hold * 0.1);
    at(Math.min(1, e + 0.02), tmp);
    const descend = Math.max(0, root.current.position.y - tmp.y) * 6; // nose down while swooping in
    tilt.current.rotation.z = -Math.min(0.5, descend) + Math.sin(clock.elapsedTime * 1.2) * 0.02;
    root.current.rotation.y = Math.PI + (1 - e) * 0.25;
  });
  const deer = useMemo(() => Array.from({ length: 8 }, (_, i) => ({ x: 3.1 + Math.floor(i / 2) * 1.2, z: i % 2 ? 0.42 : -0.42, lead: i === 6 })), []);
  return (
    <group ref={root} scale={0.56} position={[17, 12, -11]}>
      <group ref={tilt}>
        {/* sleigh body */}
        <mesh position={[0, 0.7, 0]}><boxGeometry args={[2.2, 0.45, 1.1]} /><meshStandardMaterial color={RED} roughness={0.55} /></mesh>
        <mesh position={[-1.1, 1.05, 0]}><boxGeometry args={[0.18, 1.0, 1.1]} /><meshStandardMaterial color={RED} roughness={0.55} /></mesh>
        <mesh position={[1.18, 0.9, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.3, 0.07, 10, 20, Math.PI]} /><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.3} /></mesh>
        <mesh position={[0, 0.95, 0.56]}><boxGeometry args={[2.2, 0.06, 0.06]} /><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.3} /></mesh>
        <mesh position={[0, 0.95, -0.56]}><boxGeometry args={[2.2, 0.06, 0.06]} /><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.3} /></mesh>
        {[-0.62, 0.62].map((z) => (
          <group key={z} position={[0, 0.1, z]}>
            <mesh position={[-0.1, 0, 0]}><boxGeometry args={[2.7, 0.07, 0.07]} /><meshStandardMaterial color={GOLD} metalness={0.9} roughness={0.2} /></mesh>
            <mesh position={[1.35, 0.2, 0]} rotation={[0, 0, 0]}><torusGeometry args={[0.2, 0.04, 8, 16, Math.PI * 0.9]} /><meshStandardMaterial color={GOLD} metalness={0.9} roughness={0.2} /></mesh>
            <mesh position={[-0.6, 0.35, 0]}><boxGeometry args={[0.06, 0.6, 0.06]} /><meshStandardMaterial color={GOLD} /></mesh>
            <mesh position={[0.6, 0.35, 0]}><boxGeometry args={[0.06, 0.6, 0.06]} /><meshStandardMaterial color={GOLD} /></mesh>
          </group>
        ))}
        {/* seat cushion, Santa and the gifts */}
        <mesh position={[0.15, 1.0, 0]}><boxGeometry args={[0.9, 0.18, 0.9]} /><meshStandardMaterial color="#7a1020" /></mesh>
        <group position={[0.15, 0.85, 0]} rotation={[0, Math.PI - 0.5, 0]} scale={0.6}><Santa state={state} /></group>
        <group position={[-0.7, 0.95, 0]}>
          <mesh scale={[1, 1.2, 1]} position={[0, 0.35, 0]}><sphereGeometry args={[0.55, 24, 20]} /><meshStandardMaterial color="#8a5a32" roughness={1} /></mesh>
          <mesh position={[0, 0.98, 0]}><torusGeometry args={[0.16, 0.045, 8, 18]} /><meshStandardMaterial color={GOLD} /></mesh>
          <mesh position={[0.1, 1.15, 0.1]} rotation={[0.2, 0.5, 0.2]}><boxGeometry args={[0.28, 0.28, 0.28]} /><meshStandardMaterial color={PINE} /></mesh>
          <mesh position={[-0.12, 1.12, -0.15]} rotation={[0, 0.3, 0.3]}><boxGeometry args={[0.24, 0.24, 0.24]} /><meshStandardMaterial color="#2b5fa8" /></mesh>
        </group>
        {[[0.7, 0.98, 0.3, RED], [0.65, 0.98, -0.3, "#d89a1d"], [-0.2, 0.98, -0.34, "#2b5fa8"]].map(([x, y, z, c], i) => (
          <group key={i} position={[x as number, y as number, z as number]} rotation={[0, i, 0]}>
            <mesh><boxGeometry args={[0.28, 0.24, 0.28]} /><meshStandardMaterial color={c as string} /></mesh>
            <mesh position={[0, 0, 0]}><boxGeometry args={[0.06, 0.25, 0.29]} /><meshStandardMaterial color={GOLD} /></mesh>
          </group>
        ))}
        {/* reins to the team */}
        {[-0.42, 0.42].map((z) => <mesh key={z} position={[3.85, 0.9, z]}><boxGeometry args={[5.4, 0.03, 0.03]} /><meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.35} /></mesh>)}
        {deer.map((d, i) => <group key={i} position={[d.x, 0.35, d.z]}><Reindeer phase={i * 0.8} lead={d.lead} state={state} /></group>)}
        <Sparkles count={50} scale={[9, 2.6, 2.6]} position={[2, 1, 0]} size={5} speed={0.8} color="#ffe39a" opacity={0.9} />
      </group>
    </group>
  );
}

function Present({ position, color, ribbon = GOLD, size = 0.4, rot = 0 }: { position: [number, number, number]; color: string; ribbon?: string; size?: number; rot?: number }) {
  return (
    <group position={position} rotation={[0, rot, 0]}>
      <mesh position={[0, size / 2, 0]}><boxGeometry args={[size, size, size]} /><meshStandardMaterial color={color} roughness={0.55} /></mesh>
      <mesh position={[0, size / 2, 0]}><boxGeometry args={[size * 1.02, size * 1.02, size * 0.16]} /><meshStandardMaterial color={ribbon} metalness={0.4} roughness={0.35} /></mesh>
      <mesh position={[0, size / 2, 0]}><boxGeometry args={[size * 0.16, size * 1.02, size * 1.02]} /><meshStandardMaterial color={ribbon} metalness={0.4} roughness={0.35} /></mesh>
      <mesh position={[0, size * 1.06, 0]}><torusKnotGeometry args={[size * 0.1, size * 0.035, 40, 8]} /><meshStandardMaterial color={ribbon} metalness={0.4} roughness={0.35} /></mesh>
    </group>
  );
}

function Tree({ position, scale = 1, state }: { position: [number, number, number]; scale?: number; state: MutableRefObject<SceneState> }) {
  const bulbs = useRef<THREE.Group>(null);
  const colors = ["#ff3b4f", "#ffc857", "#5ad1ff", "#7dff9a", "#ff8ad8"];
  const lights = useMemo(() => Array.from({ length: 30 }, (_, i) => {
    const h = i / 30, y = 0.5 + h * 2.4, r = (1 - h) * 0.95 + 0.06, a = h * Math.PI * 9;
    return { p: [Math.cos(a) * r, y, Math.sin(a) * r] as [number, number, number], c: colors[i % colors.length], o: i * 0.7 };
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame(({ clock }) => {
    bulbs.current?.children.forEach((m, i) => {
      const mat = (m as THREE.Mesh).material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = (1.2 + Math.sin(clock.elapsedTime * 2.4 + lights[i].o) * 0.9) * (0.7 + state.current.hold);
    });
  });
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.16, 0.2, 0.4, 10]} /><meshStandardMaterial color="#5b3a21" roughness={1} /></mesh>
      {[0, 1, 2, 3].map((i) => <mesh key={i} position={[0, 0.75 + i * 0.62, 0]}><coneGeometry args={[1.05 - i * 0.22, 1.05, 26]} /><meshStandardMaterial color={i % 2 ? "#1a7a4a" : PINE} roughness={0.9} /></mesh>)}
      <group ref={bulbs}>{lights.map((l, i) => <mesh key={i} position={l.p}><sphereGeometry args={[0.055, 10, 10]} /><meshStandardMaterial color={l.c} emissive={l.c} emissiveIntensity={1.5} /></mesh>)}</group>
      <mesh position={[0, 3.35, 0]}><octahedronGeometry args={[0.2]} /><meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={2.2} metalness={0.6} /></mesh>
      <pointLight position={[0, 2, 0]} color="#ffb454" intensity={4} distance={6} />
    </group>
  );
}

function House({ position, rot, hue }: { position: [number, number, number]; rot: number; hue: string }) {
  return (
    <group position={position} rotation={[0, rot, 0]}>
      <mesh position={[0, 0.35, 0]}><boxGeometry args={[0.9, 0.7, 0.75]} /><meshStandardMaterial color="#e8d3b3" roughness={0.9} /></mesh>
      <mesh position={[0, 0.9, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[0.78, 0.5, 4]} /><meshStandardMaterial color={hue} roughness={0.8} /></mesh>
      <mesh position={[0, 1.02, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[0.72, 0.18, 4]} /><meshStandardMaterial color={FUR} roughness={1} /></mesh>
      <mesh position={[0.22, 0.4, 0.38]}><planeGeometry args={[0.2, 0.24]} /><meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={1.8} /></mesh>
      <mesh position={[-0.22, 0.4, 0.38]}><planeGeometry args={[0.2, 0.24]} /><meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={1.4} /></mesh>
      <mesh position={[0.28, 1.05, -0.1]}><boxGeometry args={[0.14, 0.3, 0.14]} /><meshStandardMaterial color="#7a3b2b" /></mesh>
    </group>
  );
}

function Snowfall() {
  const ref = useRef<THREE.Points>(null);
  const pos = useMemo(() => {
    const n = 700, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = (Math.random() - 0.5) * 22; a[i * 3 + 1] = Math.random() * 10 - 1; a[i * 3 + 2] = (Math.random() - 0.5) * 16 - 2; }
    return a;
  }, []);
  useFrame((_, dt) => {
    const g = ref.current?.geometry.attributes.position as THREE.BufferAttribute | undefined;
    if (!g) return;
    for (let i = 0; i < g.count; i++) {
      let y = g.getY(i) - dt * (0.35 + (i % 7) * 0.05); if (y < -1) y = 9;
      g.setY(i, y); g.setX(i, g.getX(i) + Math.sin(y * 1.3 + i) * dt * 0.1);
    }
    g.needsUpdate = true;
  });
  return <points ref={ref}><bufferGeometry><bufferAttribute attach="attributes-position" args={[pos, 3]} /></bufferGeometry><pointsMaterial color="#fff" size={0.06} sizeAttenuation transparent opacity={0.9} depthWrite={false} /></points>;
}

/** camera path: hero close-up -> circle the village -> high view -> back to the tree */
const PATH: { t: number; pos: [number, number, number]; look: [number, number, number] }[] = [
  { t: 0, pos: [0.2, 2.6, 10.2], look: [0.2, 2.0, 0] },
  { t: 0.3, pos: [-3.8, 2.2, 5.2], look: [0, 1.5, 0] },
  { t: 0.62, pos: [-1, 6.2, 8.6], look: [0, 0.8, -1.5] },
  { t: 1, pos: [3.6, 3.2, 4.6], look: [-2.2, 1.6, -0.5] },
];
function Rig({ state }: { state: MutableRefObject<SceneState> }) {
  const look = useRef(new THREE.Vector3());
  const portrait = useThree((t) => t.size.width < t.size.height);
  useFrame(({ camera }) => {
    const s = state.current.scroll;
    let i = 0; while (i < PATH.length - 2 && s > PATH[i + 1].t) i++;
    const a = PATH[i], b = PATH[i + 1], k = THREE.MathUtils.smoothstep((s - a.t) / (b.t - a.t), 0, 1);
    const target = new THREE.Vector3(...a.pos).lerp(new THREE.Vector3(...b.pos), k);
    const lookAt = new THREE.Vector3(...a.look).lerp(new THREE.Vector3(...b.look), k);
    if (portrait) { target.z *= 1.45; target.x *= 0.4; lookAt.x *= 0.15; lookAt.y -= 1.9; } // phone: Santa centred in the upper half
    target.x += state.current.pointer.x * 0.4; target.y += state.current.pointer.y * 0.2;
    camera.position.lerp(target, 0.07);
    look.current.lerp(lookAt, 0.07);
    camera.lookAt(look.current);
  });
  return null;
}

function World({ state }: { state: MutableRefObject<SceneState> }) {
  const glow = useRef<THREE.PointLight>(null);
  const houses = useMemo(() => Array.from({ length: 9 }, (_, i) => {
    const a = Math.PI * (0.12 + (i / 8) * 0.76), r = 7 + (i % 3) * 0.9;
    return { p: [Math.cos(a) * r * 1.2, 0, -Math.sin(a) * r * 0.9 - 1.5] as [number, number, number], rot: Math.PI + Math.cos(a) * 0.5, hue: [RED, PINE, "#2b5fa8", "#d89a1d"][i % 4] };
  }), []);
  useFrame(({ clock }) => { if (glow.current) glow.current.intensity = 5 + state.current.hold * 14 + Math.sin(clock.elapsedTime * 2) * 0.8; });
  return (
    <>
      <fog attach="fog" args={["#0b1230", 10, 30]} />
      <ambientLight intensity={0.55} color="#aab8ff" />
      <directionalLight position={[4, 8, 5]} intensity={1.5} color="#ffe6c7" />
      <pointLight ref={glow} position={[0, 2.6, 2.4]} color="#ffb35c" distance={9} />
      <Stars radius={50} depth={30} count={1800} factor={3} fade speed={0.6} />
      <Rig state={state} />

      {/* snowy ground with rolling hills */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}><circleGeometry args={[18, 64]} /><meshStandardMaterial color="#c3d0ee" roughness={1} /></mesh>
      {[[-6, -4, 3], [7, -6, 4], [0, -9, 5]].map(([x, z, r], i) => <mesh key={i} position={[x, -r * 0.6, z]}><sphereGeometry args={[r, 32, 20]} /><meshStandardMaterial color="#b9c8e8" roughness={1} /></mesh>)}

      <Sleigh state={state} />
      <Tree position={[2.8, 0, -1.2]} scale={1.15} state={state} />
      <Tree position={[-4.4, 0, -3]} scale={0.9} state={state} />
      <Tree position={[5.4, 0, -4]} scale={0.8} state={state} />
      <Present position={[1.2, 0, 1.4]} color={RED} size={0.5} rot={0.4} />
      <Present position={[1.9, 0, 0.8]} color={PINE} ribbon="#fff" size={0.38} rot={-0.3} />
      <Present position={[-1.6, 0, 1.6]} color="#2b5fa8" size={0.42} rot={0.2} />
      <Present position={[-2.3, 0, 0.9]} color="#d89a1d" ribbon={RED} size={0.34} rot={0.7} />
      {houses.map((h, i) => <House key={i} position={h.p} rot={h.rot} hue={h.hue} />)}

      <Sparkles count={70} scale={[7, 4.5, 6]} position={[0, 2.2, 0]} size={4} speed={0.35 + 0} color="#ffd98a" opacity={0.9} />
      <Snowfall />
    </>
  );
}

export default function SantaScene({ state }: { state: MutableRefObject<SceneState> }) {
  return (
    <Canvas shadows={false} camera={{ position: [0.6, 2.6, 9.4], fov: 40 }} dpr={[1, 1.75]} gl={{ antialias: true }} aria-hidden>
      <World state={state} />
    </Canvas>
  );
}
