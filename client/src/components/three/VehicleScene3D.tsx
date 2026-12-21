import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls, RoundedBox } from '@react-three/drei';
import { ChevronDown, Pause, Play } from 'lucide-react';
import type * as THREE from 'three';
import type { VehicleCategory } from '../../types';
import { useAppStore } from '../../store/useAppStore';

interface VehicleScene3DProps {
  category: VehicleCategory;
  height?: number | string;
  compact?: boolean;
  sosActive?: boolean;
  showNodes?: boolean;
  showHint?: boolean;
  collapsibleNodes?: boolean;
  onSelectCategory?: (cat: VehicleCategory) => void;
  onNodeClick?: (subsystem: string) => void;
}

class CanvasErrorBoundary extends React.Component<{ fallback: React.ReactNode; children: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

const NODE_MAP: Record<VehicleCategory, Array<{ label: string; sub: string; pos: [number, number, number] }>> = {
  ev: [
    { label: 'HV Battery Pack', sub: 'battery', pos: [0, -0.05, 0.92] },
    { label: 'CCS2 Charge Port', sub: 'ev_charging', pos: [-1.18, 0.32, 0.88] },
    { label: 'Front Brake & Motor', sub: 'towing', pos: [1.32, 0.14, 0.82] },
  ],
  car: [
    { label: 'Engine Bay', sub: 'mechanic', pos: [1.28, 0.34, 0.56] },
    { label: 'Front Tyre & Brake', sub: 'tyre', pos: [1.14, -0.22, 0.94] },
    { label: 'Exhaust & Rear', sub: 'mechanic', pos: [-1.42, 0.08, 0.62] },
  ],
  two_wheeler: [
    { label: 'Powertrain / Fuel', sub: 'mechanic', pos: [0.15, 0.25, 0.38] },
    { label: 'Front Fork & Disc', sub: 'tyre', pos: [0.85, -0.1, 0.28] },
  ],
  bus: [
    { label: 'HVAC Roof Unit', sub: 'mechanic', pos: [0.2, 1.32, 0.55] },
    { label: 'Heavy Axle & Tyre', sub: 'tyre', pos: [1.35, -0.18, 0.96] },
  ],
  truck: [
    { label: 'Cab & Cooling', sub: 'mechanic', pos: [1.48, 0.42, 0.82] },
    { label: 'Cargo Bay', sub: 'towing', pos: [-0.72, 0.88, 0.88] },
    { label: 'Rear Dual Axle', sub: 'tyre', pos: [-1.15, -0.2, 0.96] },
  ],
};

function Wheel({ pos, radius = 0.33, width = 0.24, paused }: { pos: [number, number, number]; radius?: number; width?: number; paused: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (!paused && ref.current) {
      ref.current.rotation.z -= delta * 0.45;
    }
  });
  return (
    <group position={pos} ref={ref}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[radius, radius, width, 24]} />
        <meshStandardMaterial color="#12151a" roughness={0.86} metalness={0.12} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[radius * 0.62, radius * 0.62, width + 0.015, 16]} />
        <meshStandardMaterial color="#6e7887" roughness={0.3} metalness={0.85} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[radius * 0.24, radius * 0.24, width + 0.025, 10]} />
        <meshStandardMaterial color="#f5a524" roughness={0.35} metalness={0.7} />
      </mesh>
    </group>
  );
}

