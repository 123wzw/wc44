import { useEditorStore } from '@/store/editorStore'
import { NODE_PARAM_DEFS, NODE_COLORS, NODE_LABELS } from '@/types/terrain'
import { Settings, Trash2, X } from 'lucide-react'

export default function PropertiesPanel() {
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId)
  const nodes = useEditorStore((s) => s.nodes)
  const updateNodeParams = useEditorStore((s) => s.updateNodeParams)
  const removeNode = useEditorStore((s) => s.removeNode)

  const selectedNode = nodes.find((n) => n.id === selectedNodeId)

  const visible = !!selectedNode

  return (
    <div
      className="absolute right-0 top-0 bottom-0 z-10 flex flex-col overflow-hidden transition-all duration-300 ease-in-out"
      style={{
        width: 280,
        backgroundColor: '#0d1117',
        borderLeft: '1px solid #21262d',
        transform: visible ? 'translateX(0)' : 'translateX(100%)',
        opacity: visible ? 1 : 0,
      }}
    >
      {selectedNode && (
        <>
          <div
            className="flex items-center justify-between px-4 py-3 shrink-0"
            style={{ borderBottom: '1px solid #21262d' }}
          >
            <div className="flex items-center gap-2">
              <Settings size={14} className="text-gray-400" />
              <div className="flex items-center gap-2">
                <div
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: NODE_COLORS[selectedNode.data.nodeType] }}
                />
                <span className="text-sm font-medium text-white">
                  {NODE_LABELS[selectedNode.data.nodeType]}
                </span>
              </div>
            </div>
            <button
              className="text-gray-500 hover:text-gray-300 transition-colors"
              onClick={() => useEditorStore.getState().setSelectedNode(null)}
            >
              <X size={14} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
            {NODE_PARAM_DEFS[selectedNode.data.nodeType].map((def) => {
              const value = selectedNode.data.params[def.key] ?? def.defaultValue
              const decimals = def.step < 1 ? Math.max(0, Math.ceil(-Math.log10(def.step))) : 0

              return (
                <div key={def.key} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs text-gray-400">{def.label}</label>
                    <input
                      type="number"
                      value={Number(value.toFixed(decimals))}
                      min={def.min}
                      max={def.max}
                      step={def.step}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value)
                        if (!isNaN(v) && v >= def.min && v <= def.max) {
                          updateNodeParams(selectedNode.id, { [def.key]: v })
                        }
                      }}
                      className="w-16 rounded px-1.5 py-0.5 text-right text-xs font-mono text-gray-200 outline-none focus:ring-1 focus:ring-cyan-500"
                      style={{ backgroundColor: '#161b22', border: '1px solid #30363d' }}
                    />
                  </div>
                  <input
                    type="range"
                    min={def.min}
                    max={def.max}
                    step={def.step}
                    value={value}
                    onChange={(e) => {
                      updateNodeParams(selectedNode.id, { [def.key]: parseFloat(e.target.value) })
                    }}
                    className="w-full h-1 rounded-full appearance-none cursor-pointer"
                    style={{
                      background: `linear-gradient(to right, ${NODE_COLORS[selectedNode.data.nodeType]} 0%, ${NODE_COLORS[selectedNode.data.nodeType]} ${((value - def.min) / (def.max - def.min)) * 100}%, #30363d ${((value - def.min) / (def.max - def.min)) * 100}%, #30363d 100%)`,
                    }}
                  />
                </div>
              )
            })}
          </div>

          <div className="shrink-0 px-4 py-3" style={{ borderTop: '1px solid #21262d' }}>
            <button
              className="flex items-center justify-center gap-2 w-full rounded px-3 py-2 text-xs font-medium text-red-400 transition-colors hover:bg-red-500/10"
              style={{ border: '1px solid #f8717180' }}
              onClick={() => removeNode(selectedNode.id)}
            >
              <Trash2 size={13} />
              <span>删除节点</span>
            </button>
          </div>
        </>
      )}

      {!selectedNode && (
        <div className="flex-1 flex items-center justify-center px-4">
          <p className="text-xs text-gray-500 text-center">选择节点以编辑参数</p>
        </div>
      )}
    </div>
  )
}
