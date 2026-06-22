import { useRef, useMemo, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

interface TerrainMeshProps {
  heightmap: Float32Array | null
  resolution: number
  wireframe: boolean
}

const TERRAIN_SIZE = 10
const HEIGHT_SCALE = 2.0

const COLOR_BANDS: [number, number, THREE.Color, THREE.Color][] = [
  [0.0, 0.2, new THREE.Color(0x1a3a5c), new THREE.Color(0x1a5a7c)],
  [0.2, 0.3, new THREE.Color(0xc2b280), new THREE.Color(0xd4c590)],
  [0.3, 0.5, new THREE.Color(0x4a8c3f), new THREE.Color(0x5ca04f)],
  [0.5, 0.65, new THREE.Color(0x3a7a2f), new THREE.Color(0x4a8c3f)],
  [0.65, 0.8, new THREE.Color(0x2d5a27), new THREE.Color(0x3a6a30)],
  [0.8, 0.9, new THREE.Color(0x808080), new THREE.Color(0x999999)],
  [0.9, 1.0, new THREE.Color(0xcccccc), new THREE.Color(0xffffff)],
]

const _tempColor = new THREE.Color()

function getColorForHeight(h: number, target: THREE.Color): THREE.Color {
  const clamped = Math.max(0, Math.min(1, h))
  for (let i = 0; i < COLOR_BANDS.length; i++) {
    const [low, high, colLow, colHigh] = COLOR_BANDS[i]
    if (clamped >= low && clamped <= high) {
      const t = high === low ? 0 : (clamped - low) / (high - low)
      target.copy(colLow).lerp(colHigh, t)
      return target
    }
  }
  target.set(0xffffff)
  return target
}

function buildGeometry(
  resolution: number,
  heightmap: Float32Array | null
): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, resolution - 1, resolution - 1)
  const posAttr = geo.attributes.position

  const vertexCount = posAttr.count
  const colors = new Float32Array(vertexCount * 3)

  for (let i = 0; i < vertexCount; i++) {
    const x = posAttr.getX(i)
    const y = posAttr.getY(i)

    const px = Math.floor(((x / TERRAIN_SIZE) + 0.5) * (resolution - 1))
    const py = Math.floor(((y / TERRAIN_SIZE) + 0.5) * (resolution - 1))

    const cx = Math.max(0, Math.min(resolution - 1, px))
    const cy = Math.max(0, Math.min(resolution - 1, py))
    const hmapIdx = cy * resolution + cx

    const h = heightmap ? heightmap[hmapIdx] ?? 0 : 0
    posAttr.setZ(i, h * HEIGHT_SCALE)

    getColorForHeight(h, _tempColor)
    colors[i * 3] = _tempColor.r
    colors[i * 3 + 1] = _tempColor.g
    colors[i * 3 + 2] = _tempColor.b
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  posAttr.needsUpdate = true
  geo.computeVertexNormals()

  return geo
}

export default function TerrainMesh({ heightmap, resolution, wireframe }: TerrainMeshProps) {
  const meshRef = useRef<THREE.Mesh>(null)
  const geoRef = useRef<THREE.PlaneGeometry | null>(null)
  const heightmapRef = useRef<Float32Array | null>(heightmap)
  const resolutionRef = useRef(resolution)
  const frameTempColor = useRef(new THREE.Color())

  useEffect(() => {
    heightmapRef.current = heightmap
  }, [heightmap])

  useEffect(() => {
    resolutionRef.current = resolution
  }, [resolution])

  const geometry = useMemo(() => {
    if (!heightmap) return null
    const geo = buildGeometry(resolution, heightmap)
    geoRef.current = geo
    return geo
  }, [heightmap, resolution])

  useFrame(() => {
    if (!meshRef.current || !geoRef.current || !heightmapRef.current) return

    const geo = geoRef.current
    const hmap = heightmapRef.current
    const res = resolutionRef.current
    const posAttr = geo.attributes.position
    const colorAttr = geo.attributes.color
    const vertexCount = posAttr.count
    const tc = frameTempColor.current
    let changed = false

    for (let i = 0; i < vertexCount; i++) {
      const x = posAttr.getX(i)
      const y = posAttr.getY(i)

      const px = Math.floor(((x / TERRAIN_SIZE) + 0.5) * (res - 1))
      const py = Math.floor(((y / TERRAIN_SIZE) + 0.5) * (res - 1))

      const cx = Math.max(0, Math.min(res - 1, px))
      const cy = Math.max(0, Math.min(res - 1, py))
      const hmapIdx = cy * res + cx

      const h = hmap[hmapIdx] ?? 0
      const currentZ = posAttr.getZ(i)
      const targetZ = h * HEIGHT_SCALE

      if (Math.abs(currentZ - targetZ) > 0.001) {
        posAttr.setZ(i, targetZ)
        changed = true
      }

      if (changed && colorAttr) {
        getColorForHeight(h, tc)
        colorAttr.setXYZ(i, tc.r, tc.g, tc.b)
      }
    }

    if (changed) {
      posAttr.needsUpdate = true
      if (colorAttr) colorAttr.needsUpdate = true
      geo.computeVertexNormals()
    }
  })

  if (!heightmap || !geometry) return null

  return (
    <mesh ref={meshRef} geometry={geometry} rotation={[-Math.PI / 2, 0, 0]}>
      <meshStandardMaterial vertexColors wireframe={wireframe} />
    </mesh>
  )
}
