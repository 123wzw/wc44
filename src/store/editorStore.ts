import { create } from 'zustand'
import {
  type NodeType,
  NODE_DEFAULT_PARAMS,
  NODE_LABELS,
  NODE_COLORS,
} from '@/types/terrain'
import { applyNodeChanges, applyEdgeChanges, type Node, type Edge, type OnNodesChange, type OnEdgesChange, type Connection } from '@xyflow/react'
import type { NodeData } from '@/types/terrain'
import { topologicalSort } from '@/utils/topology'
import { computeNode, normalizeHeightmap } from '@/utils/terrainComputation'
import type { GPUErosionHandle, ErosionParams } from '@/components/Viewport/GPUErosion'

interface EditorState {
  nodes: Node<NodeData>[]
  edges: Edge[]
  selectedNodeId: string | null
  heightmap: Float32Array | null
  resolution: number
  simulationRunning: boolean
  vehicleDensity: number
  vehicleSpeed: number
  wireframe: boolean
  computing: boolean
  erosionProgress: number | null
  gpuErosion: GPUErosionHandle | null
  preErosionHeightmap: Float32Array | null

  onNodesChange: OnNodesChange
  onEdgesChange: OnEdgesChange
  onConnect: (connection: Connection) => void
  addNode: (type: NodeType, position: { x: number; y: number }) => void
  removeNode: (id: string) => void
  updateNodeParams: (id: string, params: Record<string, number>) => void
  setSelectedNode: (id: string | null) => void
  setHeightmap: (data: Float32Array) => void
  setSimulationRunning: (running: boolean) => void
  setVehicleDensity: (density: number) => void
  setVehicleSpeed: (speed: number) => void
  setWireframe: (wireframe: boolean) => void
  setGPUErosion: (handle: GPUErosionHandle | null) => void
  computeTerrain: () => Promise<void>
}

let nodeIdCounter = 100

function createNodeId(): string {
  nodeIdCounter++
  return `node_${nodeIdCounter}`
}

