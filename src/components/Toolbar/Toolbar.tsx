import { useEditorStore } from '@/store/editorStore'
import { Play, Pause, Grid3x3, Loader2 } from 'lucide-react'

export default function Toolbar() {
  const simulationRunning = useEditorStore((s) => s.simulationRunning)
  const setSimulationRunning = useEditorStore((s) => s.setSimulationRunning)
  const vehicleDensity = useEditorStore((s) => s.vehicleDensity)
  const setVehicleDensity = useEditorStore((s) => s.setVehicleDensity)
  const vehicleSpeed = useEditorStore((s) => s.vehicleSpeed)
  const setVehicleSpeed = useEditorStore((s) => s.setVehicleSpeed)
  const wireframe = useEditorStore((s) => s.wireframe)
  const setWireframe = useEditorStore((s) => s.setWireframe)
  const computing = useEditorStore((s) => s.computing)

  return (
    <div
      className="flex items-center px-4 shrink-0 z-20"
      style={{
        height: 48,
        backgroundColor: '#0d1117',
        borderBottom: '1px solid #21262d',
      }}
    >
      <div className="flex items-center gap-2 shrink-0">
        <span
          className="text-sm font-bold tracking-wide text-white"
          style={{ fontFamily: '"JetBrains Mono", monospace' }}
        >
          TerrainForge
        </span>
        <span className="text-[10px] text-gray-500 hidden sm:inline">
          节点式地形编辑器
        </span>
      </div>

      <div className="flex-1 flex items-center justify-center gap-4">
        <button
          className="flex items-center justify-center rounded transition-colors"
          style={{
            width: 30,
            height: 30,
            backgroundColor: simulationRunning ? '#00d2ff22' : 'transparent',
            border: `1px solid ${simulationRunning ? '#00d2ff' : '#30363d'}`,
            color: simulationRunning ? '#00d2ff' : '#8b949e',
          }}
          onClick={() => setSimulationRunning(!simulationRunning)}
          title={simulationRunning ? '暂停模拟' : '开始模拟'}
        >
          {simulationRunning ? <Pause size={14} /> : <Play size={14} />}
        </button>

        <div className="flex items-center gap-2">
          <span className="text-[11px] text-gray-400 shrink-0">密度</span>
          <input
            type="range"
            min={10}
            max={1000}
            step={10}
            value={vehicleDensity}
            onChange={(e) => setVehicleDensity(parseInt(e.target.value))}
            className="w-20 h-1 rounded-full appearance-none cursor-pointer"
            style={{
              background: `linear-gradient(to right, #00d2ff 0%, #00d2ff ${((vehicleDensity - 10) / 990) * 100}%, #30363d ${((vehicleDensity - 10) / 990) * 100}%, #30363d 100%)`,
            }}
          />
          <span className="text-[11px] text-gray-300 font-mono w-8 text-right">
            {vehicleDensity}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] text-gray-400 shrink-0">速度</span>
          <input
            type="range"
            min={0.1}
            max={5}
            step={0.1}
            value={vehicleSpeed}
            onChange={(e) => setVehicleSpeed(parseFloat(e.target.value))}
            className="w-20 h-1 rounded-full appearance-none cursor-pointer"
            style={{
              background: `linear-gradient(to right, #00d2ff 0%, #00d2ff ${((vehicleSpeed - 0.1) / 4.9) * 100}%, #30363d ${((vehicleSpeed - 0.1) / 4.9) * 100}%, #30363d 100%)`,
            }}
          />
          <span className="text-[11px] text-gray-300 font-mono w-8 text-right">
            {vehicleSpeed.toFixed(1)}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <button
          className="flex items-center justify-center rounded transition-colors"
          style={{
            width: 30,
            height: 30,
            backgroundColor: wireframe ? '#00d2ff22' : 'transparent',
            border: `1px solid ${wireframe ? '#00d2ff' : '#30363d'}`,
            color: wireframe ? '#00d2ff' : '#8b949e',
          }}
          onClick={() => setWireframe(!wireframe)}
          title={wireframe ? '关闭线框' : '开启线框'}
        >
          <Grid3x3 size={14} />
        </button>

        {computing && (
          <Loader2 size={16} className="text-cyan-400 animate-spin" />
        )}
      </div>
    </div>
  )
}
