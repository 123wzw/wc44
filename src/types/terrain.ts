export type NodeType = 'noise' | 'mountain' | 'river' | 'erosion' | 'output' | 'blend' | 'plateau'

export interface NodeData {
  label: string
  nodeType: NodeType
  params: Record<string, number>
  [key: string]: unknown
}

export interface NodeParamDef {
  key: string
  label: string
  min: number
  max: number
  step: number
  defaultValue: number
}

export const NODE_PARAM_DEFS: Record<NodeType, NodeParamDef[]> = {
  noise: [
    { key: 'frequency', label: '频率', min: 0.001, max: 0.1, step: 0.001, defaultValue: 0.02 },
    { key: 'octaves', label: '叠加层数', min: 1, max: 8, step: 1, defaultValue: 4 },
    { key: 'lacunarity', label: '频率倍增', min: 1, max: 4, step: 0.1, defaultValue: 2.0 },
    { key: 'persistence', label: '振幅衰减', min: 0.1, max: 1.0, step: 0.05, defaultValue: 0.5 },
    { key: 'seed', label: '随机种子', min: 0, max: 999, step: 1, defaultValue: 42 },
  ],
  mountain: [
    { key: 'height', label: '山脉高度', min: 0.1, max: 3.0, step: 0.1, defaultValue: 1.0 },
    { key: 'ridge', label: '山脊锐度', min: 0.0, max: 2.0, step: 0.1, defaultValue: 0.5 },
  ],
  river: [
    { key: 'depth', label: '切割深度', min: 0.05, max: 1.0, step: 0.05, defaultValue: 0.3 },
    { key: 'width', label: '河流宽度', min: 0.01, max: 0.5, step: 0.01, defaultValue: 0.1 },
  ],
  erosion: [
    { key: 'iterations', label: '侵蚀迭代', min: 10, max: 1000, step: 10, defaultValue: 200 },
    { key: 'erosionRate', label: '侵蚀强度', min: 0.001, max: 0.1, step: 0.001, defaultValue: 0.02 },
    { key: 'depositionRate', label: '沉积速率', min: 0.0, max: 1.0, step: 0.01, defaultValue: 0.3 },
    { key: 'evaporationRate', label: '蒸发速率', min: 0.0, max: 0.1, step: 0.001, defaultValue: 0.01 },
    { key: 'waterVolume', label: '水量', min: 0.0, max: 2.0, step: 0.01, defaultValue: 1.0 },
    { key: 'gravity', label: '重力系数', min: 0.1, max: 5.0, step: 0.1, defaultValue: 1.0 },
  ],
  blend: [
    { key: 'factor', label: '混合因子', min: 0.0, max: 1.0, step: 0.01, defaultValue: 0.5 },
  ],
  plateau: [
    { key: 'level', label: '高原高度', min: 0.0, max: 1.0, step: 0.05, defaultValue: 0.5 },
    { key: 'smoothness', label: '平滑度', min: 0.01, max: 0.5, step: 0.01, defaultValue: 0.1 },
  ],
  output: [
    { key: 'resolution', label: '输出分辨率', min: 64, max: 512, step: 64, defaultValue: 256 },
  ],
}

export const NODE_DEFAULT_PARAMS: Record<NodeType, Record<string, number>> = Object.fromEntries(
  Object.entries(NODE_PARAM_DEFS).map(([type, defs]) => [
    type,
    Object.fromEntries(defs.map((d) => [d.key, d.defaultValue])),
  ])
) as Record<NodeType, Record<string, number>>

export const NODE_COLORS: Record<NodeType, string> = {
  noise: '#00d2ff',
  mountain: '#ff6b35',
  river: '#4fc3f7',
  erosion: '#a1887f',
  output: '#66bb6a',
  blend: '#ab47bc',
  plateau: '#8d6e63',
}

export const NODE_LABELS: Record<NodeType, string> = {
  noise: '噪点',
  mountain: '山脉',
  river: '河流',
  erosion: '侵蚀',
  output: '输出',
  blend: '混合',
  plateau: '高原',
}

export const NODE_DESCRIPTIONS: Record<NodeType, string> = {
  noise: '生成基础噪声地形',
  mountain: '应用山脉高度变换',
  river: '在地形上切割河流',
  erosion: '模拟自然侵蚀效果',
  output: '输出最终高度图',
  blend: '混合两个地形输入',
  plateau: '创建高原平坦区域',
}

export interface ComputeNode {
  id: string
  type: NodeType
  params: Record<string, number>
  inputs: string[]
}

export interface ComputeResult {
  nodeId: string
  heightmap: Float32Array
}
