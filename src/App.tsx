import Toolbar from '@/components/Toolbar/Toolbar'
import NodeEditorPanel from '@/components/NodeEditor/NodeEditorPanel'
import TerrainViewport from '@/components/Viewport/TerrainViewport'
import PropertiesPanel from '@/components/PropertiesPanel/PropertiesPanel'

export default function App() {
  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden" style={{ backgroundColor: '#0a0a1a' }}>
      <Toolbar />
      <div className="flex flex-1 overflow-hidden">
        <div className="w-[35%] min-w-[320px] max-w-[600px] shrink-0 border-r" style={{ borderColor: '#21262d' }}>
          <NodeEditorPanel />
        </div>
        <div className="flex-1 relative overflow-hidden">
          <TerrainViewport />
          <PropertiesPanel />
        </div>
      </div>
    </div>
  )
}