export const useEditorStore = create<EditorState>((set, get) => ({
  nodes: [
    {
      id: 'node_init_noise',
      type: 'terrainNode',
      position: { x: 50, y: 100 },
      data: {
        label: NODE_LABELS.noise,
        nodeType: 'noise',
        params: { ...NODE_DEFAULT_PARAMS.noise },
      },
    } as Node<NodeData>,
    {
      id: 'node_init_mountain',
      type: 'terrainNode',
      position: { x: 350, y: 80 },
      data: {
        label: NODE_LABELS.mountain,
        nodeType: 'mountain',
        params: { ...NODE_DEFAULT_PARAMS.mountain },
      },
    } as Node<NodeData>,
    {
      id: 'node_init_output',
      type: 'terrainNode',
      position: { x: 650, y: 120 },
      data: {
        label: NODE_LABELS.output,
        nodeType: 'output',
        params: { ...NODE_DEFAULT_PARAMS.output },
      },
    } as Node<NodeData>,
  ],
  edges: [
    {
      id: 'e_init_1',
      source: 'node_init_noise',
      target: 'node_init_mountain',
      sourceHandle: 'output-0',
      targetHandle: 'input-0',
      animated: true,
      style: { stroke: '#00d2ff', strokeWidth: 2 },
    },
    {
      id: 'e_init_2',
      source: 'node_init_mountain',
      target: 'node_init_output',
      sourceHandle: 'output-0',
      targetHandle: 'input-0',
      animated: true,
      style: { stroke: '#ff6b35', strokeWidth: 2 },
    },
  ],
  selectedNodeId: null,
  heightmap: null,
  resolution: 256,
  simulationRunning: false,
  vehicleDensity: 200,
  vehicleSpeed: 1.0,
  wireframe: false,
  computing: false,
  erosionProgress: null,
  gpuErosion: null,
  preErosionHeightmap: null,

  onNodesChange: (changes) => {
    set((state) => ({
      nodes: applyNodeChanges(changes, state.nodes) as Node<NodeData>[],
    }))
  },

  onEdgesChange: (changes) => {
    set((state) => ({
      edges: applyEdgeChanges(changes, state.edges),
    }))
  },

  onConnect: (connection) => {
    const { nodes } = get()
    const sourceNode = nodes.find((n) => n.id === connection.source)
    const edgeColor = sourceNode ? NODE_COLORS[sourceNode.data.nodeType] : '#00d2ff'
    const newEdge: Edge = {
      id: `e_${Date.now()}`,
      source: connection.source!,
      target: connection.target!,
      sourceHandle: connection.sourceHandle,
      targetHandle: connection.targetHandle,
      animated: true,
      style: { stroke: edgeColor, strokeWidth: 2 },
    }
    set((state) => ({ edges: [...state.edges, newEdge] }))
    setTimeout(() => { void get().computeTerrain() }, 100)
  },

  addNode: (type, position) => {
    const id = createNodeId()
    const newNode: Node<NodeData> = {
      id,
      type: 'terrainNode',
      position,
      data: {
        label: NODE_LABELS[type],
        nodeType: type,
        params: { ...NODE_DEFAULT_PARAMS[type] },
      },
    }
    set((state) => ({ nodes: [...state.nodes, newNode] }))
  },

  removeNode: (id) => {
    set((state) => ({
      nodes: state.nodes.filter((n) => n.id !== id),
      edges: state.edges.filter((e) => e.source !== id && e.target !== id),
      selectedNodeId: state.selectedNodeId === id ? null : state.selectedNodeId,
    }))
    setTimeout(() => { void get().computeTerrain() }, 100)
  },

  updateNodeParams: (id, params) => {
    set((state) => ({
      nodes: state.nodes.map((n) =>
        n.id === id
          ? { ...n, data: { ...n.data, params: { ...n.data.params, ...params } } }
          : n
      ),
    }))
    setTimeout(() => { void get().computeTerrain() }, 200)
  },

  setSelectedNode: (id) => set({ selectedNodeId: id }),

  setHeightmap: (data) => set({ heightmap: data }),

  setSimulationRunning: (running) => set({ simulationRunning: running }),

  setVehicleDensity: (density) => set({ vehicleDensity: density }),

  setVehicleSpeed: (speed) => set({ vehicleSpeed: speed }),

  setWireframe: (wireframe) => set({ wireframe }),

  setGPUErosion: (handle) => set({ gpuErosion: handle }),

  computeTerrain: async () => {
    const { nodes, edges, gpuErosion } = get()

    const outputNode = nodes.find((n) => n.data.nodeType === 'output')
    if (!outputNode) return

    const resolution = outputNode.data.params.resolution || 256
    const hasErosionNode = nodes.some((n) => n.data.nodeType === 'erosion')
    set({ computing: true, resolution, erosionProgress: hasErosionNode ? 0 : null })

    try {
      const graphNodes = nodes.map((n) => ({
        id: n.id,
        deps: edges.filter((e) => e.target === n.id).map((e) => e.source),
      }))

      const order = topologicalSort(graphNodes)

      const heightmaps: Map<string, Float32Array> = new Map()
      let erosionNodeId: string | null = null
      let erosionParams: ErosionParams | null = null
      let preErosionHeightmap: Float32Array | null = null

      for (const nodeId of order) {
        const node = nodes.find((n) => n.id === nodeId)
        if (!node) continue

        if (node.data.nodeType === 'erosion' && gpuErosion) {
          erosionNodeId = nodeId
          erosionParams = {
            iterations: Math.round(node.data.params.iterations || 200),
            erosionRate: node.data.params.erosionRate || 0.02,
            depositionRate: node.data.params.depositionRate || 0.3,
            evaporationRate: node.data.params.evaporationRate || 0.01,
            waterVolume: node.data.params.waterVolume || 1.0,
            gravity: node.data.params.gravity || 1.0,
          }

          const incomingEdges = edges.filter((e) => e.target === nodeId)
          const sortedInputs = incomingEdges
            .sort((a, b) => {
              const aIdx = parseInt((a.targetHandle || 'input-0').split('-')[1] || '0')
              const bIdx = parseInt((b.targetHandle || 'input-0').split('-')[1] || '0')
              return aIdx - bIdx
            })
            .map((e) => heightmaps.get(e.source))

          preErosionHeightmap = sortedInputs[0] || new Float32Array(resolution * resolution)
          set({ preErosionHeightmap })
          continue
        }

        const incomingEdges = edges.filter((e) => e.target === nodeId)
        const inputHandles = incomingEdges
          .sort((a, b) => {
            const aIdx = parseInt((a.targetHandle || 'input-0').split('-')[1] || '0')
            const bIdx = parseInt((b.targetHandle || 'input-0').split('-')[1] || '0')
            return aIdx - bIdx
          })
          .map((e) => heightmaps.get(e.source) || null)

        const result = computeNode(
          node.data.nodeType,
          node.data.params,
          resolution,
          inputHandles
        )
        heightmaps.set(nodeId, result)
      }

      if (erosionNodeId && erosionParams && preErosionHeightmap && gpuErosion) {
        set({ erosionProgress: 0 })
        const eroded = await gpuErosion.erode(
          preErosionHeightmap,
          resolution,
          erosionParams,
          (p) => set({ erosionProgress: p })
        )
        heightmaps.set(erosionNodeId, eroded)

        const postErosionOrder = order.slice(order.indexOf(erosionNodeId) + 1)
        for (const nodeId of postErosionOrder) {
          const node = nodes.find((n) => n.id === nodeId)
          if (!node) continue

          const incomingEdges = edges.filter((e) => e.target === nodeId)
          const inputHandles = incomingEdges
            .sort((a, b) => {
              const aIdx = parseInt((a.targetHandle || 'input-0').split('-')[1] || '0')
              const bIdx = parseInt((b.targetHandle || 'input-0').split('-')[1] || '0')
              return aIdx - bIdx
            })
            .map((e) => heightmaps.get(e.source) || null)

          const result = computeNode(
            node.data.nodeType,
            node.data.params,
            resolution,
            inputHandles
          )
          heightmaps.set(nodeId, result)
        }
      }

      const output = heightmaps.get(outputNode.id)
      if (output) {
        set({
          heightmap: normalizeHeightmap(output),
          computing: false,
          erosionProgress: null,
        })
      } else {
        set({ computing: false, erosionProgress: null })
      }
    } catch {
      set({ computing: false, erosionProgress: null })
    }
  },
}))
