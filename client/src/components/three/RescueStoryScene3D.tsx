import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, OrbitControls, RoundedBox } from '@react-three/drei';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type * as THREE from 'three';
import { useAppStore } from '../../store/useAppStore';

const TOTAL_DURATION = 14.5;

const BEATS = [
  { id: 0, start: 0.0, end: 2.8, label: 'Driving on highway' },
  { id: 1, start: 2.8, end: 5.0, label: 'Car breaks down' },
  { id: 2, start: 5.0, end: 7.4, label: 'Requesting help on RoadRescue AI' },
  { id: 3, start: 7.4, end: 10.2, label: 'Mechanic arriving on scooty' },
  { id: 4, start: 10.2, end: 14.5, label: 'Repaired and back on the road' },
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

function WheelMesh({
  position,
  radius = 0.29,
  width = 0.2,
  rimColor,
  hubColor,
  wheelRef,
}: {
  position: [number, number, number];
  radius?: number;
  width?: number;
  rimColor: string;
  hubColor: string;
  wheelRef?: (el: THREE.Group | null) => void;
}) {
  return (
    <group position={position} ref={wheelRef}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[radius, radius, width, 20]} />
        <meshStandardMaterial color="#181b1f" roughness={0.88} metalness={0.1} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[radius * 0.6, radius * 0.6, width + 0.015, 14]} />
        <meshStandardMaterial color={rimColor} roughness={0.32} metalness={0.78} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[radius * 0.22, radius * 0.22, width + 0.025, 10]} />
        <meshStandardMaterial color={hubColor} roughness={0.38} metalness={0.65} />
      </mesh>
    </group>
  );
}

function RoadPerson({
  bodyColor,
  pantsColor,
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
  bodyColor: string;
  pantsColor: string;
  helmetColor?: string;
  hasHelmet?: boolean;
  hasVest?: boolean;
  groupRef: React.RefObject<THREE.Group>;
  rightArmRef?: React.RefObject<THREE.Group>;
  leftArmRef?: React.RefObject<THREE.Group>;
  phoneRef?: React.RefObject<THREE.Mesh>;
  wrenchRef?: React.RefObject<THREE.Group>;
  leftLegRef?: React.RefObject<THREE.Group>;
  rightLegRef?: React.RefObject<THREE.Group>;
}) {
  return (
    <group ref={groupRef}>
      {/* Legs */}
      <group position={[-0.08, 0.36, 0]} ref={leftLegRef}>
        <RoundedBox args={[0.12, 0.38, 0.13]} radius={0.04} smoothness={2} position={[0, -0.17, 0]} castShadow>
          <meshStandardMaterial color={pantsColor} roughness={0.85} />
        </RoundedBox>
      </group>
      <group position={[0.08, 0.36, 0]} ref={rightLegRef}>
        <RoundedBox args={[0.12, 0.38, 0.13]} radius={0.04} smoothness={2} position={[0, -0.17, 0]} castShadow>
          <meshStandardMaterial color={pantsColor} roughness={0.85} />
        </RoundedBox>
      </group>

      {/* Torso */}
      <RoundedBox args={[0.3, 0.44, 0.18]} radius={0.06} smoothness={3} position={[0, 0.58, 0]} castShadow>
        <meshStandardMaterial color={bodyColor} roughness={0.65} />
      </RoundedBox>
      {hasVest && (
        <mesh position={[0, 0.56, 0]}>
          <boxGeometry args={[0.315, 0.08, 0.195]} />
          <meshStandardMaterial color="#f5e6a8" emissive="#e5c85c" emissiveIntensity={0.28} roughness={0.5} />
        </mesh>
      )}

      {/* Head / Helmet */}
      <mesh position={[0, 0.96, 0]} castShadow>
        <sphereGeometry args={[0.135, 18, 18]} />
        <meshStandardMaterial color={hasHelmet && helmetColor ? helmetColor : '#c99776'} roughness={hasHelmet ? 0.25 : 0.72} metalness={hasHelmet ? 0.25 : 0} />
      </mesh>
      {hasHelmet && (
        <mesh position={[0, 0.95, 0.1]}>
          <boxGeometry args={[0.19, 0.09, 0.08]} />
          <meshStandardMaterial color="#182230" roughness={0.12} metalness={0.55} />
        </mesh>
      )}

      {/* Left arm */}
      <group position={[-0.2, 0.74, 0]} ref={leftArmRef}>
        <RoundedBox args={[0.1, 0.34, 0.1]} radius={0.04} smoothness={2} position={[0, -0.14, 0]} castShadow>
          <meshStandardMaterial color={bodyColor} roughness={0.65} />
        </RoundedBox>
      </group>

      {/* Right arm + optional phone or wrench */}
      <group position={[0.2, 0.74, 0]} ref={rightArmRef}>
        <RoundedBox args={[0.1, 0.34, 0.1]} radius={0.04} smoothness={2} position={[0, -0.14, 0]} castShadow>
          <meshStandardMaterial color={bodyColor} roughness={0.65} />
        </RoundedBox>
        {phoneRef && (
          <mesh ref={phoneRef} position={[0, -0.32, 0.08]}>
            <boxGeometry args={[0.08, 0.14, 0.02]} />
            <meshStandardMaterial color="#0f5570" emissive="#56b4e8" emissiveIntensity={1.6} roughness={0.2} />
          </mesh>
        )}
        {wrenchRef && (
          <group ref={wrenchRef} position={[0, -0.3, 0.09]} rotation={[0.5, 0, 0]}>
            <mesh>
              <boxGeometry args={[0.035, 0.28, 0.025]} />
              <meshStandardMaterial color="#c9d1dc" metalness={0.85} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0.14, 0]}>
              <torusGeometry args={[0.045, 0.016, 8, 12, Math.PI * 1.4]} />
              <meshStandardMaterial color="#c9d1dc" metalness={0.85} roughness={0.22} />
            </mesh>
          </group>
        )}
      </group>
    </group>
  );
}

