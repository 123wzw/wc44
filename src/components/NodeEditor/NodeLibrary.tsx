import type { NodeType } from '@/types/terrain'
import { NODE_COLORS, NODE_LABELS, NODE_DESCRIPTIONS } from '@/types/terrain'
import { GripVertical } from 'lucide-react'

const NODE_TYPES: NodeType[] = ['noise', 'mountain', 'river', 'erosion', 'blend', 'plateau', 'output']

export default function NodeLibrary() {
  const handleDragStart = (e: React.DragEvent, nodeType: NodeType) => {
    e.dataTransfer.setData('application/terrain-node', nodeType)
    e.dataTransfer.effectAllowed = 'move'
  }

  return (
    <div className="w-56 bg-[#0d1117] border-r border-gray-800 flex flex-col h-full">
      <div className="px-4 py-3 border-b border-gray-800">
        <h2 className="text-sm font-semibold text-gray-200 tracking-wide">节点库</h2>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {NODE_TYPES.map((type) => {
          const color = NODE_COLORS[type]
          return (
            <div
              key={type}
              draggable
              onDragStart={(e) => handleDragStart(e, type)}
              className="flex items-start gap-2.5 px-3 py-2.5 rounded-md cursor-grab active:cursor-grabbing hover:bg-white/5 transition-colors group"
            >
              <div className="mt-0.5 text-gray-600 group-hover:text-gray-400">
                <GripVertical size={14} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <div
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: color }}
                  />
                  <span className="text-sm text-gray-200">{NODE_LABELS[type]}</span>
                </div>
                <p className="text-[11px] text-gray-500 mt-0.5 leading-tight">
                  {NODE_DESCRIPTIONS[type]}
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
