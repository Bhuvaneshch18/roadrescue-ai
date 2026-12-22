import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls, RoundedBox } from '@react-three/drei';
import { ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';

const TOTAL_DURATION = 12.8;

const BEATS = [
  { id: 0, start: 0.0, end: 2.3, label: 'Driving on highway' },
  { id: 1, start: 2.3, end: 4.3, label: 'Car breaks down' },
  { id: 2, start: 4.3, end: 6.4, label: 'Requesting help on RoadRescue AI' },
  { id: 3, start: 6.4, end: 8.9, label: 'Mechanic arriving on scooty' },
  { id: 4, start: 8.9, end: TOTAL_DURATION, label: 'Repaired and back on the road' },
] as const;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};
const easeOut = (t: number) => {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
};

class CanvasErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function makeAsphaltTextures(isDark: boolean): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d')!;
  cctx.fillStyle = isDark ? '#24221e' : '#3a4149';
  cctx.fillRect(0, 0, size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random tarmac aggregate grain
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 16000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = rand() * 1.9 + 0.5;
    const shade = Math.floor(rand() * 44 - 22);
    const base = isDark ? 36 : 60;
    const v = Math.max(12, Math.min(130, base + shade));
    cctx.fillStyle = `rgb(${v},${v + (isDark ? -1 : 3)},${v + (isDark ? -3 : 7)})`;
    cctx.fillRect(x, y, r, r);

    const bv = Math.floor(128 + shade * 2.4);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, r, r);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 2);
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(14, 2);
  bump.anisotropy = 8;

  return { map, bump };
}

function makeGrassTexture(isDark: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = isDark ? '#20241c' : '#7f9a7f';
  ctx.fillRect(0, 0, size, size);
  let seed = 99;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const d = Math.floor(rand() * 24 - 12);
    const r = Math.max(8, (isDark ? 32 : 124) + d);
    const g = Math.max(10, (isDark ? 38 : 150) + d);
    const b = Math.max(8, (isDark ? 28 : 120) + d);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCarBodyGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Smooth sedan / sport-hatch side silhouette with curved wheel-arch cutouts
  shape.moveTo(-1.72, 0.08);
  shape.lineTo(-1.38, 0.08);
  // Rear wheel arch cutout (centered at x = -1.04, y = 0.06)
  shape.absarc(-1.04, 0.06, 0.36, Math.PI - 0.06, 0.06, true);
  // Rocker sill between wheels
  shape.lineTo(0.62, 0.08);
  // Front wheel arch cutout (centered at x = 0.98, y = 0.06)
  shape.absarc(0.98, 0.06, 0.36, Math.PI - 0.06, 0.06, true);
  // Front bumper chin & grille nose
  shape.lineTo(1.66, 0.09);
  shape.quadraticCurveTo(1.78, 0.14, 1.77, 0.32);
  shape.quadraticCurveTo(1.75, 0.49, 1.56, 0.54);
  // Hood line base (stays low under the hinged bonnet)
  shape.lineTo(0.62, 0.58);
  // Cabin cowl & raked windshield
  shape.quadraticCurveTo(0.54, 0.62, 0.44, 0.69);
  shape.lineTo(0.06, 1.07);
  // Smooth arched roof
  shape.quadraticCurveTo(-0.34, 1.15, -0.86, 1.08);
  // Sloping rear window & trunk lip
  shape.lineTo(-1.38, 0.66);
  shape.quadraticCurveTo(-1.62, 0.62, -1.72, 0.52);
  shape.quadraticCurveTo(-1.78, 0.32, -1.72, 0.08);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.38,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.055,
    bevelSegments: 8,
    curveSegments: 30,
  });
  geo.translate(0, 0, -0.69);
  geo.computeVertexNormals();
  return geo;
}

function buildWindowShape(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-1.14, 0.67);
  s.lineTo(-0.8, 1.0);
  s.quadraticCurveTo(-0.34, 1.07, 0.04, 1.0);
  s.lineTo(0.38, 0.68);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.56,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.02,
    bevelSegments: 4,
    curveSegments: 24,
  });
  geo.translate(0, 0, -0.78);
  geo.computeVertexNormals();
  return geo;
}

function buildScootyBodyGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  // Classic step-through curved scooty silhouette (front points +X)
  s.moveTo(-0.72, 0.18);
  s.quadraticCurveTo(-0.78, 0.48, -0.45, 0.56);
  s.lineTo(-0.08, 0.54);
  s.quadraticCurveTo(-0.02, 0.2, 0.14, 0.14);
  // Step-through floorboard
  s.lineTo(0.36, 0.14);
  // Swept front leg shield
  s.quadraticCurveTo(0.46, 0.4, 0.5, 0.72);
  s.lineTo(0.58, 0.71);
  s.quadraticCurveTo(0.64, 0.36, 0.48, 0.12);
  s.quadraticCurveTo(0.28, 0.05, 0.02, 0.06);
  s.quadraticCurveTo(-0.46, 0.06, -0.72, 0.18);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.03,
    bevelSegments: 6,
    curveSegments: 24,
  });
  geo.translate(0, 0, -0.17);
  geo.computeVertexNormals();
  return geo;
}

function AlloyWheel({
  position,
  radius = 0.31,
  width = 0.22,
  wheelRef,
  isScooter = false,
}: {
  position: [number, number, number];
  radius?: number;
  width?: number;
  wheelRef?: (el: THREE.Group | null) => void;
  isScooter?: boolean;
}) {
  const spokes = isScooter ? [0, 1, 2, 3, 4] : [0, 1, 2, 3, 4];
  const outerRim = radius * 0.68;
  return (
    <group position={position} ref={wheelRef}>
      {/* Rubber tire tread cylinder */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[radius, radius, width, 36]} />
        <meshStandardMaterial color="#17191d" roughness={0.86} metalness={0.05} />
      </mesh>
      {/* Rounded tire sidewalls */}
      <mesh position={[0, 0, width * 0.44]}>
        <torusGeometry args={[radius * 0.84, radius * 0.16, 12, 32]} />
        <meshStandardMaterial color="#1b1d22" roughness={0.82} metalness={0.06} />
      </mesh>
      <mesh position={[0, 0, -width * 0.44]}>
        <torusGeometry args={[radius * 0.84, radius * 0.16, 12, 32]} />
        <meshStandardMaterial color="#1b1d22" roughness={0.82} metalness={0.06} />
      </mesh>
      {/* Dark recessed wheel barrel */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[outerRim, outerRim, width + 0.008, 28]} />
        <meshStandardMaterial color="#252930" roughness={0.45} metalness={0.7} />
      </mesh>
      {/* Inner brake rotor disc */}
      {!isScooter && (
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, width * 0.25]}>
          <cylinderGeometry args={[outerRim * 0.72, outerRim * 0.72, 0.03, 24]} />
          <meshStandardMaterial color="#7b838e" roughness={0.32} metalness={0.92} />
        </mesh>
      )}
      {/* Brushed alloy rim outer ring */}
      <mesh position={[0, 0, width * 0.47]}>
        <torusGeometry args={[outerRim * 0.96, radius * 0.055, 10, 32]} />
        <meshStandardMaterial color="#c9d0da" roughness={0.2} metalness={0.95} />
      </mesh>
      {/* 5 sculpted metallic spokes */}
      {spokes.map((idx) => (
        <mesh
          key={idx}
          rotation={[0, 0, (idx * Math.PI * 2) / 5]}
          position={[0, 0, width * 0.46]}
        >
          <boxGeometry args={[radius * 0.095, outerRim * 1.88, 0.032]} />
          <meshStandardMaterial color="#d2d8e2" roughness={0.2} metalness={0.94} />
        </mesh>
      ))}
      {/* Center cap */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, width * 0.49]}>
        <cylinderGeometry args={[radius * 0.14, radius * 0.14, 0.03, 18]} />
        <meshStandardMaterial color="#22272f" roughness={0.3} metalness={0.8} />
      </mesh>
    </group>
  );
}