function RescueStoryWorld({
  isDark,
  paused,
  timeRef,
  onBeatChange,
  progressFillRef,
}: {
  isDark: boolean;
  paused: boolean;
  timeRef: React.MutableRefObject<number>;
  onBeatChange: (beat: number) => void;
  progressFillRef: React.RefObject<HTMLDivElement>;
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
  const ownerPhoneRef = useRef<THREE.Mesh>(null);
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
  const lastBeatRef = useRef(-1);

  const dashPositions = useMemo(() => {
    const arr: number[] = [];
    for (let x = -14; x <= 14; x += 2.2) arr.push(x);
    return arr;
  }, []);

  const treePositions = useMemo(() => [-11, -7.2, -3.5, 0.8, 4.4, 8.2, 12], []);
  const lampPositions = useMemo(() => [-9.5, -2.5, 4.5, 11.5], []);
  const steamOffsets = useMemo(
    () => [
      { delay: 0.0, dx: -0.08, dz: 0.14 },
      { delay: 0.35, dx: 0.1, dz: -0.1 },
      { delay: 0.7, dx: 0.02, dz: 0.2 },
      { delay: 1.05, dx: -0.12, dz: -0.08 },
      { delay: 1.4, dx: 0.12, dz: 0.06 },
      { delay: 1.75, dx: 0.0, dz: 0.0 },
    ],
    [],
  );
  const sparkOffsets = useMemo(
    () => [
      { angle: 0.3, speed: 1.1 },
      { angle: 1.2, speed: 1.4 },
      { angle: 2.1, speed: 0.9 },
      { angle: 3.6, speed: 1.3 },
      { angle: 5.0, speed: 1.0 },
    ],
    [],
  );

  // Palette colors tuned cleanly to Daylight Highway Atlas (light) vs Warm Asphalt (dark)
  const palette = useMemo(
    () =>
      isDark
        ? {
            bg: '#141311',
            road: '#23211d',
            verge: '#21241f',
            curb: '#3b3730',
            dash: '#c8b99d',
            carBody: '#4d5c70',
            carStripe: '#ebb24f',
            scootyBody: '#d99b38',
            accentRing: '#ebb24f',
            solvedRing: '#4aa87c',
            ownerShirt: '#68a4df',
            mechVest: '#ebb24f',
            treeLeaf: '#2f4538',
            steam: '#dcd7cf',
          }
        : {
            bg: '#dfe7f0',
            road: '#343c46',
            verge: '#8ea692',
            curb: '#c7cfd8',
            dash: '#eff3f7',
            carBody: '#1e5b75',
            carStripe: '#0f5570',
            scootyBody: '#0f5570',
            accentRing: '#0f5570',
            solvedRing: '#268c64',
            ownerShirt: '#1f5b99',
            mechVest: '#c97e12',
            treeLeaf: '#4c7557',
            steam: '#f2f4f7',
          },
    [isDark],
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!paused) {
      timeRef.current = (timeRef.current + dt) % TOTAL_DURATION;
    }
    const t = timeRef.current;

    // Update discrete UI beat label only when crossing a boundary
    const beatIdx = BEATS.findIndex((b) => t >= b.start && t < b.end);
    const activeBeat = beatIdx === -1 ? BEATS.length - 1 : beatIdx;
    if (activeBeat !== lastBeatRef.current) {
      lastBeatRef.current = activeBeat;
      onBeatChange(activeBeat);
    }

    if (progressFillRef.current) {
      progressFillRef.current.style.width = `${(t / TOTAL_DURATION) * 100}%`;
    }

    // --- 1. Highway scroll speed ---
    let roadSpeed = 0;
    if (t < 2.4) {
      roadSpeed = 5.4;
    } else if (t < 3.5) {
      roadSpeed = 5.4 * (1 - smooth((t - 2.4) / 1.1));
    } else if (t >= 12.6) {
      roadSpeed = 6.2 * smooth((t - 12.6) / 1.2);
    }

    if (roadStripRef.current && roadSpeed > 0) {
      roadStripRef.current.position.x -= roadSpeed * (paused ? 0 : dt);
      if (roadStripRef.current.position.x < -2.2) roadStripRef.current.position.x += 2.2;
    }
    if (sceneryStripRef.current && roadSpeed > 0) {
      sceneryStripRef.current.position.x -= roadSpeed * 0.72 * (paused ? 0 : dt);
      if (sceneryStripRef.current.position.x < -3.8) sceneryStripRef.current.position.x += 3.8;
    }

    // --- 2. Car motion, breakdown jolt & drive-off ---
    let carX = -0.85;
    let carPitch = 0;
    let carBounce = 0;
    if (t < 2.4) {
      carX = -0.85;
      carBounce = Math.sin(t * 14) * 0.012;
    } else if (t < 3.6) {
      const k = (t - 2.4) / 1.2;
      carPitch = Math.sin(k * Math.PI * 3.5) * 0.055 * (1 - k);
      carBounce = Math.sin(k * Math.PI * 5) * 0.03 * (1 - k);
    } else if (t >= 12.6) {
      const driveOut = smooth((t - 12.6) / 1.7);
      carX = -0.85 + driveOut * 10.5;
      carBounce = Math.sin(t * 16) * 0.015;
    }

    if (carGroupRef.current) {
      carGroupRef.current.position.set(carX, 0.34 + carBounce, 0.05);
      carGroupRef.current.rotation.z = carPitch;
    }

    // Car wheels spin while moving
    const wheelDelta = roadSpeed > 0.1 ? roadSpeed * (paused ? 0 : dt) * 1.45 : 0;
    carWheelsRef.current.forEach((w) => {
      if (w && wheelDelta) w.rotation.z -= wheelDelta;
    });

    // Hood opens smoothly on breakdown (3.6 -> 4.3), closes after repair (11.5 -> 12.1)
    let hoodOpen = 0;
    if (t >= 3.6 && t < 11.5) {
      hoodOpen = easeOut((t - 3.6) / 0.65);
    } else if (t >= 11.5 && t < 12.1) {
      hoodOpen = 1 - smooth((t - 11.5) / 0.6);
    }
    if (hoodRef.current) {
      hoodRef.current.rotation.z = hoodOpen * 0.88;
    }

    // Blinking amber hazards between breakdown and repair completion
    const hazardActive = t >= 3.0 && t < 11.7;
    const hazardOn = hazardActive && Math.floor(t * 3.6) % 2 === 0;
    hazardMatsRef.current.forEach((mat) => {
      if (mat) {
        mat.emissiveIntensity = hazardOn ? 2.4 : 0.2;
      }
    });
    if (headlightMatRef.current) {
      headlightMatRef.current.emissiveIntensity = t >= 12.0 ? 2.2 : hazardActive ? 0.6 : isDark ? 1.5 : 0.9;
    }

    // --- 3. Steam puffs from engine bay (3.2 -> 10.9) ---
    const steamActive = t >= 3.1 && t < 11.1;
    steamRefs.current.forEach((mesh, i) => {
      if (!mesh) return;
      const off = steamOffsets[i]!;
      const local = ((t - 3.1) + off.delay) % 2.1;
      const life = local / 2.1;
      const fadeOut = t > 10.4 ? Math.max(0, 1 - (t - 10.4) / 0.7) : 1;
      if (!steamActive || life < 0) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      mesh.position.set(
        carX + 0.98 + off.dx + Math.sin(life * Math.PI * 2 + i) * 0.14,
        0.74 + life * 1.35,
        0.05 + off.dz,
      );
      const scale = 0.22 + life * 0.55;
      mesh.scale.setScalar(scale);
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.opacity = Math.sin(life * Math.PI) * 0.72 * fadeOut;
    });

    // --- 4. Car owner exits car, uses phone, sends RoadRescue signal, gets back in ---
    if (ownerGroupRef.current && ownerRightArmRef.current && ownerPhoneRef.current) {
      const visible = t >= 4.4 && t < 12.6;
      ownerGroupRef.current.visible = visible;
      if (visible) {
        const stepOut = easeOut((t - 4.4) / 0.65);
        const stepBack = t >= 12.0 ? smooth((t - 12.0) / 0.6) : 0;
        const oz = 0.65 + (stepOut - stepBack) * 0.7;
        const ox = -0.68 + (t >= 11.6 && t < 12.0 ? Math.sin(t * 9) * 0.03 : 0);
        ownerGroupRef.current.position.set(ox, 0, oz);
        ownerGroupRef.current.rotation.y = stepBack > 0.1 ? Math.PI : 0.4;

        // Raise right arm holding phone between 5.0 and 8.0; wave happy at 11.6..12.2
        let armRotX = 0;
        let armRotZ = 0;
        if (t >= 5.0 && t < 8.4) {
          const raise = smooth((t - 5.0) / 0.45);
          const lower = t >= 7.8 ? smooth((t - 7.8) / 0.5) : 0;
          armRotX = -1.15 * (raise - lower);
          ownerPhoneRef.current.visible = true;
        } else if (t >= 11.5 && t < 12.2) {
          armRotX = -2.4;
          armRotZ = Math.sin((t - 11.5) * 14) * 0.35;
          ownerPhoneRef.current.visible = false;
        } else {
          ownerPhoneRef.current.visible = false;
        }
        ownerRightArmRef.current.rotation.set(armRotX, 0, armRotZ);
      }
    }

    // Pulsing RoadRescue AI dispatch rings radiating from phone (5.2 -> 7.6)
    const signalActive = t >= 5.2 && t < 7.8;
    signalRefs.current.forEach((ring, i) => {
      if (!ring) return;
      if (!signalActive) {
        ring.visible = false;
        return;
      }
      ring.visible = true;
      const local = ((t - 5.2) + i * 0.45) % 1.35;
      const life = local / 1.35;
      ring.position.set(-0.55, 0.92, 1.36);
      ring.scale.setScalar(0.35 + life * 2.8);
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - life) * 0.78;
    });

    // --- 5. Repair person arrives on a scooty (7.2 -> 9.4) ---
    let scootyX = 9.0;
    let scootySpeed = 0;
    if (t >= 7.2 && t < 9.35) {
      const k = easeOut((t - 7.2) / 2.15);
      scootyX = 8.4 - k * 5.65; // parks cleanly at x = 2.75
      scootySpeed = (1 - k) * 7;
    } else if (t >= 9.35) {
      scootyX = 2.75;
    }

    if (scootyGroupRef.current) {
      scootyGroupRef.current.visible = t >= 7.1;
      scootyGroupRef.current.position.set(scootyX, 0.25 + (scootySpeed > 0.2 ? Math.sin(t * 22) * 0.01 : 0), 0.72);
      scootyGroupRef.current.rotation.y = Math.PI; // facing left (-X) toward the broken car
    }
    scootyWheelsRef.current.forEach((w) => {
      if (w && scootySpeed > 0.1) w.rotation.z -= scootySpeed * (paused ? 0 : dt) * 2.1;
    });

    // --- 6. Mechanic rides scooty, dismounts, walks to engine bay, repairs with wrench ---
    if (mechGroupRef.current && mechRightArmRef.current && mechLeftLegRef.current && mechRightLegRef.current) {
      mechGroupRef.current.visible = t >= 7.1;
      if (t >= 7.1 && t < 9.35) {
        // Seated on scooty
        mechGroupRef.current.position.set(scootyX + 0.15, 0.22, 0.72);
        mechGroupRef.current.rotation.set(0, -Math.PI / 2, 0);
        mechRightArmRef.current.rotation.set(-0.9, 0, 0);
        mechLeftLegRef.current.rotation.x = -0.8;
        mechRightLegRef.current.rotation.x = -0.8;
        if (mechWrenchRef.current) mechWrenchRef.current.visible = false;
      } else if (t >= 9.35 && t < 10.2) {
        // Walk from parked scooty (2.75, 0.72) up to car nose/hood (1.12, 0.12)
        const wk = smooth((t - 9.35) / 0.85);
        mechGroupRef.current.position.set(2.75 + (1.12 - 2.75) * wk, 0, 0.72 + (0.12 - 0.72) * wk);
        mechGroupRef.current.rotation.set(0, -Math.PI * 0.55, 0);
        mechRightArmRef.current.rotation.set(-0.4, 0, 0);
        const walkSwing = Math.sin((t - 9.35) * 14) * 0.45;
        mechLeftLegRef.current.rotation.x = walkSwing;
        mechRightLegRef.current.rotation.x = -walkSwing;
        if (mechWrenchRef.current) mechWrenchRef.current.visible = true;
      } else if (t >= 10.2 && t < 11.7) {
        // Actively tightening & fixing engine under open hood
        mechGroupRef.current.position.set(1.12, 0, 0.12);
        mechGroupRef.current.rotation.set(0, -Math.PI / 2, 0.18);
        mechLeftLegRef.current.rotation.x = 0;
        mechRightLegRef.current.rotation.x = 0;
        mechRightArmRef.current.rotation.set(-1.05 + Math.sin((t - 10.2) * 16) * 0.45, 0, 0);
        if (mechWrenchRef.current) mechWrenchRef.current.visible = true;
      } else if (t >= 11.7) {
        // Step slightly back beside scooty and wave goodbye as car drives off!
        const bk = smooth((t - 11.7) / 0.65);
        mechGroupRef.current.position.set(1.12 + bk * 1.1, 0, 0.12 + bk * 0.9);
        mechGroupRef.current.rotation.set(0, bk * 0.9 - Math.PI / 2 + 1.0, 0);
        mechLeftLegRef.current.rotation.x = 0;
        mechRightLegRef.current.rotation.x = 0;
        mechRightArmRef.current.rotation.set(-2.35, 0, Math.sin(t * 12) * 0.32);
        if (mechWrenchRef.current) mechWrenchRef.current.visible = false;
      }
    }

    // Repair spark dots twinkling near engine (10.35 -> 11.35)
    const sparkActive = t >= 10.3 && t < 11.35;
    sparkRefs.current.forEach((sp, i) => {
      if (!sp) return;
      if (!sparkActive) {
        sp.visible = false;
        return;
      }
      const off = sparkOffsets[i]!;
      const local = ((t - 10.3) * off.speed + i * 0.15) % 0.45;
      const life = local / 0.45;
      sp.visible = true;
      sp.position.set(
        0.55 + Math.cos(off.angle) * life * 0.32,
        0.72 + Math.sin(off.angle) * life * 0.28,
        0.06 + (i % 2 === 0 ? 0.18 : -0.14),
      );
      sp.scale.setScalar((1 - life) * 0.08 + 0.02);
    });

    // Solved green ring pulse (11.6 -> 12.9)
    if (solvedRingRef.current) {
      const sActive = t >= 11.6 && t < 12.95;
      solvedRingRef.current.visible = sActive;
      if (sActive) {
        const life = (t - 11.6) / 1.35;
        solvedRingRef.current.position.set(carX, 0.04, 0.05);
        solvedRingRef.current.scale.setScalar(1.3 + easeOut(life) * 2.5);
        const mat = solvedRingRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - life) * 0.85;
      }
    }
  });

  return (
    <>
      <color attach="background" args={[palette.bg]} />
      <fog attach="fog" args={[palette.bg, 11, 24]} />

      {/* Theme-aware studio + highway lighting */}
      <ambientLight intensity={isDark ? 0.65 : 1.05} />
      <directionalLight
        position={[6, 9, 6]}
        intensity={isDark ? 1.4 : 2.0}
        color={isDark ? '#ffe4bd' : '#fffdf8'}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-6, 5, -4]} intensity={isDark ? 0.7 : 0.8} color={isDark ? '#7aa8dc' : '#d2e4f5'} />
      <hemisphereLight args={isDark ? ['#d9c7ab', '#181613', 0.55] : ['#f4f8fc', '#9bb09d', 0.75]} />

      {/* Ground verge */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} receiveShadow>
        <planeGeometry args={[40, 22]} />
        <meshStandardMaterial color={palette.verge} roughness={0.95} />
      </mesh>

      {/* Asphalt road deck */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0.15]} receiveShadow>
        <planeGeometry args={[40, 4.2]} />
        <meshStandardMaterial color={palette.road} roughness={0.9} metalness={0.05} />
      </mesh>

      {/* Curbs */}
      <mesh position={[0, 0.04, -1.98]} receiveShadow>
        <boxGeometry args={[40, 0.1, 0.22]} />
        <meshStandardMaterial color={palette.curb} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.04, 2.28]} receiveShadow>
        <boxGeometry args={[40, 0.1, 0.22]} />
        <meshStandardMaterial color={palette.curb} roughness={0.85} />
      </mesh>

      {/* Scrolling center dashed markings */}
      <group ref={roadStripRef}>
        {dashPositions.map((x) => (
          <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.005, 0.15]}>
            <planeGeometry args={[1.05, 0.12]} />
            <meshBasicMaterial color={palette.dash} />
          </mesh>
        ))}
      </group>

      {/* Scrolling roadside trees & sodium streetlamps */}
      <group ref={sceneryStripRef}>
        {treePositions.map((x) => (
          <group key={x} position={[x, 0, -3.2]}>
            <mesh position={[0, 0.48, 0]} castShadow>
              <cylinderGeometry args={[0.1, 0.14, 0.96, 8]} />
              <meshStandardMaterial color="#5c4738" roughness={0.92} />
            </mesh>
            <mesh position={[0, 1.38, 0]} castShadow>
              <coneGeometry args={[0.72, 1.55, 8]} />
              <meshStandardMaterial color={palette.treeLeaf} roughness={0.88} />
            </mesh>
          </group>
        ))}
        {lampPositions.map((x) => (
          <group key={x} position={[x, 0, -2.28]}>
            <mesh position={[0, 1.65, 0]}>
              <cylinderGeometry args={[0.045, 0.06, 3.3, 8]} />
              <meshStandardMaterial color={isDark ? '#4a463f' : '#6c7785'} metalness={0.6} roughness={0.4} />
            </mesh>
            <mesh position={[0, 3.25, 0.35]}>
              <boxGeometry args={[0.12, 0.08, 0.78]} />
              <meshStandardMaterial color={isDark ? '#4a463f' : '#6c7785'} metalness={0.6} roughness={0.4} />
            </mesh>
            <mesh position={[0, 3.19, 0.68]}>
              <boxGeometry args={[0.2, 0.04, 0.24]} />
              <meshStandardMaterial
                color="#fff3d1"
                emissive={isDark ? '#ebb24f' : '#fff8e3'}
                emissiveIntensity={isDark ? 2.2 : 0.4}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* --- Hero Car --- */}
      <group ref={carGroupRef} position={[-0.85, 0.34, 0.05]}>
        {/* Lower chassis body */}
        <RoundedBox args={[3.05, 0.46, 1.4]} radius={0.11} smoothness={4} position={[-0.1, 0.14, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial color={palette.carBody} metalness={0.55} roughness={0.24} clearcoat={0.9} clearcoatRoughness={0.15} />
        </RoundedBox>
        {/* Engine bay cavity visible when hood opens */}
        <mesh position={[0.92, 0.35, 0]}>
          <boxGeometry args={[0.82, 0.16, 1.05]} />
          <meshStandardMaterial color="#1f242b" roughness={0.85} />
        </mesh>
        <mesh position={[0.92, 0.41, 0]}>
          <boxGeometry args={[0.45, 0.12, 0.56]} />
          <meshStandardMaterial color="#5c6673" metalness={0.7} roughness={0.38} />
        </mesh>

        {/* Hinged front hood */}
        <group position={[0.42, 0.39, 0]} ref={hoodRef}>
          <RoundedBox args={[1.0, 0.07, 1.28]} radius={0.03} smoothness={2} position={[0.5, 0.02, 0]} castShadow>
            <meshPhysicalMaterial color={palette.carBody} metalness={0.55} roughness={0.24} clearcoat={0.9} />
          </RoundedBox>
        </group>

        {/* Cabin & roof */}
        <RoundedBox args={[1.55, 0.44, 1.22]} radius={0.12} smoothness={4} position={[-0.36, 0.56, 0]} castShadow>
          <meshPhysicalMaterial color="#152230" roughness={0.12} metalness={0.42} clearcoat={1} />
        </RoundedBox>
        <RoundedBox args={[1.18, 0.08, 1.12]} radius={0.03} smoothness={2} position={[-0.36, 0.78, 0]}>
          <meshPhysicalMaterial color={palette.carBody} metalness={0.55} roughness={0.24} clearcoat={0.9} />
        </RoundedBox>

        {/* Headlights */}
        <mesh position={[1.43, 0.18, -0.45]}>
          <boxGeometry args={[0.05, 0.11, 0.28]} />
          <meshStandardMaterial ref={headlightMatRef} color="#fff7db" emissive="#ffd98a" emissiveIntensity={1.2} />
        </mesh>
        <mesh position={[1.43, 0.18, 0.45]}>
          <boxGeometry args={[0.05, 0.11, 0.28]} />
          <meshStandardMaterial color="#fff7db" emissive="#ffd98a" emissiveIntensity={isDark ? 1.5 : 0.9} />
        </mesh>

        {/* Rear taillights */}
        <mesh position={[-1.63, 0.2, -0.44]}>
          <boxGeometry args={[0.05, 0.1, 0.28]} />
          <meshStandardMaterial color="#c43f3b" emissive="#b32e2d" emissiveIntensity={1.2} />
        </mesh>
        <mesh position={[-1.63, 0.2, 0.44]}>
          <boxGeometry args={[0.05, 0.1, 0.28]} />
          <meshStandardMaterial color="#c43f3b" emissive="#b32e2d" emissiveIntensity={1.2} />
        </mesh>

        {/* Blinking hazard turn indicators */}
        {[
          [1.43, 0.1, 0.58],
          [1.43, 0.1, -0.58],
          [-1.63, 0.12, 0.58],
          [-1.63, 0.12, -0.58],
        ].map((pos, idx) => (
          <mesh key={idx} position={pos as [number, number, number]}>
            <sphereGeometry args={[0.06, 10, 10]} />
            <meshStandardMaterial
              ref={(el) => {
                if (el) hazardMatsRef.current[idx] = el;
              }}
              color="#f5a524"
              emissive="#f5a524"
              emissiveIntensity={0.2}
            />
          </mesh>
        ))}

        {/* Wheels */}
        <WheelMesh position={[-1.02, -0.05, 0.72]} rimColor="#96a0ad" hubColor={palette.carStripe} wheelRef={(el) => { carWheelsRef.current[0] = el; }} />
        <WheelMesh position={[-1.02, -0.05, -0.72]} rimColor="#96a0ad" hubColor={palette.carStripe} wheelRef={(el) => { carWheelsRef.current[1] = el; }} />
        <WheelMesh position={[0.92, -0.05, 0.72]} rimColor="#96a0ad" hubColor={palette.carStripe} wheelRef={(el) => { carWheelsRef.current[2] = el; }} />
        <WheelMesh position={[0.92, -0.05, -0.72]} rimColor="#96a0ad" hubColor={palette.carStripe} wheelRef={(el) => { carWheelsRef.current[3] = el; }} />
      </group>

      {/* --- Steam puffs rising from hood --- */}
      {steamOffsets.map((_, i) => (
        <mesh
          key={i}
          visible={false}
          ref={(el) => {
            steamRefs.current[i] = el;
          }}
        >
          <sphereGeometry args={[0.38, 12, 12]} />
          <meshStandardMaterial color={palette.steam} transparent opacity={0.65} roughness={1} depthWrite={false} />
        </mesh>
      ))}

      {/* --- Car owner with smartphone --- */}
      <RoadPerson
        bodyColor={palette.ownerShirt}
        pantsColor="#26303d"
        groupRef={ownerGroupRef}
        rightArmRef={ownerRightArmRef}
        phoneRef={ownerPhoneRef}
      />

      {/* --- Pulsing RoadRescue AI dispatch signal rings --- */}
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          visible={false}
          rotation={[-Math.PI / 2, 0, 0]}
          ref={(el) => {
            signalRefs.current[i] = el;
          }}
        >
          <ringGeometry args={[0.28, 0.34, 40]} />
          <meshBasicMaterial color={palette.accentRing} transparent opacity={0.6} side={2} />
        </mesh>
      ))}

      {/* --- Repair Person's Scooty --- */}
      <group ref={scootyGroupRef} visible={false} position={[8.4, 0.25, 0.72]} rotation={[0, Math.PI, 0]}>
        {/* Floorboard & lower deck */}
        <RoundedBox args={[0.88, 0.14, 0.42]} radius={0.05} smoothness={2} position={[0, 0.06, 0]} castShadow>
          <meshStandardMaterial color={palette.scootyBody} roughness={0.35} metalness={0.35} />
        </RoundedBox>
        {/* Rear body shell */}
        <RoundedBox args={[0.56, 0.34, 0.44]} radius={0.1} smoothness={3} position={[-0.36, 0.28, 0]} castShadow>
          <meshPhysicalMaterial color={palette.scootyBody} roughness={0.28} metalness={0.42} clearcoat={0.85} />
        </RoundedBox>
        {/* Seat */}
        <RoundedBox args={[0.58, 0.11, 0.32]} radius={0.05} smoothness={2} position={[-0.26, 0.48, 0]}>
          <meshStandardMaterial color="#1f2329" roughness={0.88} />
        </RoundedBox>
        {/* Front apron / leg shield */}
        <RoundedBox args={[0.22, 0.56, 0.42]} radius={0.06} smoothness={3} position={[0.42, 0.34, 0]} rotation={[0, 0, 0.18]} castShadow>
          <meshPhysicalMaterial color={palette.scootyBody} roughness={0.28} metalness={0.42} clearcoat={0.85} />
        </RoundedBox>
        {/* Handlebar & headlight */}
        <mesh position={[0.38, 0.72, 0]}>
          <boxGeometry args={[0.08, 0.08, 0.62]} />
          <meshStandardMaterial color="#8d96a3" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[0.48, 0.68, 0]}>
          <sphereGeometry args={[0.085, 12, 12]} />
          <meshStandardMaterial color="#fff7db" emissive="#ffd98a" emissiveIntensity={1.6} />
        </mesh>
        {/* Rear mechanic toolkit box */}
        <RoundedBox args={[0.34, 0.24, 0.34]} radius={0.04} smoothness={2} position={[-0.72, 0.52, 0]} castShadow>
          <meshStandardMaterial color="#b32e2d" roughness={0.4} metalness={0.3} />
        </RoundedBox>
        <mesh position={[-0.72, 0.52, 0.175]}>
          <boxGeometry args={[0.26, 0.04, 0.02]} />
          <meshStandardMaterial color="#f1ede6" roughness={0.5} />
        </mesh>

        {/* Scooty wheels */}
        <WheelMesh position={[-0.46, -0.04, 0]} radius={0.21} width={0.14} rimColor="#96a0ad" hubColor={palette.carStripe} wheelRef={(el) => { scootyWheelsRef.current[0] = el; }} />
        <WheelMesh position={[0.48, -0.04, 0]} radius={0.21} width={0.14} rimColor="#96a0ad" hubColor={palette.carStripe} wheelRef={(el) => { scootyWheelsRef.current[1] = el; }} />
      </group>

      {/* --- Repair Technician --- */}
      <RoadPerson
        bodyColor={palette.mechVest}
        pantsColor="#232830"
        helmetColor="#f1ede6"
        hasHelmet
        hasVest
        groupRef={mechGroupRef}
        rightArmRef={mechRightArmRef}
        leftLegRef={mechLeftLegRef}
        rightLegRef={mechRightLegRef}
        wrenchRef={mechWrenchRef}
      />

      {/* --- Repair sparks --- */}
      {sparkOffsets.map((_, i) => (
        <mesh
          key={i}
          visible={false}
          ref={(el) => {
            sparkRefs.current[i] = el;
          }}
        >
          <sphereGeometry args={[1, 8, 8]} />
          <meshBasicMaterial color="#ffd26a" />
        </mesh>
      ))}

      {/* --- Solved green confirmation ring --- */}
      <mesh ref={solvedRingRef} visible={false} rotation={[-Math.PI / 2, 0, 0]} position={[-0.85, 0.04, 0.05]}>
        <ringGeometry args={[0.92, 1.0, 64]} />
        <meshBasicMaterial color={palette.solvedRing} transparent opacity={0.85} />
      </mesh>

      <ContactShadows
        position={[0, 0.01, 0.15]}
        opacity={isDark ? 0.45 : 0.28}
        scale={16}
        blur={2.2}
        far={3}
        color={isDark ? '#000000' : '#253140'}
      />
      <OrbitControls
        enablePan={false}
        enableZoom={false}
        minPolarAngle={Math.PI / 5}
        maxPolarAngle={Math.PI / 2.2}
        enableDamping
        dampingFactor={0.08}
        target={[0.2, 0.35, 0.15]}
      />
    </>
  );
}

