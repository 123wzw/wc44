import { useRef, useMemo, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

interface TrafficParticlesProps {
  heightmap: Float32Array | null
  resolution: number
  running: boolean
  density: number
  speed: number
}

const TERRAIN_SIZE = 10
const HEIGHT_SCALE = 2.0
const VEHICLE_HEIGHT_OFFSET = 0.08
const HEIGHT_SMOOTHING = 0.3
const MAX_HEIGHT_CHANGE = 0.05

const vertexShader = `
  attribute float aSize;
  varying float vSize;
  void main() {
    vSize = aSize;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (200.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const fragmentShader = `
  varying float vSize;
  void main() {
    vec2 center = gl_PointCoord - vec2(0.5);
    float dist = length(center);
    if (dist > 0.5) discard;
    float softEdge = 1.0 - smoothstep(0.3, 0.5, dist);
    vec3 coreColor = vec3(1.0, 1.0, 1.0);
    vec3 outerColor = vec3(1.0, 0.533, 0.0);
    float t = smoothstep(0.0, 0.4, dist);
    vec3 color = mix(coreColor, outerColor, t);
    gl_FragColor = vec4(color, softEdge * 0.85);
  }
`

interface ParticleData {
  x: number
  z: number
  dirX: number
  dirZ: number
  lastHeight: number
}

function sampleHeightmap(
  px: number,
  pz: number,
  heightmap: Float32Array,
  resolution: number
): number {
  const cx = Math.max(0, Math.min(resolution - 1, px))
  const cz = Math.max(0, Math.min(resolution - 1, pz))
  return heightmap[cz * resolution + cx] ?? 0
}

function getTerrainHeightBilinear(
  x: number,
  z: number,
  heightmap: Float32Array,
  resolution: number
): number {
  const nx = (x / TERRAIN_SIZE) + 0.5
  const nz = (z / TERRAIN_SIZE) + 0.5

  const fx = nx * (resolution - 1)
  const fz = nz * (resolution - 1)

  const px0 = Math.floor(fx)
  const pz0 = Math.floor(fz)
  const px1 = px0 + 1
  const pz1 = pz0 + 1

  const tx = fx - px0
  const tz = fz - pz0

  const h00 = sampleHeightmap(px0, pz0, heightmap, resolution)
  const h10 = sampleHeightmap(px1, pz0, heightmap, resolution)
  const h01 = sampleHeightmap(px0, pz1, heightmap, resolution)
  const h11 = sampleHeightmap(px1, pz1, heightmap, resolution)

  const h0 = h00 * (1 - tx) + h10 * tx
  const h1 = h01 * (1 - tx) + h11 * tx
  const h = h0 * (1 - tz) + h1 * tz

  return Math.max(0, Math.min(1, h))
}

function computeGradientBilinear(
  x: number,
  z: number,
  heightmap: Float32Array,
  resolution: number
): { gradX: number; gradZ: number; magnitude: number } {
  const delta = TERRAIN_SIZE / resolution
  const hL = getTerrainHeightBilinear(x - delta, z, heightmap, resolution)
  const hR = getTerrainHeightBilinear(x + delta, z, heightmap, resolution)
  const hU = getTerrainHeightBilinear(x, z - delta, heightmap, resolution)
  const hD = getTerrainHeightBilinear(x, z + delta, heightmap, resolution)

  const gradX = (hR - hL) / (2 * delta)
  const gradZ = (hD - hU) / (2 * delta)
  const magnitude = Math.sqrt(gradX * gradX + gradZ * gradZ)

  return { gradX, gradZ, magnitude }
}

function isRoadArea(
  x: number,
  z: number,
  heightmap: Float32Array,
  resolution: number
): boolean {
  const h = getTerrainHeightBilinear(x, z, heightmap, resolution)
  if (h < 0.2 || h > 0.65) return false

  const { magnitude } = computeGradientBilinear(x, z, heightmap, resolution)
  return magnitude < 0.12
}

function projectToSurface(
  x: number,
  z: number,
  heightmap: Float32Array,
  resolution: number
): { x: number; z: number } {
  const { gradX, gradZ } = computeGradientBilinear(x, z, heightmap, resolution)
  const gradMag = Math.sqrt(gradX * gradX + gradZ * gradZ)
  if (gradMag < 0.001) return { x, z }

  const perpX = -gradZ / gradMag
  const perpZ = gradX / gradMag

  return {
    x: x + perpX * 0.001,
    z: z + perpZ * 0.001,
  }
}

function findRoadPositions(
  heightmap: Float32Array,
  resolution: number,
  count: number
): ParticleData[] {
  const particles: ParticleData[] = []
  const halfSize = TERRAIN_SIZE / 2
  let attempts = 0
  const maxAttempts = count * 50

  while (particles.length < count && attempts < maxAttempts) {
    attempts++
    const x = (Math.random() - 0.5) * TERRAIN_SIZE * 0.9
    const z = (Math.random() - 0.5) * TERRAIN_SIZE * 0.9

    if (isRoadArea(x, z, heightmap, resolution)) {
      const projected = projectToSurface(x, z, heightmap, resolution)
      const h = getTerrainHeightBilinear(projected.x, projected.z, heightmap, resolution)
      const { gradX, gradZ } = computeGradientBilinear(projected.x, projected.z, heightmap, resolution)
      const gradMag = Math.sqrt(gradX * gradX + gradZ * gradZ)

      let dirX: number, dirZ: number
      if (gradMag > 0.001) {
        const tangentX = -gradZ / gradMag
        const tangentZ = gradX / gradMag
        const reverse = Math.random() > 0.5 ? -1 : 1
        dirX = tangentX * reverse
        dirZ = tangentZ * reverse
      } else {
        const angle = Math.random() * Math.PI * 2
        dirX = Math.cos(angle)
        dirZ = Math.sin(angle)
      }

      particles.push({
        x: projected.x,
        z: projected.z,
        dirX,
        dirZ,
        lastHeight: h,
      })
    }
  }

  while (particles.length < count) {
    const x = (Math.random() - 0.5) * TERRAIN_SIZE * 0.9
    const z = (Math.random() - 0.5) * TERRAIN_SIZE * 0.9
    const h = getTerrainHeightBilinear(x, z, heightmap, resolution)
    const angle = Math.random() * Math.PI * 2
    particles.push({
      x,
      z,
      dirX: Math.cos(angle),
      dirZ: Math.sin(angle),
      lastHeight: h,
    })
  }

  return particles
}

export default function TrafficParticles({
  heightmap,
  resolution,
  running,
  density,
  speed,
}: TrafficParticlesProps) {
  const pointsRef = useRef<THREE.Points>(null)
  const particlesRef = useRef<ParticleData[]>([])
  const densityRef = useRef(density)
  const speedRef = useRef(speed)
  const heightmapRef = useRef<Float32Array | null>(heightmap)
  const resolutionRef = useRef(resolution)

  useEffect(() => {
    densityRef.current = density
  }, [density])

  useEffect(() => {
    speedRef.current = speed
  }, [speed])

  useEffect(() => {
    heightmapRef.current = heightmap
  }, [heightmap])

  useEffect(() => {
    resolutionRef.current = resolution
  }, [resolution])

  useEffect(() => {
    if (!heightmap) return
    const count = Math.max(0, Math.min(1000, density))
    particlesRef.current = findRoadPositions(heightmap, resolution, count)
  }, [heightmap, resolution, density])

  const { geometry, material } = useMemo(() => {
    const maxCount = 1000
    const positions = new Float32Array(maxCount * 3)
    const sizes = new Float32Array(maxCount)

    for (let i = 0; i < maxCount; i++) {
      positions[i * 3] = 0
      positions[i * 3 + 1] = -100
      positions[i * 3 + 2] = 0
      sizes[i] = 1.2 + Math.random() * 1.0
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))

    const mat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })

    return { geometry: geo, material: mat }
  }, [])

  useFrame((_, delta) => {
    if (!pointsRef.current || !heightmapRef.current || !running) return

    const hmap = heightmapRef.current
    const res = resolutionRef.current
    const particles = particlesRef.current
    const spd = speedRef.current
    const posAttr = geometry.attributes.position as THREE.BufferAttribute
    const halfSize = TERRAIN_SIZE / 2
    const moveSpeed = spd * 1.2 * delta
    const clampedDelta = Math.min(delta, 0.05)

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i]

      let nextX = p.x + p.dirX * moveSpeed
      let nextZ = p.z + p.dirZ * moveSpeed

      if (nextX > halfSize * 0.95 || nextX < -halfSize * 0.95 ||
          nextZ > halfSize * 0.95 || nextZ < -halfSize * 0.95) {
        nextX = (Math.random() - 0.5) * TERRAIN_SIZE * 0.9
        nextZ = (Math.random() - 0.5) * TERRAIN_SIZE * 0.9
        const h = getTerrainHeightBilinear(nextX, nextZ, hmap, res)
        p.lastHeight = h
        const { gradX, gradZ } = computeGradientBilinear(nextX, nextZ, hmap, res)
        const gradMag = Math.sqrt(gradX * gradX + gradZ * gradZ)
        if (gradMag > 0.001) {
          const tangentX = -gradZ / gradMag
          const tangentZ = gradX / gradMag
          const reverse = Math.random() > 0.5 ? -1 : 1
          p.dirX = tangentX * reverse
          p.dirZ = tangentZ * reverse
        } else {
          const angle = Math.random() * Math.PI * 2
          p.dirX = Math.cos(angle)
          p.dirZ = Math.sin(angle)
        }
      }

      const targetHeight = getTerrainHeightBilinear(nextX, nextZ, hmap, res)
      let currentHeight = p.lastHeight

      const heightDiff = targetHeight - currentHeight
      const maxStep = MAX_HEIGHT_CHANGE + clampedDelta * 2.0
      const smoothedDiff = Math.max(-maxStep, Math.min(maxStep, heightDiff))
      currentHeight += smoothedDiff * (1 - Math.pow(1 - HEIGHT_SMOOTHING, clampedDelta * 60))

      currentHeight = Math.max(0, Math.min(1, currentHeight))

      p.x = nextX
      p.z = nextZ
      p.lastHeight = currentHeight

      const { gradX, gradZ, magnitude } = computeGradientBilinear(p.x, p.z, hmap, res)
      if (magnitude > 0.001) {
        const tangentX = -gradZ / magnitude
        const tangentZ = gradX / magnitude
        const dot = p.dirX * tangentX + p.dirZ * tangentZ
        const alignStrength = Math.min(1.0, clampedDelta * 8.0)
        p.dirX = p.dirX * (1 - alignStrength) + tangentX * Math.sign(dot || 1) * alignStrength
        p.dirZ = p.dirZ * (1 - alignStrength) + tangentZ * Math.sign(dot || 1) * alignStrength
        const dirLen = Math.sqrt(p.dirX * p.dirX + p.dirZ * p.dirZ)
        if (dirLen > 0) {
          p.dirX /= dirLen
          p.dirZ /= dirLen
        }
      }

      const displayY = currentHeight * HEIGHT_SCALE + VEHICLE_HEIGHT_OFFSET
      posAttr.setXYZ(i, p.x, displayY, p.z)
    }

    for (let i = particles.length; i < posAttr.count; i++) {
      posAttr.setXYZ(i, 0, -100, 0)
    }

    posAttr.needsUpdate = true
  })

  if (!heightmap || !running) return null

  return <points ref={pointsRef} geometry={geometry} material={material} />
}