function HumanFigure({
  shirtColor,
  pantsColor,
  skinColor = '#c99372',
  hairColor = '#231c18',
  helmetColor,
  hasHelmet = false,
  hasVest = false,
  groupRef,
  rightArmRef,
  leftArmRef,
  phoneRef,
  wrenchRef,
  leftLegRef,
  rightLegRef,
}: {
  shirtColor: string;
  pantsColor: string;
  skinColor?: string;
  hairColor?: string;
  helmetColor?: string;
  hasHelmet?: boolean;
  hasVest?: boolean;
  groupRef: React.RefObject<THREE.Group>;
  rightArmRef?: React.RefObject<THREE.Group>;
  leftArmRef?: React.RefObject<THREE.Group>;
  phoneRef?: React.RefObject<THREE.Group>;
  wrenchRef?: React.RefObject<THREE.Group>;
  leftLegRef?: React.RefObject<THREE.Group>;
  rightLegRef?: React.RefObject<THREE.Group>;
}) {
  return (
    <group ref={groupRef}>
      {/* Legs with smooth capsules & rounded shoes */}
      <group position={[-0.09, 0.44, 0]} ref={leftLegRef}>
        <mesh position={[0, -0.2, 0]} castShadow>
          <capsuleGeometry args={[0.068, 0.28, 8, 14]} />
          <meshStandardMaterial color={pantsColor} roughness={0.82} />
        </mesh>
        <mesh position={[0, -0.39, 0.045]} castShadow>
          <capsuleGeometry args={[0.055, 0.08, 6, 12]} />
          <meshStandardMaterial color="#1a1c20" roughness={0.75} />
        </mesh>
      </group>
      <group position={[0.09, 0.44, 0]} ref={rightLegRef}>
        <mesh position={[0, -0.2, 0]} castShadow>
          <capsuleGeometry args={[0.068, 0.28, 8, 14]} />
          <meshStandardMaterial color={pantsColor} roughness={0.82} />
        </mesh>
        <mesh position={[0, -0.39, 0.045]} castShadow>
          <capsuleGeometry args={[0.055, 0.08, 6, 12]} />
          <meshStandardMaterial color="#1a1c20" roughness={0.75} />
        </mesh>
      </group>

      {/* Pelvis & sculpted torso jacket */}
      <mesh position={[0, 0.67, 0]} castShadow>
        <capsuleGeometry args={[0.16, 0.28, 10, 18]} />
        <meshStandardMaterial color={shirtColor} roughness={0.68} />
      </mesh>
      {hasVest && (
        <>
          <mesh position={[0, 0.66, 0]} castShadow>
            <cylinderGeometry args={[0.172, 0.166, 0.3, 20]} />
            <meshStandardMaterial color="#e09a2b" roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.62, 0]}>
            <cylinderGeometry args={[0.176, 0.175, 0.04, 20]} />
            <meshStandardMaterial color="#e6eaef" emissive="#d8e0e8" emissiveIntensity={0.2} roughness={0.3} metalness={0.35} />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <cylinderGeometry args={[0.176, 0.176, 0.035, 20]} />
            <meshStandardMaterial color="#e6eaef" emissive="#d8e0e8" emissiveIntensity={0.2} roughness={0.3} metalness={0.35} />
          </mesh>
        </>
      )}

      {/* Neck */}
      <mesh position={[0, 0.91, 0]}>
        <cylinderGeometry args={[0.058, 0.068, 0.08, 14]} />
        <meshStandardMaterial color={skinColor} roughness={0.7} />
      </mesh>

      {/* Head / hair / full-face helmet */}
      {hasHelmet ? (
        <group position={[0, 1.06, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.155, 24, 24]} />
            <meshPhysicalMaterial
              color={helmetColor ?? '#f2f4f7'}
              roughness={0.16}
              metalness={0.12}
              clearcoat={0.95}
              clearcoatRoughness={0.1}
            />
          </mesh>
          {/* Curved tinted visor */}
          <mesh position={[0, -0.01, 0.04]} rotation={[0, -Math.PI / 2, 0]}>
            <sphereGeometry args={[0.148, 20, 14, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.36, Math.PI * 0.28]} />
            <meshPhysicalMaterial color="#101a26" roughness={0.06} metalness={0.55} clearcoat={1} />
          </mesh>
        </group>
      ) : (
        <group position={[0, 1.05, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.135, 22, 22]} />
            <meshStandardMaterial color={skinColor} roughness={0.7} />
          </mesh>
          {/* Hair cap */}
          <mesh position={[0, 0.03, -0.018]}>
            <sphereGeometry args={[0.138, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial color={hairColor} roughness={0.85} />
          </mesh>
        </group>
      )}

      {/* Left arm */}
      <group position={[-0.21, 0.81, 0]} ref={leftArmRef}>
        <mesh position={[0, -0.15, 0]} castShadow>
          <capsuleGeometry args={[0.052, 0.24, 8, 14]} />
          <meshStandardMaterial color={shirtColor} roughness={0.68} />
        </mesh>
        <mesh position={[0, -0.31, 0]}>
          <sphereGeometry args={[0.048, 12, 12]} />
          <meshStandardMaterial color={skinColor} roughness={0.7} />
        </mesh>
      </group>

      {/* Right arm + smartphone or spanner wrench */}
      <group position={[0.21, 0.81, 0]} ref={rightArmRef}>
        <mesh position={[0, -0.15, 0]} castShadow>
          <capsuleGeometry args={[0.052, 0.24, 8, 14]} />
          <meshStandardMaterial color={shirtColor} roughness={0.68} />
        </mesh>
        <mesh position={[0, -0.31, 0]}>
          <sphereGeometry args={[0.048, 12, 12]} />
          <meshStandardMaterial color={skinColor} roughness={0.7} />
        </mesh>

        {phoneRef && (
          <group ref={phoneRef} position={[0, -0.34, 0.085]} rotation={[-0.25, 0, 0]}>
            <RoundedBox args={[0.088, 0.16, 0.016]} radius={0.008} smoothness={2}>
              <meshStandardMaterial color="#181c22" metalness={0.7} roughness={0.25} />
            </RoundedBox>
            <mesh position={[0, 0, 0.009]}>
              <planeGeometry args={[0.074, 0.14]} />
              <meshStandardMaterial color="#0f5570" emissive="#5cb8eb" emissiveIntensity={1.6} roughness={0.18} />
            </mesh>
            {/* Floating RoadRescue AI website request card */}
            <group position={[0.06, 0.34, 0.08]} rotation={[0.25, 0.15, 0]}>
              <RoundedBox args={[0.42, 0.28, 0.018]} radius={0.02} smoothness={3}>
                <meshStandardMaterial color="#0f172a" emissive="#1e293b" emissiveIntensity={0.6} roughness={0.25} />
              </RoundedBox>
              {/* Browser top bar */}
              <mesh position={[0, 0.1, 0.011]}>
                <planeGeometry args={[0.38, 0.042]} />
                <meshStandardMaterial color="#1e293b" emissive="#38bdf8" emissiveIntensity={0.35} />
              </mesh>
              {/* Website SOS / Request Help button */}
              <mesh position={[0, -0.02, 0.011]}>
                <planeGeometry args={[0.28, 0.075]} />
                <meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={1.5} />
              </mesh>
              {/* Status bar */}
              <mesh position={[0, -0.095, 0.011]}>
                <planeGeometry args={[0.32, 0.026]} />
                <meshStandardMaterial color="#10b981" emissive="#34d399" emissiveIntensity={1.2} />
              </mesh>
            </group>
          </group>
        )}

        {wrenchRef && (
          <group ref={wrenchRef} position={[0, -0.32, 0.1]} rotation={[0.6, 0, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.032, 0.3, 0.018]} />
              <meshStandardMaterial color="#d2d9e3" metalness={0.95} roughness={0.18} />
            </mesh>
            <mesh position={[0, 0.16, 0]}>
              <torusGeometry args={[0.048, 0.015, 10, 18, Math.PI * 1.45]} />
              <meshStandardMaterial color="#d2d9e3" metalness={0.95} roughness={0.18} />
            </mesh>
            <mesh position={[0, -0.16, 0]} rotation={[0, 0, Math.PI]}>
              <torusGeometry args={[0.038, 0.013, 10, 16, Math.PI * 1.4]} />
              <meshStandardMaterial color="#d2d9e3" metalness={0.95} roughness={0.18} />
            </mesh>
          </group>
        )}
      </group>
    </group>
  );
}

