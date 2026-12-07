import { useMemo } from 'react';
import * as THREE from 'three';

export type MetalFinish = 'Yellow Gold' | 'Rose Gold' | 'White Gold' | 'Platinum';
export type JewelleryPresetType =
  | 'solitaire-ring'
  | 'pendant'
  | 'bangle'
  | 'necklace'
  | 'earring'
  | 'chain'
  | 'bracelet';

const METAL_SWATCH: Record<MetalFinish, { color: string; roughness: number }> = {
  'Yellow Gold': { color: '#D8B15B', roughness: 0.14 },
  'Rose Gold': { color: '#DCA193', roughness: 0.15 },
  'White Gold': { color: '#E9ECEF', roughness: 0.12 },
  Platinum: { color: '#DDE2E7', roughness: 0.11 },
};

function DiamondStone({
  position = [0, 0, 0] as [number, number, number],
  scale = 1,
}: {
  position?: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position} scale={scale}>
      {/* Crown */}
      <mesh position={[0, 0.12, 0]} castShadow>
        <cylinderGeometry args={[0.26, 0.42, 0.18, 12]} />
        <meshPhysicalMaterial
          color="#FFFFFF"
          transmission={0.92}
          opacity={1}
          transparent
          roughness={0.02}
          ior={2.417}
          thickness={0.75}
          reflectivity={1}
          clearcoat={1}
          envMapIntensity={2.8}
        />
      </mesh>
      {/* Pavilion */}
      <mesh position={[0, -0.14, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.42, 0.34, 12]} />
        <meshPhysicalMaterial
          color="#F6FAFF"
          transmission={0.94}
          opacity={1}
          transparent
          roughness={0.02}
          ior={2.417}
          thickness={0.9}
          reflectivity={1}
          clearcoat={1}
          envMapIntensity={3.0}
        />
      </mesh>
    </group>
  );
}

export function JewellerySculpture({
  preset = 'solitaire-ring',
  metalFinish = 'Yellow Gold',
}: {
  preset?: JewelleryPresetType;
  metalFinish?: MetalFinish;
}) {
  const swatch = METAL_SWATCH[metalFinish] || METAL_SWATCH['Yellow Gold'];

  const metalMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: swatch.color,
        metalness: 1,
        roughness: swatch.roughness,
        envMapIntensity: 2.1,
      }),
    [swatch.color, swatch.roughness]
  );

  if (preset === 'bangle') {
    return (
      <group rotation={[0.45, 0.2, 0.1]}>
        <mesh material={metalMaterial}>
          <torusGeometry args={[1.15, 0.14, 32, 96]} />
        </mesh>
        <mesh material={metalMaterial} rotation={[0, 0, Math.PI / 12]} position={[0, 0, 0.08]}>
          <torusGeometry args={[1.15, 0.045, 16, 96]} />
        </mesh>
        {Array.from({ length: 12 }).map((_, i) => {
          const angle = (i / 12) * Math.PI * 2;
          return (
            <DiamondStone
              key={i}
              position={[Math.cos(angle) * 1.29, Math.sin(angle) * 1.29, 0]}
              scale={0.16}
            />
          );
        })}
      </group>
    );
  }

  if (preset === 'pendant') {
    return (
      <group>
        {/* Bail */}
        <mesh material={metalMaterial} position={[0, 0.95, 0]}>
          <torusGeometry args={[0.16, 0.04, 16, 48]} />
        </mesh>
        {/* Outer teardrop halo */}
        <mesh material={metalMaterial} position={[0, 0.15, 0]} scale={[0.85, 1.15, 1]}>
          <torusGeometry args={[0.72, 0.06, 24, 72]} />
        </mesh>
        <DiamondStone position={[0, 0.12, 0]} scale={1.15} />
      </group>
    );
  }

  if (preset === 'necklace') {
    return (
      <group rotation={[0.35, 0, 0]}>
        <mesh material={metalMaterial} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.25, 0.08, 24, 96, Math.PI * 1.45]} />
        </mesh>
        {[-0.85, -0.45, 0, 0.45, 0.85].map((x, idx) => {
          const y = -Math.sqrt(Math.max(0.1, 1.5 - x * x)) + 0.1;
          return (
            <group key={idx} position={[x, y * 0.6 - 0.55, 0.85 - Math.abs(x) * 0.45]}>
              <DiamondStone scale={idx === 2 ? 0.62 : 0.4} />
            </group>
          );
        })}
      </group>
    );
  }

  if (preset === 'earring') {
    return (
      <group>
        {[-0.75, 0.75].map((offset, idx) => (
          <group key={idx} position={[offset, 0, 0]}>
            <DiamondStone position={[0, 0.75, 0]} scale={0.45} />
            <mesh material={metalMaterial} position={[0, 0.25, 0]}>
              <torusGeometry args={[0.38, 0.04, 16, 64]} />
            </mesh>
            <DiamondStone position={[0, -0.25, 0]} scale={0.78} />
          </group>
        ))}
      </group>
    );
  }

  if (preset === 'chain' || preset === 'bracelet') {
    const count = preset === 'chain' ? 10 : 14;
    const radius = preset === 'chain' ? 1.15 : 1.05;
    return (
      <group rotation={[0.4, 0.2, 0]}>
        {Array.from({ length: count }).map((_, i) => {
          const angle = (i / count) * Math.PI * 2;
          return (
            <mesh
              key={i}
              material={metalMaterial}
              position={[Math.cos(angle) * radius, Math.sin(angle) * radius, 0]}
              rotation={[Math.PI / 3, angle, (i % 2) * 0.7]}
            >
              <torusGeometry args={[0.24, 0.085, 16, 36]} />
            </mesh>
          );
        })}
        {preset === 'bracelet' &&
          Array.from({ length: 8 }).map((_, i) => {
            const angle = (i / 8) * Math.PI * 2;
            return (
              <DiamondStone
                key={i}
                position={[Math.cos(angle) * 1.18, Math.sin(angle) * 1.18, 0.12]}
                scale={0.22}
              />
            );
          })}
      </group>
    );
  }

  // Default: Signature VASTA Royal Solitaire Ring
  return (
    <group rotation={[0.35, 0.4, -0.1]}>
      {/* Primary Band */}
      <mesh material={metalMaterial} castShadow receiveShadow>
        <torusGeometry args={[1.0, 0.135, 36, 96]} />
      </mesh>
      {/* Cathedral inner gallery collar */}
      <mesh material={metalMaterial} position={[0, 1.08, 0]}>
        <cylinderGeometry args={[0.34, 0.2, 0.22, 24]} />
      </mesh>
      {/* 6 Prongs */}
      {[0, 1, 2, 3, 4, 5].map((idx) => {
        const a = (idx / 6) * Math.PI * 2;
        return (
          <mesh
            key={idx}
            material={metalMaterial}
            position={[Math.cos(a) * 0.34, 1.24, Math.sin(a) * 0.34]}
            rotation={[Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22]}
          >
            <cylinderGeometry args={[0.028, 0.04, 0.34, 12]} />
          </mesh>
        );
      })}
      {/* Pavé side accent stones */}
      {[-0.55, -0.35, 0.35, 0.55].map((x, idx) => (
        <DiamondStone
          key={idx}
          position={[x, Math.sqrt(Math.max(0.2, 1.12 - x * x)) + 0.02, 0]}
          scale={0.14}
        />
      ))}
      {/* Center Royal Solitaire Diamond */}
      <DiamondStone position={[0, 1.36, 0]} scale={0.95} />
    </group>
  );
}
