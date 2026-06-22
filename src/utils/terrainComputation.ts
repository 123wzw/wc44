import { createNoise2D } from 'simplex-noise'
import type { NodeType } from '@/types/terrain'

export function generateNoise(
  resolution: number,
  params: {
    frequency: number
    octaves: number
    lacunarity: number
    persistence: number
    seed: number
  }
): Float32Array {
  let s = params.seed
  const seededRandom = () => {
    s = (s * 16807 + 0) % 2147483647
    return (s - 1) / 2147483646
  }
  const noise2D = createNoise2D(seededRandom)

  const data = new Float32Array(resolution * resolution)
  for (let y = 0; y < resolution; y++) {
    for (let x = 0; x < resolution; x++) {
      let amplitude = 1
      let frequency = params.frequency
      let value = 0
      let maxAmplitude = 0

      for (let o = 0; o < params.octaves; o++) {
        const nx = x * frequency
        const ny = y * frequency
        value += noise2D(nx, ny) * amplitude
        maxAmplitude += amplitude
        amplitude *= params.persistence
        frequency *= params.lacunarity
      }

      data[y * resolution + x] = (value / maxAmplitude + 1) * 0.5
    }
  }

  return data
}

export function applyMountain(
  input: Float32Array,
  resolution: number,
  params: { height: number; ridge: number }
): Float32Array {
  const output = new Float32Array(resolution * resolution)
  for (let i = 0; i < input.length; i++) {
    let h = input[i]
    if (params.ridge > 0) {
      h = 1.0 - Math.abs(h * 2 - 1)
      h = Math.pow(h, 1.0 + params.ridge)
    }
    output[i] = h * params.height
  }
  return output
}

export function applyRiver(
  input: Float32Array,
  resolution: number,
  params: { depth: number; width: number },
  riverMap: Float32Array | null
): Float32Array {
  if (!riverMap) return input
  const output = new Float32Array(input)
  for (let i = 0; i < input.length; i++) {
    const riverValue = riverMap[i]
    if (riverValue < params.width) {
      const factor = 1.0 - riverValue / params.width
      output[i] -= params.depth * factor * factor
    }
  }
  return output
}

export function applyErosion(
  input: Float32Array,
  resolution: number,
  params: { iterations: number; erosionRate: number }
): Float32Array {
  const output = new Float32Array(input)

  for (let iter = 0; iter < params.iterations; iter++) {
    const temp = new Float32Array(output)
    for (let y = 1; y < resolution - 1; y++) {
      for (let x = 1; x < resolution - 1; x++) {
        const idx = y * resolution + x
        const current = output[idx]
        const neighbors = [
          output[(y - 1) * resolution + x],
          output[(y + 1) * resolution + x],
          output[y * resolution + (x - 1)],
          output[y * resolution + (x + 1)],
        ]
        const avg = neighbors.reduce((a, b) => a + b, 0) / 4
        const diff = current - avg
        if (diff > 0) {
          temp[idx] -= diff * params.erosionRate
        }
      }
    }
    for (let i = 0; i < output.length; i++) {
      output[i] = temp[i]
    }
  }

  return output
}

export function applyBlend(
  input1: Float32Array,
  input2: Float32Array | null,
  resolution: number,
  params: { factor: number }
): Float32Array {
  if (!input2) return input1
  const output = new Float32Array(resolution * resolution)
  for (let i = 0; i < input1.length; i++) {
    output[i] = input1[i] * (1 - params.factor) + input2[i] * params.factor
  }
  return output
}

export function applyPlateau(
  input: Float32Array,
  resolution: number,
  params: { level: number; smoothness: number }
): Float32Array {
  const output = new Float32Array(resolution * resolution)
  for (let i = 0; i < input.length; i++) {
    const h = input[i]
    if (h > params.level - params.smoothness && h < params.level + params.smoothness) {
      output[i] = params.level
    } else if (h >= params.level + params.smoothness) {
      output[i] = params.level + (h - params.level - params.smoothness)
    } else if (h <= params.level - params.smoothness) {
      output[i] = params.level - params.smoothness + (h - (params.level - params.smoothness))
      if (output[i] > params.level - params.smoothness) {
        output[i] = params.level - params.smoothness
      }
    } else {
      output[i] = h
    }
  }
  return output
}

export function computeNode(
  type: NodeType,
  params: Record<string, number>,
  resolution: number,
  inputs: (Float32Array | null)[]
): Float32Array {
  switch (type) {
    case 'noise':
      return generateNoise(resolution, {
        frequency: params.frequency || 0.02,
        octaves: Math.round(params.octaves || 4),
        lacunarity: params.lacunarity || 2.0,
        persistence: params.persistence || 0.5,
        seed: Math.round(params.seed || 42),
      })
    case 'mountain':
      return applyMountain(inputs[0] || new Float32Array(resolution * resolution), resolution, {
        height: params.height || 1.0,
        ridge: params.ridge || 0.5,
      })
    case 'river':
      return applyRiver(
        inputs[0] || new Float32Array(resolution * resolution),
        resolution,
        { depth: params.depth || 0.3, width: params.width || 0.1 },
        inputs[1] || null
      )
    case 'erosion':
      return applyErosion(inputs[0] || new Float32Array(resolution * resolution), resolution, {
        iterations: Math.round(params.iterations || 100),
        erosionRate: params.erosionRate || 0.01,
      })
    case 'blend':
      return applyBlend(
        inputs[0] || new Float32Array(resolution * resolution),
        inputs[1] || null,
        resolution,
        { factor: params.factor || 0.5 }
      )
    case 'plateau':
      return applyPlateau(inputs[0] || new Float32Array(resolution * resolution), resolution, {
        level: params.level || 0.5,
        smoothness: params.smoothness || 0.1,
      })
    case 'output':
      return inputs[0] || new Float32Array(resolution * resolution)
    default:
      return new Float32Array(resolution * resolution)
  }
}

export function normalizeHeightmap(data: Float32Array): Float32Array {
  let min = Infinity
  let max = -Infinity
  for (let i = 0; i < data.length; i++) {
    if (data[i] < min) min = data[i]
    if (data[i] > max) max = data[i]
  }
  const range = max - min || 1
  const output = new Float32Array(data.length)
  for (let i = 0; i < data.length; i++) {
    output[i] = (data[i] - min) / range
  }
  return output
}
