import { useCallback, useRef, useEffect, useState } from 'react'
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  BackgroundVariant,
  type ReactFlowInstance,
  type NodeMouseHandler,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { NodeType } from '@/types/terrain'
import { NODE_COLORS } from '@/types/terrain'
import { useEditorStore } from '@/store/editorStore'
import TerrainNode from './TerrainNode'
import NodeLibrary from './NodeLibrary'
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'

const nodeTypes = { terrainNode: TerrainNode }

export default function NodeEditorPanel() {
  const nodes = useEditorStore((s) => s.nodes)
  const edges = useEditorStore((s) => s.edges)
  const onNodesChange = useEditorStore((s) => s.onNodesChange)
  const onEdgesChange = useEditorStore((s) => s.onEdgesChange)
  const onConnect = useEditorStore((s) => s.onConnect)
  const addNode = useEditorStore((s) => s.addNode)
  const setSelectedNode = useEditorStore((s) => s.setSelectedNode)
  const computeTerrain = useEditorStore((s) => s.computeTerrain)

  const reactFlowRef = useRef<ReactFlowInstance | null>(null)
  const [libraryOpen, setLibraryOpen] = useState(true)

  useEffect(() => {
    computeTerrain()
  }, [computeTerrain])

  const onInit = useCallback((instance: ReactFlowInstance) => {
    reactFlowRef.current = instance
  }, [])

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }, [])

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      const nodeType = e.dataTransfer.getData('application/terrain-node') as NodeType
      if (!nodeType || !reactFlowRef.current) return

      const position = reactFlowRef.current.screenToFlowPosition({
        x: e.clientX,
        y: e.clientY,
      })
      addNode(nodeType, position)
    },
    [addNode]
  )

  const onNodeClick: NodeMouseHandler = useCallback(
    (_e, node) => {
      setSelectedNode(node.id)
    },
    [setSelectedNode]
  )

  const onPaneClick = useCallback(() => {
    setSelectedNode(null)
  }, [setSelectedNode])

  return (
    <div className="flex h-full w-full overflow-hidden" style={{ backgroundColor: '#0d1117' }}>
      {libraryOpen && (
        <div className="shrink-0 h-full" style={{ borderRight: '1px solid #21262d' }}>
          <NodeLibrary />
        </div>
      )}

      <div className="relative flex-1 h-full">
        <button
          className="absolute top-2 z-10 flex items-center justify-center rounded transition-colors"
          style={{
            left: libraryOpen ? '8px' : '8px',
            width: 28,
            height: 28,
            backgroundColor: '#1e1e2e',
            border: '1px solid #2a2a3e',
            color: '#8b949e',
          }}
          onClick={() => setLibraryOpen(!libraryOpen)}
          title={libraryOpen ? '收起节点库' : '展开节点库'}
        >
          {libraryOpen ? <PanelLeftClose size={14} /> : <PanelLeftOpen size={14} />}
        </button>

        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onInit={onInit}
          onDragOver={onDragOver}
          onDrop={onDrop}
          onNodeClick={onNodeClick}
          onPaneClick={onPaneClick}
          nodeTypes={nodeTypes}
          fitView
          className="h-full w-full"
          proOptions={{ hideAttribution: true }}
          defaultEdgeOptions={{
            animated: true,
            style: { strokeWidth: 2 },
          }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={20}
            size={1}
            color="#2a2a3e"
          />
          <MiniMap
            nodeColor={(n) => {
              const data = n.data as { nodeType?: NodeType } | undefined
              return NODE_COLORS[(data?.nodeType ?? '') as NodeType] ?? '#555'
            }}
            style={{ backgroundColor: '#0d1117', border: '1px solid #2a2a3e' }}
            maskColor="rgba(0, 0, 0, 0.6)"
          />
          <Controls
            style={{
              backgroundColor: '#1e1e2e',
              borderRadius: 8,
              border: '1px solid #2a2a3e',
            }}
          />
        </ReactFlow>
      </div>
    </div>
  )
}
