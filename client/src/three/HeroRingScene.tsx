import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Float, Lightformer, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { JewellerySculpture } from './JewelleryGeometry';
import { isLowPerformanceDevice, isWebGLAvailable, prefersReducedMotion } from './webglSupport';
import { useAppStore } from '../store/useAppStore';

function FloatingHeroRing({
  pointer,
}: {
  pointer: React.MutableRefObject<{ x: number; y: number }>;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const t = state.clock.getElapsedTime();
    const targetRotY = t * 0.38 + pointer.current.x * 0.55;
    const targetRotX = 0.25 + pointer.current.y * 0.3;
    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, Math.min(1, delta * 3));
    groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotX, Math.min(1, delta * 3));
  });

  return (
    <Float speed={1.4} rotationIntensity={0.2} floatIntensity={0.45}>
      <group ref={groupRef} scale={1.18} position={[0, -0.15, 0]}>
        <JewellerySculpture preset="solitaire-ring" metalFinish="Yellow Gold" />
      </group>
    </Float>
  );
}

export function HeroRingScene() {
  const containerRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const disable3D = useAppStore((s) => s.disable3D);
  const [inView, setInView] = useState(true);
  const [webglOk, setWebglOk] = useState(true);
  const reducedMotion = useMemo(() => prefersReducedMotion() || isLowPerformanceDevice(), []);

  useEffect(() => {
    setWebglOk(isWebGLAvailable());
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    pointerRef.current.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    pointerRef.current.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
  };

  if (!webglOk || disable3D || reducedMotion) {
    return (
      <div
        ref={containerRef}
        className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#063D30]/40"
      >
        <img
          src="/images/products/solitaire-ring.png"
          alt="VASTA Royal Solitaire Ring"
          className="h-[340px] w-[340px] object-contain opacity-95 md:h-[440px] md:w-[440px]"
        />
        <span className="absolute bottom-4 right-4 border border-[#C9A45C]/40 bg-[#10251E]/80 px-3 py-1 text-[11px] uppercase tracking-[0.2em] text-[#E8D5AD]">
          Static Editorial View
        </span>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      className="relative h-full w-full select-none"
      aria-label="Interactive 3D floating gold and diamond ring"
    >
      <Suspense
        fallback={
          <div className="flex h-full w-full items-center justify-center">
            <img
              src="/images/products/solitaire-ring.png"
              alt="Loading 3D Ring"
              className="h-72 w-72 object-contain opacity-75"
            />
          </div>
        }
      >
        <Canvas
          dpr={[1, 1.75]}
          frameloop={inView ? 'always' : 'demand'}
          camera={{ position: [0, 0.8, 4.4], fov: 38 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        >
          <ambientLight intensity={0.45} />
          <spotLight position={[4, 6, 5]} angle={0.4} penumbra={0.6} intensity={2.4} color="#FFF5DC" />
          <pointLight position={[-4, -2, 3]} intensity={1.1} color="#C9A45C" />
          <pointLight position={[0, 4, -4]} intensity={1.3} color="#E8D5AD" />

          <Environment resolution={128}>
            <Lightformer form="rect" intensity={2.5} position={[0, 5, 2]} scale={[6, 2, 1]} color="#FFF8E7" />
            <Lightformer form="rect" intensity={1.8} position={[-4, 2, 4]} scale={[3, 4, 1]} color="#E8D5AD" />
            <Lightformer form="ring" intensity={1.4} position={[4, -2, 3]} scale={[3, 3, 1]} color="#FFFFFF" />
          </Environment>

          <FloatingHeroRing pointer={pointerRef} />

          <Sparkles
            count={42}
            scale={[5, 4, 3]}
            size={1.8}
            speed={0.25}
            opacity={0.55}
            color="#E8D5AD"
          />
        </Canvas>
      </Suspense>
    </div>
  );
}
