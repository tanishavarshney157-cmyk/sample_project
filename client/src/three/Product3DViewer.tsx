import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  JewellerySculpture,
  type JewelleryPresetType,
  type MetalFinish,
} from './JewelleryGeometry';
import { isWebGLAvailable } from './webglSupport';

const FINISH_OPTIONS: { label: MetalFinish; hex: string }[] = [
  { label: 'Yellow Gold', hex: '#D8B15B' },
  { label: 'Rose Gold', hex: '#DCA193' },
  { label: 'White Gold', hex: '#E9ECEF' },
  { label: 'Platinum', hex: '#CFD5DC' },
];

export function Product3DViewer({
  preset = 'solitaire-ring',
  fallbackImage,
  productName,
  initialFinish = 'Yellow Gold',
}: {
  preset?: JewelleryPresetType;
  fallbackImage: string;
  productName: string;
  initialFinish?: MetalFinish;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [finish, setFinish] = useState<MetalFinish>(initialFinish);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [webglOk, setWebglOk] = useState(true);
  const [anglePreset, setAnglePreset] = useState<[number, number, number]>([0, 0.9, 4.1]);

  useEffect(() => {
    setWebglOk(isWebGLAvailable());
  }, []);

  const resetCamera = () => {
    setAnglePreset([0, 0.9, 4.1]);
    controlsRef.current?.reset();
  };

  const toggleFullscreen = () => {
    if (!wrapperRef.current) return;
    if (!document.fullscreenElement) {
      wrapperRef.current.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  if (!webglOk) {
    return (
      <div className="flex h-[420px] flex-col items-center justify-center border border-[#C9A45C]/30 bg-[#10251E] p-6 text-center text-[#FAF7EF]">
        <img src={fallbackImage} alt={productName} className="max-h-72 object-contain" />
        <p className="mt-4 text-xs uppercase tracking-[0.2em] text-[#E8D5AD]">
          3D WebGL unavailable — displaying high-resolution studio preview
        </p>
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className={`relative flex flex-col border border-[#C9A45C]/30 bg-[#10251E] ${
        isFullscreen ? 'h-screen w-screen' : 'h-[460px] w-full'
      }`}
    >
      <div className="flex items-center justify-between border-b border-[#C9A45C]/20 px-4 py-2.5 text-xs text-[#E8D5AD]">
        <span className="uppercase tracking-[0.18em]">
          Interactive 3D Sample Model — Drag to Rotate • Scroll to Zoom
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetCamera}
            className="inline-flex items-center gap-1 border border-[#C9A45C]/30 px-2.5 py-1 text-[11px] uppercase tracking-wider text-[#FAF7EF] hover:border-[#C9A45C]"
            title="Reset Camera"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1 border border-[#C9A45C]/30 px-2.5 py-1 text-[11px] uppercase tracking-wider text-[#FAF7EF] hover:border-[#C9A45C]"
            title="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div className="relative flex-1">
        <Suspense
          fallback={
            <div className="flex h-full items-center justify-center text-xs uppercase tracking-widest text-[#E8D5AD]">
              Initializing 3D Atelier...
            </div>
          }
        >
          <Canvas dpr={[1, 1.75]} camera={{ position: anglePreset, fov: 38 }}>
            <ambientLight intensity={0.5} />
            <spotLight position={[5, 6, 5]} angle={0.4} penumbra={0.6} intensity={2.5} color="#FFF8E5" />
            <pointLight position={[-4, -3, 3]} intensity={1.1} color="#C9A45C" />
            <Environment resolution={128}>
              <Lightformer form="rect" intensity={2.6} position={[0, 5, 2]} scale={[6, 2, 1]} color="#FFF9EA" />
              <Lightformer form="rect" intensity={1.8} position={[-4, 1, 4]} scale={[3, 4, 1]} color="#E8D5AD" />
              <Lightformer form="ring" intensity={1.5} position={[4, -2, 3]} scale={[3, 3, 1]} color="#FFFFFF" />
            </Environment>
            <JewellerySculpture preset={preset} metalFinish={finish} />
            <OrbitControls
              ref={controlsRef}
              enablePan={false}
              minDistance={2.4}
              maxDistance={6.5}
              autoRotate
              autoRotateSpeed={1.2}
            />
          </Canvas>
        </Suspense>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#C9A45C]/20 bg-[#063D30]/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-[11px] uppercase tracking-[0.16em] text-[#E8D5AD]">Finish:</span>
          {FINISH_OPTIONS.map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => setFinish(opt.label)}
              className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-[11px] transition ${
                finish === opt.label
                  ? 'border-[#C9A45C] bg-[#C9A45C]/20 text-[#FFFFFF]'
                  : 'border-[#C9A45C]/25 text-[#FAF7EF]/80 hover:border-[#C9A45C]/60'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full border border-white/40"
                style={{ backgroundColor: opt.hex }}
              />
              {opt.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 text-[11px]">
          {[
            { label: 'Front', pos: [0, 0.9, 4.1] as [number, number, number] },
            { label: 'Top', pos: [0, 4.1, 0.8] as [number, number, number] },
            { label: 'Side', pos: [4.1, 0.8, 0] as [number, number, number] },
          ].map((cam) => (
            <button
              key={cam.label}
              type="button"
              onClick={() => {
                if (controlsRef.current) {
                  controlsRef.current.object.position.set(...cam.pos);
                  controlsRef.current.update();
                }
              }}
              className="border border-[#C9A45C]/25 px-2 py-1 uppercase tracking-wider text-[#E8D5AD] hover:border-[#C9A45C]"
            >
              {cam.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
