## 1. 架构设计

```mermaid
graph TB
    subgraph "前端层"
        "React UI" --> "节点编辑器 (React Flow)"
        "React UI" --> "属性面板"
        "React UI" --> "工具栏"
        "React UI" --> "交通模拟控制"
    end

    subgraph "3D 渲染层"
        "Three.js 场景" --> "地形网格"
        "Three.js 场景" --> "粒子系统"
        "Three.js 场景" --> "后处理管线"
        "Three.js 场景" --> "OrbitControls"
    end

    subgraph "计算层"
        "Web Worker" --> "噪声生成器"
        "Web Worker" --> "地形合成器"
        "Web Worker" --> "侵蚀模拟"
        "Web Worker" --> "高度图输出"
    end

    "节点编辑器" --> "Zustand 状态管理"
    "Zustand 状态管理" --> "Web Worker"
    "Web Worker" --> "高度图输出"
    "高度图输出" --> "地形网格"
    "属性面板" --> "Zustand 状态管理"
    "地形网格" --> "粒子系统"
```

## 2. 技术说明

- **前端框架**：React 18 + TypeScript + Vite
- **样式方案**：Tailwind CSS 3
- **状态管理**：Zustand（管理节点图状态、地形参数、模拟状态）
- **3D 渲染**：Three.js + @react-three/fiber + @react-three/drei + @react-three/postprocessing
- **节点编辑器**：React Flow（@xyflow/react）— 提供拖拽、连线、缩放画布
- **地形计算**：Web Workers + simplex-noise 库（浏览器内高性能噪声生成）
- **粒子系统**：Three.js Points + 自定义 ShaderMaterial
- **初始化工具**：vite-init (react-ts 模板)

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| / | 编辑器主页面，包含节点面板、3D 视口、属性面板和交通模拟 |

本项目为单页应用，所有功能集中在编辑器主页面。

## 4. 核心数据结构

### 4.1 节点类型定义

```typescript
type NodeType = 'noise' | 'mountain' | 'river' | 'erosion' | 'output' | 'blend' | 'plateau'

interface TerrainNode {
  id: string
  type: NodeType
  position: { x: number; y: number }
  data: NodeData
}

interface NodeData {
  label: string
  params: Record<string, number | string | boolean>
}
```

### 4.2 节点参数定义

| 节点类型 | 参数 | 类型 | 默认值 | 说明 |
|----------|------|------|--------|------|
| noise | frequency | number | 0.02 | 噪声频率 |
| noise | octaves | number | 4 | 噪声叠加层数 |
| noise | lacunarity | number | 2.0 | 频率倍增系数 |
| noise | persistence | number | 0.5 | 振幅衰减系数 |
| noise | seed | number | 42 | 随机种子 |
| mountain | height | number | 1.0 | 山脉高度系数 |
| mountain | ridge | number | 0.5 | 山脊锐度 |
| river | depth | number | 0.3 | 河流切割深度 |
| river | width | number | 0.1 | 河流宽度 |
| erosion | iterations | number | 100 | 侵蚀迭代次数 |
| erosion | erosionRate | number | 0.01 | 侵蚀速率 |
| blend | factor | number | 0.5 | 混合因子 |
| plateau | level | number | 0.5 | 高原高度 |
| output | resolution | number | 256 | 输出分辨率 |

### 4.3 状态管理结构

```typescript
interface EditorState {
  nodes: TerrainNode[]
  edges: Edge[]
  selectedNodeId: string | null
  heightmap: Float32Array | null
  resolution: number
  simulationRunning: boolean
  vehicleDensity: number
  vehicleSpeed: number

  addNode: (type: NodeType, position: XYPosition) => void
  removeNode: (id: string) => void
  updateNodeParams: (id: string, params: Record<string, number>) => void
  setSelectedNode: (id: string | null) => void
  setHeightmap: (data: Float32Array) => void
  setSimulationRunning: (running: boolean) => void
  setVehicleDensity: (density: number) => void
  setVehicleSpeed: (speed: number) => void
  computeTerrain: () => void
}
```

## 5. 计算管线

```mermaid
flowchart LR
    "节点图" --> "拓扑排序"
    "拓扑排序" --> "执行序列"
    "执行序列 --> "逐节点计算"
    "逐节点计算" --> "噪声层"
    "逐节点计算" --> "变换层"
    "逐节点计算" --> "合成层"
    "噪声层" --> "高度图缓冲"
    "变换层" --> "高度图缓冲"
    "合成层" --> "高度图缓冲"
    "高度图缓冲" --> "Float32Array"
    "Float32Array" --> "Three.js Displacement"
```

### 5.1 执行流程

1. 用户修改节点图 → 触发 `computeTerrain()`
2. 对节点图进行拓扑排序，确定计算顺序
3. 每个 Web Worker 按序执行节点：
   - **noise 节点**：生成基础 simplex noise 高度图
   - **mountain 节点**：对输入高度图应用山脉变换（指数缩放 + 山脊效果）
   - **river 节点**：在高度图上切割河流通道
   - **erosion 节点**：模拟热力侵蚀或水力侵蚀
   - **blend 节点**：混合两个输入高度图
   - **plateau 节点**：应用高原平坦化
   - **output 节点**：输出最终高度图
4. 高度图数据传回主线程
5. Three.js 更新地形网格顶点位移

## 6. 交通粒子系统

- 在地形表面生成道路路径（基于高度图的等高线和低洼区域）
- 使用 Three.js `Points` + 自定义 `ShaderMaterial` 渲染粒子
- 每个粒子沿路径移动，带有尾迹效果
- 粒子数可调（0-1000），速度可调
- 粒子颜色渐变：远处偏暗、近处偏亮，营造深度感

## 7. 性能优化策略

- **高度图计算**：Web Worker 避免阻塞主线程，参数变化时 debounce 200ms
- **地形网格**：LOD 策略，远处降低面数；使用 BufferGeometry 复用
- **粒子渲染**：GPU 端 Shader 计算粒子位置，减少 CPU-GPU 数据传输
- **贴图**：使用压缩纹理格式，地形色贴图分辨率最高 2048×2048
- **渲染**：FXAA 抗锯齿，按需开启 SSAO，requestAnimationFrame 驱动
