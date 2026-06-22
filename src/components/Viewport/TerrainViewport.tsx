import { Canvas } from '@react-three/fiber'
import { OrbitControls, Stats } from '@react-three/drei'
import { EffectComposer, FXAA } from '@react-three/postprocessing'
import { useCallback } from 'react'
import { useEditorStore } from '@/store/editorStore'
import TerrainMesh from './TerrainMesh'
import TrafficParticles from './TrafficParticles'
import GPUErosion from './GPUErosion'
import type { GPUErosionHandle } from './GPUErosion'

const isDev = import.meta.env.DEV

export default function TerrainViewport() {
  const heightmap = useEditorStore((s) => s.heightmap)
  const resolution = useEditorStore((s) => s.resolution)
  const wireframe = useEditorStore((s) => s.wireframe)
  const computing = useEditorStore((s) => s.computing)
  const erosionProgress = useEditorStore((s) => s.erosionProgress)
  const simulationRunning = useEditorStore((s) => s.simulationRunning)
  const vehicleDensity = useEditorStore((s) => s.vehicleDensity)
  const vehicleSpeed = useEditorStore((s) => s.vehicleSpeed)
  const setWireframe = useEditorStore((s) => s.setWireframe)
  const setGPUErosion = useEditorStore((s) => s.setGPUErosion)

  const handleErosionReady = useCallback(
    (handle: GPUErosionHandle) => {
      setGPUErosion(handle)
      setTimeout(() => {
        void useEditorStore.getState().computeTerrain()
      }, 100)
    },
    [setGPUErosion]
  )

  const progressPct = erosionProgress !== null ? Math.round(erosionProgress * 100) : 0

  return (
    <div className="relative h-full w-full">
      <Canvas
        camera={{ position: [5, 8, 5], fov: 50, near: 0.1, far: 100 }}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        onCreated={({ camera }) => {
          camera.lookAt(0, 0, 0)
        }}
      >
        <color attach="background" args={['#0a0a1a']} />
        <fog attach="fog" args={['#0a0a1a', 18, 35]} />

        <ambientLight intensity={0.35} color="#b0c4de" />
        <directionalLight
          position={[8, 12, 6]}
          intensity={1.2}
          color="#fff5e6"
          castShadow
        />
        <directionalLight
          position={[-4, 6, -2]}
          intensity={0.3}
          color="#8eb8ff"
        />
        <hemisphereLight
          color="#87ceeb"
          groundColor="#362a1e"
          intensity={0.2}
        />

        <GPUErosion onReady={handleErosionReady} />

        <TerrainMesh
          heightmap={heightmap}
          resolution={resolution}
          wireframe={wireframe}
        />

        <TrafficParticles
          heightmap={heightmap}
          resolution={resolution}
          running={simulationRunning}
          density={vehicleDensity}
          speed={vehicleSpeed}
        />

        <OrbitControls
          enableDamping
          dampingFactor={0.05}
          minDistance={2}
          maxDistance={30}
          target={[0, 0, 0]}
          maxPolarAngle={Math.PI / 2.1}
        />

        <EffectComposer>
          <FXAA />
        </EffectComposer>

        {isDev && <Stats />}
      </Canvas>

      <div className="absolute bottom-0 left-0 right-0 flex items-center gap-4 bg-black/60 px-4 py-2 text-xs text-gray-300 backdrop-blur-sm">
        <span>
          分辨率: <span className="text-white font-mono">{resolution}x{resolution}</span>
        </span>

        {erosionProgress !== null && (
          <div className="flex items-center gap-2">
            <span className="text-cyan-400">水力侵蚀</span>
            <div className="relative h-2 w-32 overflow-hidden rounded bg-white/10">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-cyan-300 transition-all duration-100"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="font-mono text-cyan-300">{progressPct}%</span>
          </div>
        )}

        {computing && erosionProgress === null && (
          <span className="animate-pulse text-yellow-400">
            计算中...
          </span>
        )}

        <button
          className={`ml-auto rounded px-3 py-1 text-xs transition-colors ${
            wireframe
              ? 'bg-cyan-600 text-white'
              : 'bg-white/10 text-gray-300 hover:bg-white/20'
          }`}
          onClick={() => setWireframe(!wireframe)}
        >
          {wireframe ? '线框: 开' : '线框: 关'}
        </button>
      </div>
    </div>
  )
}