function ProceduralVehicle({ category, paused, sosActive, showNodes, onNodeClick }: {
  category: VehicleCategory;
  paused: boolean;
  sosActive?: boolean;
  showNodes?: boolean;
  onNodeClick?: (sub: string) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const [activeNode, setActiveNode] = useState<string | null>(null);

  const paintMat = useMemo(() => ({
    ev: { color: '#4c5f7c', metalness: 0.62, roughness: 0.24 },
    car: { color: '#566275', metalness: 0.6, roughness: 0.26 },
    two_wheeler: { color: '#616c7d', metalness: 0.68, roughness: 0.22 },
    bus: { color: '#4b5769', metalness: 0.52, roughness: 0.32 },
    truck: { color: '#465263', metalness: 0.56, roughness: 0.3 },
  }), []);

  useFrame((state, delta) => {
    if (!paused) {
      if (groupRef.current) {
        groupRef.current.rotation.y += delta * 0.18;
        groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 1.4) * 0.03;
      }
      if (ringRef.current) {
        ringRef.current.rotation.z += delta * 0.35;
      }
    }
  });

  const accentHex = sosActive ? '#d9383e' : category === 'ev' ? '#56a2f5' : '#f5a524';
  const bodyProps = paintMat[category];
  const nodes = NODE_MAP[category];

  return (
    <group ref={groupRef}>
      {/* Ground scan & telemetry ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.66, 0]}>
        <ringGeometry args={[2.55, 2.61, 80]} />
        <meshBasicMaterial color={accentHex} transparent opacity={sosActive ? 0.65 : 0.42} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.665, 0]}>
        <ringGeometry args={[2.82, 2.845, 80]} />
        <meshBasicMaterial color="#eff2f6" transparent opacity={0.14} />
      </mesh>

      {category === 'ev' && (
        <group>
          <RoundedBox args={[3.72, 0.56, 1.62]} radius={0.14} smoothness={4} position={[0, -0.04, 0]} castShadow receiveShadow>
            <meshPhysicalMaterial {...bodyProps} clearcoat={0.9} clearcoatRoughness={0.14} />
          </RoundedBox>
          <RoundedBox args={[2.08, 0.48, 1.42]} radius={0.16} smoothness={4} position={[0.04, 0.42, 0]} castShadow>
            <meshPhysicalMaterial color="#132133" roughness={0.1} metalness={0.45} transmission={0.12} clearcoat={1} />
          </RoundedBox>
          <RoundedBox args={[1.56, 0.08, 1.28]} radius={0.03} smoothness={2} position={[0.04, 0.66, 0]}>
            <meshPhysicalMaterial {...bodyProps} clearcoat={0.9} />
          </RoundedBox>
          {/* Underbody HV battery indicator strip */}
          <mesh position={[0, -0.34, 0]}>
            <boxGeometry args={[2.18, 0.07, 1.44]} />
            <meshStandardMaterial color="#56a2f5" emissive="#56a2f5" emissiveIntensity={sosActive ? 0.35 : 0.75} roughness={0.3} />
          </mesh>
          {/* Full-width EV headlight & taillight bars */}
          <mesh position={[1.86, 0.04, 0]}>
            <boxGeometry args={[0.05, 0.09, 1.38]} />
            <meshStandardMaterial color="#fff3d1" emissive="#ffe1a6" emissiveIntensity={1.6} />
          </mesh>
          <mesh position={[-1.86, 0.1, 0]}>
            <boxGeometry args={[0.05, 0.08, 1.38]} />
            <meshStandardMaterial color="#ff4c52" emissive="#d9383e" emissiveIntensity={1.4} />
          </mesh>
          <Wheel pos={[-1.18, -0.36, -0.82]} paused={paused} />
          <Wheel pos={[-1.18, -0.36, 0.82]} paused={paused} />
          <Wheel pos={[1.18, -0.36, -0.82]} paused={paused} />
          <Wheel pos={[1.18, -0.36, 0.82]} paused={paused} />
        </group>
      )}

      {category === 'car' && (
        <group>
          <RoundedBox args={[3.8, 0.52, 1.62]} radius={0.12} smoothness={4} position={[0, -0.06, 0]} castShadow receiveShadow>
            <meshPhysicalMaterial {...bodyProps} clearcoat={0.85} clearcoatRoughness={0.18} />
          </RoundedBox>
          <RoundedBox args={[1.95, 0.5, 1.42]} radius={0.12} smoothness={4} position={[-0.22, 0.4, 0]} castShadow>
            <meshPhysicalMaterial color="#182230" roughness={0.14} metalness={0.35} clearcoat={1} />
          </RoundedBox>
          <RoundedBox args={[1.42, 0.08, 1.28]} radius={0.03} smoothness={2} position={[-0.22, 0.65, 0]}>
            <meshPhysicalMaterial {...bodyProps} clearcoat={0.85} />
          </RoundedBox>
          <mesh position={[1.91, -0.01, -0.5]}>
            <boxGeometry args={[0.06, 0.13, 0.36]} />
            <meshStandardMaterial color="#fff3d1" emissive="#f5b841" emissiveIntensity={1.5} />
          </mesh>
          <mesh position={[1.91, -0.01, 0.5]}>
            <boxGeometry args={[0.06, 0.13, 0.36]} />
            <meshStandardMaterial color="#fff3d1" emissive="#f5b841" emissiveIntensity={1.5} />
          </mesh>
          <mesh position={[-1.91, 0.02, -0.52]}>
            <boxGeometry args={[0.06, 0.12, 0.34]} />
            <meshStandardMaterial color="#ff4c52" emissive="#d9383e" emissiveIntensity={1.4} />
          </mesh>
          <mesh position={[-1.91, 0.02, 0.52]}>
            <boxGeometry args={[0.06, 0.12, 0.34]} />
            <meshStandardMaterial color="#ff4c52" emissive="#d9383e" emissiveIntensity={1.4} />
          </mesh>
          <Wheel pos={[-1.18, -0.36, -0.82]} paused={paused} />
          <Wheel pos={[-1.18, -0.36, 0.82]} paused={paused} />
          <Wheel pos={[1.18, -0.36, -0.82]} paused={paused} />
          <Wheel pos={[1.18, -0.36, 0.82]} paused={paused} />
        </group>
      )}

      {category === 'two_wheeler' && (
        <group>
          <RoundedBox args={[1.38, 0.38, 0.34]} radius={0.08} smoothness={3} position={[0, 0.06, 0]} castShadow>
            <meshPhysicalMaterial {...bodyProps} clearcoat={0.85} />
          </RoundedBox>
          <RoundedBox args={[0.68, 0.28, 0.38]} radius={0.1} smoothness={3} position={[0.28, 0.36, 0]} castShadow>
            <meshStandardMaterial color="#f5a524" roughness={0.32} metalness={0.5} />
          </RoundedBox>
          <RoundedBox args={[0.72, 0.12, 0.3]} radius={0.05} smoothness={2} position={[-0.45, 0.28, 0]}>
            <meshStandardMaterial color="#181b20" roughness={0.9} />
          </RoundedBox>
          <mesh position={[0.76, 0.58, 0]}>
            <boxGeometry args={[0.1, 0.1, 0.92]} />
            <meshStandardMaterial color="#8c95a3" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[0.88, 0.38, 0]}>
            <boxGeometry args={[0.1, 0.16, 0.22]} />
            <meshStandardMaterial color="#fff3d1" emissive="#f5b841" emissiveIntensity={1.6} />
          </mesh>
          <Wheel pos={[-0.92, -0.26, 0]} radius={0.41} width={0.19} paused={paused} />
          <Wheel pos={[0.92, -0.26, 0]} radius={0.41} width={0.19} paused={paused} />
        </group>
      )}

      {category === 'bus' && (
        <group>
          <RoundedBox args={[4.5, 1.38, 1.62]} radius={0.14} smoothness={4} position={[0, 0.28, 0]} castShadow receiveShadow>
            <meshPhysicalMaterial {...bodyProps} clearcoat={0.75} clearcoatRoughness={0.24} />
          </RoundedBox>
          <RoundedBox args={[4.12, 0.54, 1.66]} radius={0.08} smoothness={3} position={[0.04, 0.52, 0]}>
            <meshPhysicalMaterial color="#142230" roughness={0.12} metalness={0.45} clearcoat={1} />
          </RoundedBox>
          <RoundedBox args={[2.1, 0.16, 1.05]} radius={0.05} smoothness={2} position={[0.1, 1.04, 0]}>
            <meshStandardMaterial color="#232830" roughness={0.5} metalness={0.4} />
          </RoundedBox>
          <mesh position={[2.26, -0.2, 0]}>
            <boxGeometry args={[0.06, 0.12, 1.36]} />
            <meshStandardMaterial color="#fff3d1" emissive="#f5b841" emissiveIntensity={1.4} />
          </mesh>
          <mesh position={[-2.26, -0.18, 0]}>
            <boxGeometry args={[0.06, 0.14, 1.36]} />
            <meshStandardMaterial color="#ff4c52" emissive="#d9383e" emissiveIntensity={1.4} />
          </mesh>
          <Wheel pos={[-1.42, -0.44, -0.82]} radius={0.35} paused={paused} />
          <Wheel pos={[-1.42, -0.44, 0.82]} radius={0.35} paused={paused} />
          <Wheel pos={[1.42, -0.44, -0.82]} radius={0.35} paused={paused} />
          <Wheel pos={[1.42, -0.44, 0.82]} radius={0.35} paused={paused} />
        </group>
      )}

      {category === 'truck' && (
        <group>
          <RoundedBox args={[1.22, 1.08, 1.54]} radius={0.12} smoothness={3} position={[1.42, 0.14, 0]} castShadow>
            <meshPhysicalMaterial {...bodyProps} clearcoat={0.78} />
          </RoundedBox>
          <RoundedBox args={[0.88, 0.44, 1.58]} radius={0.06} smoothness={2} position={[1.58, 0.34, 0]}>
            <meshPhysicalMaterial color="#142230" roughness={0.12} metalness={0.45} />
          </RoundedBox>
          <RoundedBox args={[2.8, 1.34, 1.62]} radius={0.06} smoothness={2} position={[-0.64, 0.3, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#252c36" roughness={0.42} metalness={0.38} />
          </RoundedBox>
          <mesh position={[-0.64, 0.3, 0.82]}>
            <boxGeometry args={[2.45, 0.09, 0.03]} />
            <meshStandardMaterial color="#f5a524" emissive="#f5a524" emissiveIntensity={0.45} />
          </mesh>
          <mesh position={[-0.64, 0.3, -0.82]}>
            <boxGeometry args={[2.45, 0.09, 0.03]} />
            <meshStandardMaterial color="#f5a524" emissive="#f5a524" emissiveIntensity={0.45} />
          </mesh>
          <mesh position={[2.04, -0.2, 0]}>
            <boxGeometry args={[0.06, 0.12, 1.3]} />
            <meshStandardMaterial color="#fff3d1" emissive="#f5b841" emissiveIntensity={1.5} />
          </mesh>
          <Wheel pos={[-1.4, -0.44, -0.8]} radius={0.35} paused={paused} />
          <Wheel pos={[-1.4, -0.44, 0.8]} radius={0.35} paused={paused} />
          <Wheel pos={[-0.58, -0.44, -0.8]} radius={0.35} paused={paused} />
          <Wheel pos={[-0.58, -0.44, 0.8]} radius={0.35} paused={paused} />
          <Wheel pos={[1.45, -0.44, -0.8]} radius={0.35} paused={paused} />
          <Wheel pos={[1.45, -0.44, 0.8]} radius={0.35} paused={paused} />
        </group>
      )}

      {/* Interactive diagnostic subsystem nodes (3D spheres always crisp; HTML tooltip only on active/hovered node so labels never collide) */}
      {showNodes && nodes.map((node) => (
        <group position={node.pos} key={node.label}>
          <mesh
            onPointerOver={(e) => { e.stopPropagation(); setActiveNode(node.label); }}
            onPointerOut={() => setActiveNode((cur) => (cur === node.label ? null : cur))}
            onClick={(e) => { e.stopPropagation(); onNodeClick?.(node.sub); }}
          >
            <sphereGeometry args={[activeNode === node.label ? 0.11 : 0.08, 16, 16]} />
            <meshStandardMaterial
              color={accentHex}
              emissive={accentHex}
              emissiveIntensity={activeNode === node.label ? 2.4 : 1.15}
            />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.14, 16, 16]} />
            <meshBasicMaterial color={accentHex} transparent opacity={activeNode === node.label ? 0.28 : 0.12} />
          </mesh>
          {activeNode === node.label && (
            <Html distanceFactor={7.5} position={[0, 0.26, 0]} style={{ pointerEvents: 'none' }}>
              <div className="whitespace-nowrap rounded-md border border-[#f5a524]/70 bg-[#13161b]/95 px-2.5 py-1 text-[12px] font-medium text-[#eff2f6] backdrop-blur-md"> {/* avoid-ai-design-ignore: K3 label floating directly over live 3D WebGL vehicle */}
                {node.label}
              </div>
            </Html>
          )}
        </group>
      ))}
    </group>
  );
}