export function RescueStoryScene3D({ height = 460 }: { height?: number }) {
  const { theme, motionPaused, setMotionPaused } = useAppStore();
  const isDark = theme === 'dark';
  const [prefersReduced, setPrefersReduced] = useState(false);
  const [activeBeat, setActiveBeat] = useState(0);
  const timeRef = useRef(0);
  const progressFillRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReduced(q.matches);
    if (q.matches) {
      // Rest on the unmistakable repair-in-progress hero composition for reduced-motion users
      timeRef.current = 10.6;
      setActiveBeat(4);
    }
    const onChange = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
    q.addEventListener('change', onChange);
    return () => q.removeEventListener('change', onChange);
  }, []);

  const paused = motionPaused || prefersReduced;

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

  const fallback = (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-[14px] bg-[var(--bg-card)] p-6 text-center text-sm text-[var(--ink-secondary)]">
      <div className="font-display text-xl text-[var(--ink-primary)]">3D Story Preview Unavailable</div>
      <p className="max-w-xs text-xs text-[var(--ink-muted)]">
        WebGL is unavailable on this device. All RoadRescue AI diagnosis, dispatch, and SOS tools remain active.
      </p>
    </div>
  );

  return (
    <div className="flex flex-col gap-2.5">
      <div
        className="relative overflow-hidden rounded-[14px] border border-[var(--border-subtle)]"
        style={{ height, minHeight: 320, backgroundColor: 'var(--scene-bg)' }}
      >
        <CanvasErrorBoundary fallback={fallback}>
          <Canvas
            shadows
            dpr={[1, 2]}
            camera={{ position: [0.55, 3.25, 8.2], fov: 36 }}
            aria-label="3D animation: car breaks down on the road, owner calls RoadRescue AI, mechanic arrives on a scooty and completes the repair"
          >
            <RescueStoryWorld
              isDark={isDark}
              paused={paused}
              timeRef={timeRef}
              onBeatChange={setActiveBeat}
              progressFillRef={progressFillRef}
            />
          </Canvas>
        </CanvasErrorBoundary>

        {/* Quiet top overlay: active story beat + accessible Pause/Replay controls */}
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

        {/* Continuous bottom story progress line */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-[var(--border-subtle)]">
          <div
            ref={progressFillRef}
            className="h-full bg-[var(--accent)]"
            style={{ width: '0%' }}
          />
        </div>
      </div>

      {/* Interactive clickable story chapters — quiet hairline controls, zero badge clutter */}
      <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Story steps">
        {['Drive', 'Break down', 'Call help', 'Scooty', 'Solved'].map((short, idx) => {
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