function FoliageTree({ position, scale = 1, leafColor }: { position: [number, number, number]; scale?: number; leafColor: string }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.65, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.17, 1.35, 12]} />
        <meshStandardMaterial color="#594333" roughness={0.92} />
      </mesh>
      <mesh position={[0, 1.65, 0]} castShadow>
        <icosahedronGeometry args={[0.78, 2]} />
        <meshStandardMaterial color={leafColor} roughness={0.88} />
      </mesh>
      <mesh position={[-0.44, 1.45, 0.2]} castShadow>
        <icosahedronGeometry args={[0.52, 2]} />
        <meshStandardMaterial color={leafColor} roughness={0.9} />
      </mesh>
      <mesh position={[0.42, 1.48, -0.16]} castShadow>
        <icosahedronGeometry args={[0.54, 2]} />
        <meshStandardMaterial color={leafColor} roughness={0.88} />
      </mesh>
      <mesh position={[0.05, 2.08, -0.05]} castShadow>
        <icosahedronGeometry args={[0.46, 2]} />
        <meshStandardMaterial color={leafColor} roughness={0.86} />
      </mesh>
    </group>
  );
}

function ResponsiveCamera() {
  const { camera, size } = useThree();
  useEffect(() => {
    const aspect = size.width / Math.max(size.height, 1);
    if (aspect < 0.8) {
      // Narrow portrait phone: pull back smoothly so car, owner & scooty all fit inside frame
      camera.position.set(0.3, 4.1, 13.8);
    } else if (aspect < 1.3) {
      camera.position.set(0.45, 3.2, 10.6);
    } else {
      camera.position.set(0.5, 2.75, 8.7);
    }
    camera.lookAt(0.25, 0.62, 0.2);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}

function RealisticRescueWorld({
  isDark,
  paused,
  loop,
  timeRef,
  onBeatChange,
  progressFillRef,
  onComplete,
}: {
  isDark: boolean;
  paused: boolean;
  loop: boolean;
  timeRef: React.MutableRefObject<number>;
  onBeatChange?: (beat: number) => void;
  progressFillRef?: React.RefObject<HTMLDivElement>;
  onComplete?: () => void;
}) {
  const carGroupRef = useRef<THREE.Group>(null);
  const hoodRef = useRef<THREE.Group>(null);
  const hazardMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const headlightMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const carWheelsRef = useRef<Array<THREE.Group | null>>([]);
  const scootyGroupRef = useRef<THREE.Group>(null);
  const scootyWheelsRef = useRef<Array<THREE.Group | null>>([]);
  const ownerGroupRef = useRef<THREE.Group>(null);
  const ownerRightArmRef = useRef<THREE.Group>(null);
  const ownerPhoneRef = useRef<THREE.Group>(null);
  const mechGroupRef = useRef<THREE.Group>(null);
  const mechRightArmRef = useRef<THREE.Group>(null);
  const mechLeftLegRef = useRef<THREE.Group>(null);
  const mechRightLegRef = useRef<THREE.Group>(null);
  const mechWrenchRef = useRef<THREE.Group>(null);
  const steamRefs = useRef<Array<THREE.Mesh | null>>([]);
  const sparkRefs = useRef<Array<THREE.Mesh | null>>([]);
  const signalRefs = useRef<Array<THREE.Mesh | null>>([]);
  const solvedRingRef = useRef<THREE.Mesh>(null);
  const roadStripRef = useRef<THREE.Group>(null);
  const sceneryStripRef = useRef<THREE.Group>(null);
  const finishedRef = useRef(false);
  const lastBeatRef = useRef(-1);

  const carBodyGeo = useMemo(() => buildCarBodyGeometry(), []);
  const windowGeo = useMemo(() => buildWindowShape(), []);
  const scootyGeo = useMemo(() => buildScootyBodyGeometry(), []);
  const asphaltTex = useMemo(() => makeAsphaltTextures(isDark), [isDark]);
  const grassTex = useMemo(() => makeGrassTexture(isDark), [isDark]);

  useEffect(() => {
    return () => {
      carBodyGeo.dispose();
      windowGeo.dispose();
      scootyGeo.dispose();
      asphaltTex.map.dispose();
      asphaltTex.bump.dispose();
      grassTex.dispose();
    };
  }, [carBodyGeo, windowGeo, scootyGeo, asphaltTex, grassTex]);

  const dashPositions = useMemo(() => {
    const arr: number[] = [];
    for (let x = -18; x <= 18; x += 2.6) arr.push(x);
    return arr;
  }, []);
  const guardrailPosts = useMemo(() => {
    const arr: number[] = [];
    for (let x = -18; x <= 18; x += 3.0) arr.push(x);
    return arr;
  }, []);
  const treePositions = useMemo(
    () => [
      { x: -12, s: 1.05 },
      { x: -7.5, s: 0.9 },
      { x: -3.2, s: 1.15 },
      { x: 1.4, s: 0.88 },
      { x: 5.5, s: 1.12 },
      { x: 10.2, s: 0.96 },
      { x: 14.5, s: 1.05 },
    ],
    [],
  );
  const lampPositions = useMemo(() => [-10.5, -2.5, 5.5, 13.5], []);
  const steamOffsets = useMemo(
    () => [
      { delay: 0.0, dx: -0.06, dz: 0.14 },
      { delay: 0.3, dx: 0.1, dz: -0.1 },
      { delay: 0.62, dx: 0.02, dz: 0.18 },
      { delay: 0.95, dx: -0.12, dz: -0.06 },
      { delay: 1.25, dx: 0.12, dz: 0.05 },
      { delay: 1.55, dx: 0.0, dz: 0.0 },
      { delay: 1.85, dx: -0.05, dz: 0.08 },
    ],
    [],
  );
  const sparkOffsets = useMemo(
    () => [
      { angle: 0.25, speed: 1.2 },
      { angle: 1.1, speed: 1.5 },
      { angle: 2.0, speed: 1.0 },
      { angle: 3.3, speed: 1.4 },
      { angle: 4.8, speed: 1.15 },
      { angle: 5.6, speed: 1.3 },
    ],
    [],
  );

  const palette = useMemo(
    () =>
      isDark
        ? {
            bg: '#161513',
            fog: '#161513',
            curb: '#47423a',
            dash: '#d4c3a3',
            carPaint: '#355068',
            scootyPaint: '#d99b38',
            accentRing: '#ebb24f',
            solvedRing: '#4aa87c',
            ownerShirt: '#4f85ba',
            treeLeaf: '#2d4736',
            hillColor: '#1f2321',
            steam: '#dcd6cd',
          }
        : {
            bg: '#d9e5f1',
            fog: '#d9e5f1',
            curb: '#cbd2da',
            dash: '#f4f6f9',
            carPaint: '#144d66',
            scootyPaint: '#0f5570',
            accentRing: '#0f5570',
            solvedRing: '#268c64',
            ownerShirt: '#1f5b99',
            treeLeaf: '#487354',
            hillColor: '#a8bdcb',
            steam: '#f6f8fa',
          },
    [isDark],
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!paused) {
      if (loop) {
        timeRef.current = (timeRef.current + dt) % TOTAL_DURATION;
      } else if (!finishedRef.current) {
        timeRef.current += dt;
        if (timeRef.current >= TOTAL_DURATION) {
          timeRef.current = TOTAL_DURATION;
          finishedRef.current = true;
          onComplete?.();
        }
      }
    }
    const t = timeRef.current;

    if (onBeatChange) {
      const idx = BEATS.findIndex((b) => t >= b.start && t < b.end);
      const activeBeat = idx === -1 ? BEATS.length - 1 : idx;
      if (activeBeat !== lastBeatRef.current) {
        lastBeatRef.current = activeBeat;
        onBeatChange(activeBeat);
      }
    }
    if (progressFillRef?.current) {
      progressFillRef.current.style.width = `${(t / TOTAL_DURATION) * 100}%`;
    }

    // 1. Road scroll speed
    let roadSpeed = 0;
    if (t < 2.1) {
      roadSpeed = 6.2;
    } else if (t < 3.1) {
      roadSpeed = 6.2 * (1 - smooth((t - 2.1) / 1.0));
    } else if (t >= 11.2) {
      roadSpeed = 7.4 * smooth((t - 11.2) / 1.2);
    }

    if (roadStripRef.current && roadSpeed > 0 && !paused) {
      roadStripRef.current.position.x -= roadSpeed * dt;
      if (roadStripRef.current.position.x < -2.6) roadStripRef.current.position.x += 2.6;
      asphaltTex.map.offset.x += roadSpeed * dt * 0.25;
      asphaltTex.bump.offset.x += roadSpeed * dt * 0.25;
    }
    if (sceneryStripRef.current && roadSpeed > 0 && !paused) {
      sceneryStripRef.current.position.x -= roadSpeed * 0.72 * dt;
      if (sceneryStripRef.current.position.x < -3.0) sceneryStripRef.current.position.x += 3.0;
    }

    // 2. Car position, sputter jolt & drive-off
    let carX = -0.9;
    let carPitch = 0;
    let carBounce = 0;
    if (t < 2.1) {
      carBounce = Math.sin(t * 15) * 0.008;
    } else if (t < 3.2) {
      const k = (t - 2.1) / 1.1;
      carPitch = Math.sin(k * Math.PI * 3.5) * 0.048 * (1 - k);
      carBounce = Math.sin(k * Math.PI * 5) * 0.025 * (1 - k);
    } else if (t >= 11.2) {
      const out = smooth((t - 11.2) / 1.5);
      carX = -0.9 + out * 11.5;
      carBounce = Math.sin(t * 16) * 0.01;
    }

    if (carGroupRef.current) {
      carGroupRef.current.position.set(carX, 0.25 + carBounce, 0.02);
      carGroupRef.current.rotation.z = carPitch;
    }
    const wRot = roadSpeed > 0.1 && !paused ? roadSpeed * dt * 1.65 : 0;
    carWheelsRef.current.forEach((w) => {
      if (w && wRot) w.rotation.z -= wRot;
    });

    // Hood lifts open smoothly on breakdown (3.2 -> 3.8), closes after fix (10.2 -> 10.75)
    let hoodOpen = 0;
    if (t >= 3.2 && t < 10.2) {
      hoodOpen = easeOut((t - 3.2) / 0.6);
    } else if (t >= 10.2 && t < 10.8) {
      hoodOpen = 1 - smooth((t - 10.2) / 0.6);
    }
    if (hoodRef.current) hoodRef.current.rotation.z = hoodOpen * 0.85;

    // Blinking hazard lights
    const hazardActive = t >= 2.6 && t < 10.4;
    const hazardOn = hazardActive && Math.floor(t * 3.8) % 2 === 0;
    hazardMatsRef.current.forEach((mat) => {
      if (mat) mat.emissiveIntensity = hazardOn ? 2.8 : 0.15;
    });
    if (headlightMatRef.current) {
      headlightMatRef.current.emissiveIntensity = t >= 10.8 ? 2.4 : hazardActive ? 0.55 : isDark ? 1.8 : 1.0;
    }

    // 3. Steam plumes
    const steamActive = t >= 2.8 && t < 9.9;
    steamRefs.current.forEach((mesh, i) => {
      if (!mesh) return;
      const off = steamOffsets[i]!;
      const local = ((t - 2.8) + off.delay) % 2.0;
      const life = local / 2.0;
      const fadeOut = t > 9.3 ? Math.max(0, 1 - (t - 9.3) / 0.6) : 1;
      if (!steamActive || life < 0) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      mesh.position.set(
        carX + 1.06 + off.dx + Math.sin(life * Math.PI * 2 + i) * 0.14,
        0.92 + life * 1.45,
        0.02 + off.dz,
      );
      mesh.scale.setScalar(0.2 + life * 0.58);
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.opacity = Math.sin(life * Math.PI) * 0.62 * fadeOut;
    });

    // 4. Car owner steps out, checks phone & sends RoadRescue signal, gets back in
    if (ownerGroupRef.current && ownerRightArmRef.current && ownerPhoneRef.current) {
      const vis = t >= 3.8 && t < 11.2;
      ownerGroupRef.current.visible = vis;
      if (vis) {
        const out = easeOut((t - 3.8) / 0.55);
        const back = t >= 10.65 ? smooth((t - 10.65) / 0.55) : 0;
        const oz = 0.72 + (out - back) * 0.68;
        ownerGroupRef.current.position.set(-0.62, 0, oz);
        ownerGroupRef.current.rotation.y = back > 0.15 ? Math.PI : 0.36;

        let armX = 0;
        let armZ = 0;
        if (t >= 4.25 && t < 7.1) {
          const raise = smooth((t - 4.25) / 0.4);
          const lower = t >= 6.6 ? smooth((t - 6.6) / 0.45) : 0;
          armX = -1.18 * (raise - lower);
          ownerPhoneRef.current.visible = true;
        } else if (t >= 10.2 && t < 10.75) {
          armX = -2.3;
          armZ = Math.sin(t * 14) * 0.3;
          ownerPhoneRef.current.visible = false;
        } else {
          ownerPhoneRef.current.visible = false;
        }
        ownerRightArmRef.current.rotation.set(armX, 0, armZ);
      }
    }

    // Dispatch signal pulses
    const sigActive = t >= 4.5 && t < 6.9;
    signalRefs.current.forEach((ring, i) => {
      if (!ring) return;
      if (!sigActive) {
        ring.visible = false;
        return;
      }
      ring.visible = true;
      const local = ((t - 4.5) + i * 0.42) % 1.25;
      const life = local / 1.25;
      ring.position.set(-0.46, 0.92, 1.44);
      ring.scale.setScalar(0.32 + life * 2.9);
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - life) * 0.78;
    });

    // 5. Scooty arrives smoothly from right and parks at x = 2.65
    let scootyX = 9.0;
    let scootySpeed = 0;
    if (t >= 6.2 && t < 8.15) {
      const k = easeOut((t - 6.2) / 1.95);
      scootyX = 8.8 - k * 6.15;
      scootySpeed = (1 - k) * 7.5;
    } else if (t >= 8.15) {
      scootyX = 2.65;
    }
    if (scootyGroupRef.current) {
      scootyGroupRef.current.visible = t >= 6.15;
      scootyGroupRef.current.position.set(scootyX, 0.22 + (scootySpeed > 0.2 ? Math.sin(t * 22) * 0.008 : 0), 0.74);
      scootyGroupRef.current.rotation.y = Math.PI;
    }
    scootyWheelsRef.current.forEach((w) => {
      if (w && scootySpeed > 0.1 && !paused) w.rotation.z -= scootySpeed * dt * 2.3;
    });

    // 6. Mechanic rides in, dismounts, walks up to hood, repairs with wrench, waves goodbye
    if (mechGroupRef.current && mechRightArmRef.current && mechLeftLegRef.current && mechRightLegRef.current) {
      mechGroupRef.current.visible = t >= 6.15;
      if (t >= 6.15 && t < 8.15) {
        mechGroupRef.current.position.set(scootyX + 0.14, 0.16, 0.74);
        mechGroupRef.current.rotation.set(0, -Math.PI / 2, 0);
        mechRightArmRef.current.rotation.set(-0.92, 0, 0);
        mechLeftLegRef.current.rotation.x = -0.82;
        mechRightLegRef.current.rotation.x = -0.82;
        if (mechWrenchRef.current) mechWrenchRef.current.visible = false;
      } else if (t >= 8.15 && t < 8.9) {
        const wk = smooth((t - 8.15) / 0.75);
        mechGroupRef.current.position.set(2.65 + (1.18 - 2.65) * wk, 0, 0.74 + (0.08 - 0.74) * wk);
        mechGroupRef.current.rotation.set(0, -Math.PI * 0.55, 0);
        mechRightArmRef.current.rotation.set(-0.35, 0, 0);
        const swing = Math.sin((t - 8.15) * 14) * 0.42;
        mechLeftLegRef.current.rotation.x = swing;
        mechRightLegRef.current.rotation.x = -swing;
        if (mechWrenchRef.current) mechWrenchRef.current.visible = true;
      } else if (t >= 8.9 && t < 10.3) {
        mechGroupRef.current.position.set(1.18, 0, 0.08);
        mechGroupRef.current.rotation.set(0, -Math.PI / 2, 0.16);
        mechLeftLegRef.current.rotation.x = 0;
        mechRightLegRef.current.rotation.x = 0;
        mechRightArmRef.current.rotation.set(-1.1 + Math.sin((t - 8.9) * 17) * 0.44, 0, 0);
        if (mechWrenchRef.current) mechWrenchRef.current.visible = true;
      } else if (t >= 10.3) {
        const bk = smooth((t - 10.3) / 0.6);
        mechGroupRef.current.position.set(1.18 + bk * 1.05, 0, 0.08 + bk * 0.92);
        mechGroupRef.current.rotation.set(0, bk * 0.85 - Math.PI / 2 + 0.9, 0);
        mechLeftLegRef.current.rotation.x = 0;
        mechRightLegRef.current.rotation.x = 0;
        mechRightArmRef.current.rotation.set(-2.35, 0, Math.sin(t * 13) * 0.3);
        if (mechWrenchRef.current) mechWrenchRef.current.visible = false;
      }
    }

    // Sparks during repair
    const spActive = t >= 9.05 && t < 10.05;
    sparkRefs.current.forEach((sp, i) => {
      if (!sp) return;
      if (!spActive) {
        sp.visible = false;
        return;
      }
      const off = sparkOffsets[i]!;
      const life = (((t - 9.05) * off.speed + i * 0.14) % 0.42) / 0.42;
      sp.visible = true;
      sp.position.set(
        0.58 + Math.cos(off.angle) * life * 0.3,
        0.9 + Math.sin(off.angle) * life * 0.28,
        0.04 + (i % 2 === 0 ? 0.2 : -0.15),
      );
      sp.scale.setScalar((1 - life) * 0.065 + 0.015);
    });

    // Solved green ring pulse
    if (solvedRingRef.current) {
      const sAct = t >= 10.3 && t < 11.65;
      solvedRingRef.current.visible = sAct;
      if (sAct) {
        const life = (t - 10.3) / 1.35;
        solvedRingRef.current.position.set(carX, 0.03, 0.02);
        solvedRingRef.current.scale.setScalar(1.35 + easeOut(life) * 2.6);
        const mat = solvedRingRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - life) * 0.82;
      }
    }
  });

  return (
    <>
      <color attach="background" args={[palette.bg]} />
      <fog attach="fog" args={[palette.fog, 14, 34]} />

      <ResponsiveCamera />

      {/* Studio softbox environment for glossy clearcoat paint, chrome rims & curved glass reflections */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={isDark ? 1.5 : 2.2}
          position={[0, 10, 2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[24, 12, 1]}
          color={isDark ? '#ffdfb0' : '#f8fbff'}
        />
        <Lightformer
          form="ring"
          intensity={isDark ? 1.1 : 1.4}
          position={[-8, 5, 8]}
          rotation={[0, 0.6, 0]}
          scale={8}
          color={isDark ? '#9ec2eb' : '#d5e6f7'}
        />
        <Lightformer
          form="rect"
          intensity={isDark ? 1.8 : 1.2}
          position={[10, 4, -6]}
          rotation={[0, -0.8, 0]}
          scale={[10, 4, 1]}
          color={isDark ? '#f5b856' : '#ffffff'}
        />
      </Environment>

      {/* Main lighting rig with crisp 2048x2048 shadows */}
      <ambientLight intensity={isDark ? 0.35 : 0.65} />
      <directionalLight
        position={[7, 11, 7]}
        intensity={isDark ? 1.55 : 2.25}
        color={isDark ? '#ffe1b5' : '#fffdf8'}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-7, 5, -5]} intensity={isDark ? 0.55 : 0.65} color={isDark ? '#7ba6d6' : '#cfe2f5'} />
      <hemisphereLight args={isDark ? ['#d9c7ab', '#181613', 0.45] : ['#f2f7fc', '#8ea38f', 0.6]} />

      {/* Soft distant hills horizon */}
      <group position={[0, -0.4, -12]}>
        {[-12, -2, 8, 16].map((hx, idx) => (
          <mesh key={hx} position={[hx, 0.5 + (idx % 2) * 0.6, idx % 2 === 0 ? -2 : 0]} scale={[1.6, 0.55, 0.7]}>
            <sphereGeometry args={[5.8, 28, 20]} />
            <meshStandardMaterial color={palette.hillColor} roughness={0.96} />
          </mesh>
        ))}
      </group>

      {/* Naturalistic grass shoulder */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} receiveShadow>
        <planeGeometry args={[60, 32]} />
        <meshStandardMaterial map={grassTex} roughness={0.96} />
      </mesh>

      {/* Textured tarmac road */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0.15]} receiveShadow>
        <planeGeometry args={[60, 4.4]} />
        <meshStandardMaterial map={asphaltTex.map} bumpMap={asphaltTex.bump} bumpScale={0.025} roughness={0.9} metalness={0.04} />
      </mesh>

      {/* Solid white highway shoulder edge lines */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, -1.86]}>
        <planeGeometry args={[60, 0.1]} />
        <meshBasicMaterial color={palette.dash} opacity={0.85} transparent />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 2.16]}>
        <planeGeometry args={[60, 0.1]} />
        <meshBasicMaterial color={palette.dash} opacity={0.85} transparent />
      </mesh>

      {/* Concrete curbs */}
      <mesh position={[0, 0.05, -2.14]} receiveShadow>
        <boxGeometry args={[60, 0.12, 0.24]} />
        <meshStandardMaterial color={palette.curb} roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.05, 2.44]} receiveShadow>
        <boxGeometry args={[60, 0.12, 0.24]} />
        <meshStandardMaterial color={palette.curb} roughness={0.88} />
      </mesh>

      {/* Galvanized highway W-beam guardrail */}
      <mesh position={[0, 0.56, -2.5]}>
        <boxGeometry args={[60, 0.18, 0.06]} />
        <meshStandardMaterial color={isDark ? '#6f6c66' : '#a9b3be'} metalness={0.78} roughness={0.34} />
      </mesh>

      {/* Scrolling road center dashes + guardrail posts */}
      <group ref={roadStripRef}>
        {dashPositions.map((x) => (
          <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.004, 0.15]}>
            <planeGeometry args={[1.18, 0.11]} />
            <meshBasicMaterial color={palette.dash} />
          </mesh>
        ))}
        {guardrailPosts.map((x) => (
          <mesh key={x} position={[x, 0.34, -2.55]}>
            <boxGeometry args={[0.08, 0.72, 0.08]} />
            <meshStandardMaterial color={isDark ? '#545049' : '#808b96'} metalness={0.68} roughness={0.42} />
          </mesh>
        ))}
      </group>

      {/* Scrolling multi-cluster organic trees & curved streetlamps */}
      <group ref={sceneryStripRef}>
        {treePositions.map((t) => (
          <FoliageTree key={t.x} position={[t.x, 0, -4.1]} scale={t.s} leafColor={palette.treeLeaf} />
        ))}
        {lampPositions.map((x) => (
          <group key={x} position={[x, 0, -2.62]}>
            <mesh position={[0, 1.95, 0]} castShadow>
              <cylinderGeometry args={[0.042, 0.068, 3.9, 14]} />
              <meshStandardMaterial color={isDark ? '#4a463f' : '#6c7785'} metalness={0.72} roughness={0.36} />
            </mesh>
            <mesh position={[0, 3.85, 0.42]} rotation={[Math.PI * 0.45, 0, 0]}>
              <cylinderGeometry args={[0.032, 0.038, 0.92, 12]} />
              <meshStandardMaterial color={isDark ? '#4a463f' : '#6c7785'} metalness={0.72} roughness={0.36} />
            </mesh>
            <RoundedBox args={[0.28, 0.08, 0.4]} radius={0.02} smoothness={2} position={[0, 3.82, 0.85]}>
              <meshStandardMaterial color={isDark ? '#3a3630' : '#58626e'} metalness={0.7} roughness={0.35} />
            </RoundedBox>
            <mesh position={[0, 3.77, 0.85]}>
              <boxGeometry args={[0.2, 0.02, 0.28]} />
              <meshStandardMaterial
                color="#fff3d1"
                emissive={isDark ? '#ebb24f' : '#fff8e3'}
                emissiveIntensity={isDark ? 2.8 : 0.35}
              />
            </mesh>
            {isDark && (
              <mesh position={[0, 1.9, 0.85]}>
                <coneGeometry args={[2.1, 3.8, 24, 1, true]} />
                <meshBasicMaterial color="#ebb24f" transparent opacity={0.06} depthWrite={false} side={THREE.DoubleSide} />
              </mesh>
            )}
          </group>
        ))}
      </group>

      {/* --- Sculpted Clearcoat Sedan --- */}
      <group ref={carGroupRef} position={[-0.9, 0.25, 0.02]}>
        {/* Main sculpted curved body shell */}
        <mesh geometry={carBodyGeo} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={palette.carPaint}
            metalness={0.62}
            roughness={0.22}
            clearcoat={1.0}
            clearcoatRoughness={0.08}
            envMapIntensity={1.35}
          />
        </mesh>

        {/* Recessed tinted greenhouse glass */}
        <mesh geometry={windowGeo}>
          <meshPhysicalMaterial
            color="#0e1a26"
            roughness={0.05}
            metalness={0.22}
            clearcoat={1.0}
            clearcoatRoughness={0.04}
            envMapIntensity={1.6}
          />
        </mesh>

        {/* Painted B-pillar & chrome window trim */}
        <mesh position={[-0.36, 0.84, 0.828]}>
          <boxGeometry args={[0.075, 0.36, 0.02]} />
          <meshStandardMaterial color="#181c22" roughness={0.3} metalness={0.4} />
        </mesh>
        <mesh position={[-0.36, 0.84, -0.828]}>
          <boxGeometry args={[0.075, 0.36, 0.02]} />
          <meshStandardMaterial color="#181c22" roughness={0.3} metalness={0.4} />
        </mesh>

        {/* Sculpted side wing mirrors */}
        {[0.88, -0.88].map((mz) => (
          <group key={mz} position={[0.36, 0.67, mz]}>
            <RoundedBox args={[0.16, 0.1, 0.15]} radius={0.035} smoothness={4} castShadow>
              <meshPhysicalMaterial color={palette.carPaint} metalness={0.62} roughness={0.22} clearcoat={1} />
            </RoundedBox>
          </group>
        ))}

        {/* Chrome door handles */}
        {[-0.08, -0.86].map((hx) => (
          <React.Fragment key={hx}>
            <RoundedBox args={[0.18, 0.032, 0.038]} radius={0.012} smoothness={2} position={[hx, 0.56, 0.82]}>
              <meshStandardMaterial color="#cfd5df" metalness={0.95} roughness={0.18} />
            </RoundedBox>
            <RoundedBox args={[0.18, 0.032, 0.038]} radius={0.012} smoothness={2} position={[hx, 0.56, -0.82]}>
              <meshStandardMaterial color="#cfd5df" metalness={0.95} roughness={0.18} />
            </RoundedBox>
          </React.Fragment>
        ))}

        {/* Detailed engine bay cavity visible when hood opens */}
        <mesh position={[1.08, 0.5, 0]}>
          <boxGeometry args={[0.88, 0.18, 1.1]} />
          <meshStandardMaterial color="#181b20" roughness={0.88} />
        </mesh>
        <RoundedBox args={[0.42, 0.12, 0.56]} radius={0.03} smoothness={2} position={[1.04, 0.58, 0]}>
          <meshStandardMaterial color="#58616e" metalness={0.78} roughness={0.32} />
        </RoundedBox>
        <mesh position={[1.28, 0.58, 0.34]}>
          <boxGeometry args={[0.18, 0.11, 0.2]} />
          <meshStandardMaterial color="#232830" roughness={0.6} />
        </mesh>
        <mesh position={[1.28, 0.64, 0.38]}>
          <boxGeometry args={[0.04, 0.025, 0.04]} />
          <meshStandardMaterial color="#c43f3b" roughness={0.4} />
        </mesh>
        <mesh position={[0.92, 0.59, -0.34]}>
          <cylinderGeometry args={[0.06, 0.06, 0.09, 14]} />
          <meshStandardMaterial color="#d8e3ed" roughness={0.35} transparent opacity={0.85} />
        </mesh>

        {/* Sculpted hinged front hood */}
        <group position={[0.56, 0.59, 0]} ref={hoodRef}>
          <RoundedBox args={[1.06, 0.055, 1.32]} radius={0.025} smoothness={4} position={[0.52, 0.01, 0]} rotation={[0, 0, -0.05]} castShadow>
            <meshPhysicalMaterial
              color={palette.carPaint}
              metalness={0.62}
              roughness={0.22}
              clearcoat={1.0}
              clearcoatRoughness={0.08}
            />
          </RoundedBox>
        </group>

        {/* Front grille, LED headlights & license plate */}
        <RoundedBox args={[0.06, 0.16, 0.8]} radius={0.02} smoothness={2} position={[1.81, 0.28, 0]}>
          <meshStandardMaterial color="#14171c" roughness={0.5} metalness={0.55} />
        </RoundedBox>
        <mesh position={[1.845, 0.28, 0]}>
          <boxGeometry args={[0.012, 0.075, 0.34]} />
          <meshStandardMaterial color="#f2f4f7" roughness={0.4} />
        </mesh>
        <RoundedBox args={[0.07, 0.088, 0.34]} radius={0.02} smoothness={2} position={[1.77, 0.43, 0.49]}>
          <meshStandardMaterial ref={headlightMatRef} color="#fff9e6" emissive="#ffe29c" emissiveIntensity={1.4} />
        </RoundedBox>
        <RoundedBox args={[0.07, 0.088, 0.34]} radius={0.02} smoothness={2} position={[1.77, 0.43, -0.49]}>
          <meshStandardMaterial color="#fff9e6" emissive="#ffe29c" emissiveIntensity={isDark ? 1.8 : 1.0} />
        </RoundedBox>

        {/* Rear taillights & license plate */}
        <RoundedBox args={[0.06, 0.092, 0.38]} radius={0.02} smoothness={2} position={[-1.79, 0.42, 0.46]}>
          <meshStandardMaterial color="#c43f3b" emissive="#b32e2d" emissiveIntensity={1.25} />
        </RoundedBox>
        <RoundedBox args={[0.06, 0.092, 0.38]} radius={0.02} smoothness={2} position={[-1.79, 0.42, -0.46]}>
          <meshStandardMaterial color="#c43f3b" emissive="#b32e2d" emissiveIntensity={1.25} />
        </RoundedBox>
        <mesh position={[-1.825, 0.26, 0]}>
          <boxGeometry args={[0.012, 0.08, 0.36]} />
          <meshStandardMaterial color="#f2f4f7" roughness={0.4} />
        </mesh>

        {/* Blinking hazard turn indicators */}
        {[
          [1.77, 0.35, 0.63],
          [1.77, 0.35, -0.63],
          [-1.79, 0.36, 0.63],
          [-1.79, 0.36, -0.63],
        ].map((pos, idx) => (
          <mesh key={idx} position={pos as [number, number, number]}>
            <sphereGeometry args={[0.052, 14, 14]} />
            <meshStandardMaterial
              ref={(el) => {
                if (el) hazardMatsRef.current[idx] = el;
              }}
              color="#f5a524"
              emissive="#f5a524"
              emissiveIntensity={0.15}
            />
          </mesh>
        ))}

        {/* Multi-part 5-spoke alloy wheels */}
        <AlloyWheel position={[-1.04, 0.06, 0.72]} wheelRef={(el) => { carWheelsRef.current[0] = el; }} />
        <AlloyWheel position={[-1.04, 0.06, -0.72]} wheelRef={(el) => { carWheelsRef.current[1] = el; }} />
        <AlloyWheel position={[0.98, 0.06, 0.72]} wheelRef={(el) => { carWheelsRef.current[2] = el; }} />
        <AlloyWheel position={[0.98, 0.06, -0.72]} wheelRef={(el) => { carWheelsRef.current[3] = el; }} />
      </group>

      {/* Soft curling engine steam */}
      {steamOffsets.map((_, i) => (
        <mesh
          key={i}
          visible={false}
          ref={(el) => {
            steamRefs.current[i] = el;
          }}
        >
          <sphereGeometry args={[0.36, 18, 18]} />
          <meshStandardMaterial color={palette.steam} transparent opacity={0.55} roughness={1} depthWrite={false} />
        </mesh>
      ))}

      {/* Car owner calling for help */}
      <HumanFigure
        shirtColor={palette.ownerShirt}
        pantsColor="#252e3a"
        groupRef={ownerGroupRef}
        rightArmRef={ownerRightArmRef}
        phoneRef={ownerPhoneRef}
      />

      {/* RoadRescue AI dispatch signal waves */}
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          visible={false}
          rotation={[-Math.PI / 2, 0, 0]}
          ref={(el) => {
            signalRefs.current[i] = el;
          }}
        >
          <ringGeometry args={[0.26, 0.31, 48]} />
          <meshBasicMaterial color={palette.accentRing} transparent opacity={0.65} side={THREE.DoubleSide} />
        </mesh>
      ))}

      {/* --- Sculpted Curved Scooty --- */}
      <group ref={scootyGroupRef} visible={false} position={[8.8, 0.22, 0.74]} rotation={[0, Math.PI, 0]}>
        <mesh geometry={scootyGeo} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={palette.scootyPaint}
            metalness={0.48}
            roughness={0.22}
            clearcoat={0.95}
            clearcoatRoughness={0.1}
            envMapIntensity={1.25}
          />
        </mesh>
        {/* Curved front mudguard fender */}
        <mesh position={[0.48, 0.14, 0]} rotation={[0, 0, -0.35]}>
          <torusGeometry args={[0.21, 0.048, 10, 20, Math.PI * 0.9]} />
          <meshPhysicalMaterial color={palette.scootyPaint} roughness={0.24} clearcoat={0.9} />
        </mesh>
        {/* Contoured dual seat */}
        <RoundedBox args={[0.64, 0.12, 0.3]} radius={0.055} smoothness={4} position={[-0.32, 0.59, 0]} castShadow>
          <meshStandardMaterial color="#1d2026" roughness={0.84} />
        </RoundedBox>
        {/* Tapered handlebar cowl, grips, chrome mirrors & round headlamp */}
        <RoundedBox args={[0.16, 0.14, 0.28]} radius={0.05} smoothness={3} position={[0.47, 0.8, 0]}>
          <meshPhysicalMaterial color={palette.scootyPaint} roughness={0.22} clearcoat={0.95} />
        </RoundedBox>
        <mesh position={[0.46, 0.8, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.64, 12]} />
          <meshStandardMaterial color="#23272e" roughness={0.5} metalness={0.5} />
        </mesh>
        <mesh position={[0.56, 0.79, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.068, 0.015, 10, 20]} />
          <meshStandardMaterial color="#cfd5df" metalness={0.95} roughness={0.18} />
        </mesh>
        <mesh position={[0.555, 0.79, 0]}>
          <sphereGeometry args={[0.062, 16, 16]} />
          <meshStandardMaterial color="#fff9e6" emissive="#ffe29c" emissiveIntensity={1.6} />
        </mesh>
        {/* Chrome mirrors */}
        {[0.24, -0.24].map((mz) => (
          <group key={mz} position={[0.44, 0.94, mz]}>
            <mesh position={[0, -0.07, 0]}>
              <cylinderGeometry args={[0.008, 0.008, 0.14, 8]} />
              <meshStandardMaterial color="#c8cfd9" metalness={0.95} roughness={0.18} />
            </mesh>
            <mesh rotation={[0, Math.PI / 2, 0]}>
              <cylinderGeometry args={[0.045, 0.045, 0.016, 16]} />
              <meshStandardMaterial color="#d2d8e2" metalness={0.95} roughness={0.16} />
            </mesh>
          </group>
        ))}
        {/* Side exhaust muffler */}
        <mesh position={[-0.48, 0.04, 0.2]} rotation={[0, 0, Math.PI / 2 - 0.12]}>
          <cylinderGeometry args={[0.045, 0.055, 0.5, 14]} />
          <meshStandardMaterial color="#7d8692" metalness={0.9} roughness={0.28} />
        </mesh>
        {/* Detailed rear mechanic repair toolbox with silver clasps & top handle */}
        <group position={[-0.84, 0.62, 0]}>
          <RoundedBox args={[0.38, 0.26, 0.36]} radius={0.03} smoothness={3} castShadow>
            <meshStandardMaterial color="#a8242c" roughness={0.34} metalness={0.32} />
          </RoundedBox>
          <mesh position={[0, 0.06, 0.185]}>
            <boxGeometry args={[0.32, 0.025, 0.015]} />
            <meshStandardMaterial color="#cfd5df" metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.155, 0]}>
            <boxGeometry args={[0.14, 0.035, 0.04]} />
            <meshStandardMaterial color="#23272e" roughness={0.6} />
          </mesh>
        </group>

        <AlloyWheel position={[-0.48, 0.0, 0]} radius={0.22} width={0.14} wheelRef={(el) => { scootyWheelsRef.current[0] = el; }} isScooter />
        <AlloyWheel position={[0.48, 0.0, 0]} radius={0.22} width={0.14} wheelRef={(el) => { scootyWheelsRef.current[1] = el; }} isScooter />
      </group>

      {/* Repair Technician */}
      <HumanFigure
        shirtColor="#d98b26"
        pantsColor="#232830"
        helmetColor="#f2f4f7"
        hasHelmet
        hasVest
        groupRef={mechGroupRef}
        rightArmRef={mechRightArmRef}
        leftLegRef={mechLeftLegRef}
        rightLegRef={mechRightLegRef}
        wrenchRef={mechWrenchRef}
      />

      {/* Repair sparks */}
      {sparkOffsets.map((_, i) => (
        <mesh
          key={i}
          visible={false}
          ref={(el) => {
            sparkRefs.current[i] = el;
          }}
        >
          <sphereGeometry args={[1, 10, 10]} />
          <meshBasicMaterial color="#ffd978" />
        </mesh>
      ))}

      {/* Solved emerald pulse */}
      <mesh ref={solvedRingRef} visible={false} rotation={[-Math.PI / 2, 0, 0]} position={[-0.9, 0.03, 0.02]}>
        <ringGeometry args={[0.92, 1.0, 64]} />
        <meshBasicMaterial color={palette.solvedRing} transparent opacity={0.8} />
      </mesh>

      <ContactShadows
        position={[0, 0.01, 0.15]}
        opacity={isDark ? 0.48 : 0.3}
        scale={18}
        blur={2.4}
        far={3.5}
        color={isDark ? '#000000' : '#253140'}
      />
      {loop && (
        <OrbitControls
          enablePan={false}
          enableZoom={false}
          minPolarAngle={Math.PI / 5}
          maxPolarAngle={Math.PI / 2.2}
          enableDamping
          dampingFactor={0.08}
          target={[0.25, 0.55, 0.2]}
        />
      )}
    </>
  );
}

