import { Handle, Position, type NodeProps, type Node } from '@xyflow/react'
import type { NodeData, NodeType } from '@/types/terrain'
import { NODE_COLORS, NODE_PARAM_DEFS, NODE_LABELS } from '@/types/terrain'
import { useEditorStore } from '@/store/editorStore'

const INPUT_COUNTS: Record<NodeType, number> = {
  noise: 0,
  mountain: 1,
  erosion: 1,
  plateau: 1,
  river: 2,
  blend: 2,
  output: 1,
}

const OUTPUT_COUNTS: Record<NodeType, number> = {
  noise: 1,
  mountain: 1,
  erosion: 1,
  plateau: 1,
  river: 1,
  blend: 1,
  output: 0,
}

export default function TerrainNode({ id, data }: NodeProps<Node<NodeData>>) {
  const { nodeType, params } = data
  const color = NODE_COLORS[nodeType]
  const inputCount = INPUT_COUNTS[nodeType]
  const outputCount = OUTPUT_COUNTS[nodeType]
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId)
  const setSelectedNode = useEditorStore((s) => s.setSelectedNode)
  const isSelected = selectedNodeId === id

  const paramDefs = NODE_PARAM_DEFS[nodeType]
  const previewParams = paramDefs.slice(0, 2)

  const inputSpacing = inputCount > 1 ? 24 : 0
  const outputSpacing = outputCount > 1 ? 24 : 0

  return (
    <div
      className="relative min-w-[180px] cursor-pointer select-none"
      onClick={() => setSelectedNode(id)}
    >
      {isSelected && (
        <div
          className="absolute -inset-1 rounded-xl"
          style={{
            boxShadow: `0 0 12px 2px ${color}88, 0 0 24px 4px ${color}44`,
          }}
        />
      )}

      <div
        className="relative rounded-lg overflow-hidden"
        style={{
          backgroundColor: '#1e1e2e',
          border: `2px solid ${isSelected ? color : color}66`,
        }}
      >
        <div
          className="px-3 py-2 flex items-center gap-2"
          style={{ backgroundColor: `${color}33` }}
        >
          <div
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: color }}
          />
          <span className="text-sm font-medium text-white truncate">
            {NODE_LABELS[nodeType]}
          </span>
        </div>

        <div className="px-3 py-2 space-y-0.5">
          {previewParams.map((def) => (
            <div
              key={def.key}
              className="flex justify-between text-[11px]"
            >
              <span className="text-gray-400">{def.label}</span>
              <span className="text-gray-300 font-mono">
                {params[def.key]?.toFixed(def.step < 1 ? 2 : 0)}
              </span>
            </div>
          ))}
        </div>

        {Array.from({ length: inputCount }).map((_, i) => (
          <Handle
            key={`input-${i}`}
            type="target"
            position={Position.Left}
            id={`input-${i}`}
            style={{
              background: color,
              border: '2px solid #1e1e2e',
              width: 10,
              height: 10,
              top: inputCount === 1
                ? '50%'
                : `${30 + i * inputSpacing}px`,
            }}
          />
        ))}

        {Array.from({ length: outputCount }).map((_, i) => (
          <Handle
            key={`output-${i}`}
            type="source"
            position={Position.Right}
            id={`output-${i}`}
            style={{
              background: color,
              border: '2px solid #1e1e2e',
              width: 10,
              height: 10,
              top: outputCount === 1
                ? '50%'
                : `${30 + i * outputSpacing}px`,
            }}
          />
        ))}
      </div>
    </div>
  )
}