const VEHICLE_CHIPS: Array<{ id: VehicleCategory; label: string }> = [
  { id: 'ev', label: 'EV' },
  { id: 'car', label: 'Car' },
  { id: 'two_wheeler', label: 'Two-wheeler' },
  { id: 'bus', label: 'Bus' },
  { id: 'truck', label: 'Truck' },
];

export function VehicleScene3D({
  category,
  height = 420,
  compact = false,
  sosActive = false,
  showNodes = true,
  showHint = true,
  collapsibleNodes = false,
  onSelectCategory,
  onNodeClick,
}: VehicleScene3DProps) {
  const { motionPaused, setMotionPaused } = useAppStore();
  const [prefersReduced, setPrefersReduced] = useState(false);
  const [nodesExpanded, setNodesExpanded] = useState(false);

  useEffect(() => {
    const q = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReduced(q.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
    q.addEventListener('change', onChange);
    return () => q.removeEventListener('change', onChange);
  }, []);

  const paused = motionPaused || prefersReduced;

  const fallback = (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-[14px] bg-[#13161b] p-6 text-center text-sm text-[#b0b8c4]">
      <div className="font-display text-xl text-[#eff2f6]">3D Preview Unavailable</div>
      <p className="max-w-xs text-xs text-[#8c95a3]">
        WebGL is unavailable on this device. All diagnosis, map, and roadside dispatch workflows remain active.
      </p>
    </div>
  );

  return (
    <div className="flex flex-col gap-2">
      <div
        className="relative overflow-hidden rounded-[14px] border border-[var(--border-subtle)] bg-[#0f1217]"
        style={{ height, minHeight: compact ? 220 : 320 }}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: sosActive
              ? 'radial-gradient(60% 50% at 50% 48%, rgba(217,56,62,0.16), transparent 72%)'
              : category === 'ev'
                ? 'radial-gradient(60% 50% at 50% 48%, rgba(86,162,245,0.13), transparent 72%)'
                : 'radial-gradient(60% 50% at 50% 48%, rgba(245,165,36,0.11), transparent 72%)',
          }}
        />

        <CanvasErrorBoundary fallback={fallback}>
          <Canvas
            shadows
            dpr={[1, 2]}
            camera={{ position: compact ? [5.4, 2.5, 5.4] : [5.2, 2.4, 5.8], fov: 36 }}
            aria-label={`Interactive 3D ${category} vehicle model`}
          >
            <ambientLight intensity={0.72} />
            <directionalLight position={[6, 8, 5]} intensity={2.0} color="#fff6e8" castShadow />
            <directionalLight position={[-6, 4, 4]} intensity={1.15} color={sosActive ? '#ff8a8e' : '#9cc9ff'} />
            <directionalLight position={[0, 3, -6]} intensity={0.95} color="#ffe0aa" />
            <hemisphereLight args={['#c8daf2', '#1d222b', 0.65]} />
            <ProceduralVehicle
              category={category}
              paused={paused}
              sosActive={sosActive}
              showNodes={showNodes && !compact}
              onNodeClick={onNodeClick}
            />
            <ContactShadows position={[0, -0.66, 0]} opacity={0.55} scale={9} blur={2.2} far={4} color="#000000" />
            <OrbitControls
              enablePan={false}
              enableZoom={false}
              minPolarAngle={Math.PI / 5}
              maxPolarAngle={Math.PI / 2.25}
              enableDamping
              dampingFactor={0.08}
            />
          </Canvas>
        </CanvasErrorBoundary>

        {/* Top overlay controls */}
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          {showHint ? (
            <span className="glass-depth rounded-md px-2.5 py-1 text-xs text-[#b0b8c4]">
              Drag to orbit 3D
            </span>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => setMotionPaused(!motionPaused)}
            className="glass-depth pointer-events-auto inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-[#eff2f6] transition-colors hover:border-[#f5a524]"
          >
            {paused ? <Play size={13} aria-hidden="true" /> : <Pause size={13} aria-hidden="true" />}
            {paused ? 'Play rotation' : 'Pause rotation'}
          </button>
        </div>

        {/* Bottom vehicle switcher */}
        {onSelectCategory && (
          <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Vehicle category">
            {VEHICLE_CHIPS.map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectCategory(c.id)}
                  className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#f5a524] text-[#111316]'
                      : 'glass-depth text-[#b0b8c4] hover:text-[#eff2f6]'
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Keyboard-accessible subsystem inspector bar below canvas (zero overlap on 390px mobile or rotating 3D) */}
      {showNodes && !compact && onNodeClick && (
        collapsibleNodes ? (
          <div className="flex flex-col gap-2">
            <div>
              <button
                type="button"
                aria-expanded={nodesExpanded}
                onClick={() => setNodesExpanded((v) => !v)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[7px] px-1 text-[12px] font-medium text-[#98a2b0] transition-colors hover:text-[#eff2f6]"
              >
                <span>Inspect subsystems</span>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className={`transition-transform duration-150 ${nodesExpanded ? 'rotate-180' : ''}`}
                />
              </button>
            </div>
            {nodesExpanded && (
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Inspect vehicle subsystem">
                {NODE_MAP[category].map((n) => (
                  <button
                    key={n.label}
                    type="button"
                    onClick={() => onNodeClick(n.sub)}
                    className="min-h-[36px] rounded-[7px] border border-[rgba(239,242,246,0.12)] bg-[#13161b] px-3 py-1 text-[12px] font-medium text-[#d2d8e0] transition-colors hover:border-[#f5a524] hover:text-[#f5a524]"
                  >
                    {n.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Inspect vehicle subsystem">
            <span className="text-[12px] text-[#8c95a3]">Inspect subsystem:</span>
            {NODE_MAP[category].map((n) => (
              <button
                key={n.label}
                type="button"
                onClick={() => onNodeClick(n.sub)}
                className="min-h-[36px] rounded-[7px] border border-[rgba(239,242,246,0.12)] bg-[#13161b] px-3 py-1 text-[12px] font-medium text-[#d2d8e0] transition-colors hover:border-[#f5a524] hover:text-[#f5a524]"
              >
                {n.label}
              </button>
            ))}
          </div>
        )
      )}
    </div>
  );
}