export function RescueStoryScene3D({
  mode = 'embedded',
  height = 460,
  onComplete,
}: {
  mode?: 'intro' | 'embedded';
  height?: number;
  onComplete?: () => void;
}) {
  const { theme, motionPaused, setMotionPaused } = useAppStore();
  const isDark = theme === 'dark';
  const [prefersReduced, setPrefersReduced] = useState(false);
  const [activeBeat, setActiveBeat] = useState(0);
  const timeRef = useRef(0);
  const progressFillRef = useRef<HTMLDivElement>(null);
  const completedOnceRef = useRef(false);

  useEffect(() => {
    const q = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReduced(q.matches);
    if (q.matches && mode === 'embedded') {
      timeRef.current = 9.3;
      setActiveBeat(4);
    }
    const onChange = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
    q.addEventListener('change', onChange);
    return () => q.removeEventListener('change', onChange);
  }, [mode]);

  const handleComplete = () => {
    if (completedOnceRef.current) return;
    completedOnceRef.current = true;
    onComplete?.();
  };

  const jumpToBeat = (idx: number) => {
    const beat = BEATS[idx];
    if (!beat) return;
    timeRef.current = beat.start + (idx === 4 ? 0.35 : 0.15);
    setActiveBeat(idx);
    if (progressFillRef.current) {
      progressFillRef.current.style.width = `${(timeRef.current / TOTAL_DURATION) * 100}%`;
    }
  };

  const replay = () => {
    timeRef.current = 0;
    setActiveBeat(0);
    setMotionPaused(false);
  };

  const paused = motionPaused || prefersReduced;

  const fallback = (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-[14px] bg-[var(--bg-card)] p-6 text-center text-sm text-[var(--ink-secondary)]">
      <div className="font-display text-xl text-[var(--ink-primary)]">3D Preview Unavailable</div>
      <p className="max-w-xs text-xs text-[var(--ink-muted)]">
        WebGL is unavailable on this device. All RoadRescue AI diagnosis, dispatch, and SOS tools remain active.
      </p>
      {onComplete && (
        <button
          type="button"
          onClick={handleComplete}
          className="mt-2 rounded-[9px] bg-[var(--accent)] px-5 py-2 text-[13px] font-medium text-[var(--ink-on-accent)]"
        >
          Continue
        </button>
      )}
    </div>
  );

  if (mode === 'intro') {
    return (
      <div className="fixed inset-0 z-50 h-[100dvh] w-screen overflow-hidden bg-[var(--scene-bg)]">
        <CanvasErrorBoundary fallback={fallback}>
          <Canvas
            shadows="percentage"
            dpr={[1, 2]}
            gl={{
              antialias: true,
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: isDark ? 1.05 : 1.02,
            }}
            camera={{ position: [0.5, 2.75, 8.7], fov: 34, near: 0.1, far: 80 }}
            aria-label="Opening 3D animation showing a car breaking down, calling RoadRescue AI, and a mechanic arriving on a scooty to repair it"
          >
            <RealisticRescueWorld
              isDark={isDark}
              paused={paused}
              loop={false}
              timeRef={timeRef}
              onComplete={handleComplete}
            />
          </Canvas>
        </CanvasErrorBoundary>

        <div className="absolute bottom-5 right-5 z-10 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMotionPaused(!motionPaused)}
            aria-label={paused ? 'Play opening animation' : 'Pause opening animation'}
            className="glass-depth inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--ink-primary)] opacity-55 transition-opacity hover:opacity-100"
          >
            {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
          </button>
          {onComplete && (
            <button
              type="button"
              onClick={handleComplete}
              aria-label="Skip opening animation"
              className="glass-depth inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--ink-primary)] opacity-55 transition-opacity hover:opacity-100"
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div
        className="relative overflow-hidden rounded-[14px] border border-[var(--border-subtle)] bg-[var(--scene-bg)]"
        style={{ height, minHeight: 320 }}
      >
        <CanvasErrorBoundary fallback={fallback}>
          <Canvas
            shadows="percentage"
            dpr={[1, 2]}
            gl={{
              antialias: true,
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: isDark ? 1.05 : 1.02,
            }}
            camera={{ position: [0.5, 2.75, 8.7], fov: 34, near: 0.1, far: 80 }}
            aria-label="Interactive 3D story: a car breaks down on the road, owner calls RoadRescue AI, mechanic arrives on a scooty and completes the repair"
          >
            <RealisticRescueWorld
              isDark={isDark}
              paused={paused}
              loop
              timeRef={timeRef}
              onBeatChange={setActiveBeat}
              progressFillRef={progressFillRef}
            />
          </Canvas>
        </CanvasErrorBoundary>

        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <div className="glass-depth rounded-[8px] px-3 py-1.5 text-[12px] font-medium text-[var(--ink-primary)]">
            {BEATS[activeBeat]?.label}
          </div>
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={replay}
              aria-label="Replay 3D story"
              title="Replay"
              className="glass-depth inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-[var(--ink-primary)] transition-colors hover:border-[var(--accent)]"
            >
              <RotateCcw size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setMotionPaused(!motionPaused)}
              className="glass-depth inline-flex min-h-[36px] items-center gap-1.5 rounded-[8px] px-2.5 text-[12px] font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent)]"
            >
              {paused ? <Play size={13} aria-hidden="true" /> : <Pause size={13} aria-hidden="true" />}
              <span>{paused ? 'Play' : 'Pause'}</span>
            </button>
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-[var(--border-subtle)]">
          <div
            ref={progressFillRef}
            className="h-full bg-[var(--accent)]"
            style={{ width: '0%' }}
          />
        </div>
      </div>

      <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Story steps">
        {['Drive', 'Break down', 'Request help', 'Technician arrives', 'Solved'].map((short, idx) => {
          const active = idx === activeBeat;
          return (
            <button
              key={short}
              type="button"
              aria-pressed={active}
              onClick={() => jumpToBeat(idx)}
              className={`min-h-[34px] rounded-[7px] border px-1.5 text-[12px] font-medium transition-colors ${
                active
                  ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {short}
            </button>
          );
        })}
      </div>
    </div>
  );
}
