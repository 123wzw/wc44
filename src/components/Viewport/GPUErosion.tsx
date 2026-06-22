import { useRef, useMemo, useEffect } from 'react'
import { useThree, useFrame } from '@react-three/fiber'
import * as THREE from 'three'

export interface ErosionParams {
  iterations: number
  erosionRate: number
  depositionRate: number
  evaporationRate: number
  waterVolume: number
  gravity: number
}

export interface GPUErosionHandle {
  erode: (
    heightmap: Float32Array,
    resolution: number,
    params: ErosionParams,
    onProgress?: (progress: number) => void
  ) => Promise<Float32Array>
}

interface GPUErosionProps {
  onReady?: (handle: GPUErosionHandle) => void
}

const COPY_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`

const COPY_FRAGMENT_SHADER = `
  uniform sampler2D uSource;
  varying vec2 vUv;
  void main() {
    float h = texture2D(uSource, vUv).r;
    gl_FragColor = vec4(h, 0.0, 0.0, 1.0);
  }
`

const EROSION_COMPUTE_SHADER = `
  uniform sampler2D uHeightmap;
  uniform sampler2D uWater;
  uniform sampler2D uSediment;
  uniform float uResolution;
  uniform float uDeltaTime;
  uniform float uGravity;
  uniform float uErosionRate;
  uniform float uDepositionRate;
  uniform float uEvaporationRate;
  uniform float uWaterVolume;
  uniform float uTime;
  uniform float uRainStrength;

  varying vec2 vUv;

  float getHeight(vec2 uv) {
    return texture2D(uHeightmap, uv).r;
  }

  float getWater(vec2 uv) {
    return texture2D(uWater, uv).r;
  }

  float getSediment(vec2 uv) {
    return texture2D(uSediment, uv).r;
  }

  vec3 getNormal(vec2 uv) {
    float texel = 1.0 / uResolution;
    float hL = getHeight(uv + vec2(-texel, 0.0));
    float hR = getHeight(uv + vec2(texel, 0.0));
    float hD = getHeight(uv + vec2(0.0, -texel));
    float hU = getHeight(uv + vec2(0.0, texel));
    vec3 n = normalize(vec3(hL - hR, 2.0 * texel, hD - hU));
    return n;
  }

  void main() {
    vec2 uv = vUv;
    float texel = 1.0 / uResolution;

    float currentHeight = getHeight(uv);
    float currentWater = getWater(uv);
    float currentSediment = getSediment(uv);

    float newWater = currentWater;
    float newHeight = currentHeight;
    float newSediment = currentSediment;

    float rain = uRainStrength * (0.7 + 0.3 * fract(sin(dot(uv * 1000.0 + uTime * 0.001, vec2(12.9898, 78.233))) * 43758.5453));
    newWater += rain * uDeltaTime * uWaterVolume;

    vec3 normal = getNormal(uv);
    vec2 flowDir = normalize(normal.xz + vec2(0.0001));
    float slope = 1.0 - normal.y;

    float totalHeight = currentHeight + currentWater;

    vec2 neighborUVs[4];
    neighborUVs[0] = uv + vec2(-texel, 0.0);
    neighborUVs[1] = uv + vec2(texel, 0.0);
    neighborUVs[2] = uv + vec2(0.0, -texel);
    neighborUVs[3] = uv + vec2(0.0, texel);

    float flowAmount = 0.0;
    float totalInflow = 0.0;
    float totalOutflowSediment = 0.0;

    for (int i = 0; i < 4; i++) {
      vec2 nuv = clamp(neighborUVs[i], texel, 1.0 - texel);
      float nHeight = getHeight(nuv);
      float nWater = getWater(nuv);
      float nTotal = nHeight + nWater;
      float diff = totalHeight - nTotal;

      if (diff > 0.0) {
        float outFlow = min(newWater, diff * 0.25 * uDeltaTime * uGravity);
        flowAmount += outFlow;

        float sedimentTransport = outFlow * slope * uErosionRate;
        totalOutflowSediment += sedimentTransport;
        newHeight -= sedimentTransport * 0.25;
      } else if (diff < 0.0) {
        float inFlow = min(nWater, -diff * 0.25 * uDeltaTime * uGravity);
        totalInflow += inFlow;
        float nSed = getSediment(nuv);
        float depositFromInflow = inFlow * nSed * uDepositionRate * 0.25;
        newHeight += depositFromInflow;
        newSediment -= depositFromInflow * 0.5;
      }
    }

    newWater = max(0.0, newWater - flowAmount + totalInflow * 0.25);

    float eroded = slope * newWater * uErosionRate * uDeltaTime;
    newHeight -= eroded;
    newSediment += eroded;

    float capacity = newWater * slope * 8.0 + 0.001;
    if (newSediment > capacity) {
      float excess = (newSediment - capacity) * uDepositionRate;
      newHeight += excess * uDeltaTime;
      newSediment -= excess * uDeltaTime;
    }

    newWater *= (1.0 - uEvaporationRate * uDeltaTime);
    newWater = max(0.0, newWater);

    newSediment = max(0.0, min(1.0, newSediment));
    newHeight = max(0.0, min(1.0, newHeight));

    if (uv.x < texel * 1.5 || uv.x > 1.0 - texel * 1.5 || uv.y < texel * 1.5 || uv.y > 1.0 - texel * 1.5) {
      newHeight = currentHeight;
    }

    gl_FragColor = vec4(newHeight, newWater, newSediment, 1.0);
  }
`

export default function GPUErosion({ onReady }: GPUErosionProps) {
  const { gl } = useThree()
  const sceneRef = useRef(new THREE.Scene())
  const cameraRef = useRef(new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1))
  const readyRef = useRef(false)

  const materials = useMemo(() => {
    const copyMat = new THREE.ShaderMaterial({
      vertexShader: COPY_VERTEX_SHADER,
      fragmentShader: COPY_FRAGMENT_SHADER,
      uniforms: {
        uSource: { value: null as THREE.Texture | null },
      },
      depthTest: false,
      depthWrite: false,
    })

    const erosionMat = new THREE.ShaderMaterial({
      vertexShader: COPY_VERTEX_SHADER,
      fragmentShader: EROSION_COMPUTE_SHADER,
      uniforms: {
        uHeightmap: { value: null as THREE.Texture | null },
        uWater: { value: null as THREE.Texture | null },
        uSediment: { value: null as THREE.Texture | null },
        uResolution: { value: 256.0 },
        uDeltaTime: { value: 0.5 },
        uGravity: { value: 1.0 },
        uErosionRate: { value: 0.02 },
        uDepositionRate: { value: 0.3 },
        uEvaporationRate: { value: 0.01 },
        uWaterVolume: { value: 1.0 },
        uTime: { value: 0.0 },
        uRainStrength: { value: 0.3 },
      },
      depthTest: false,
      depthWrite: false,
    })

    return { copyMat, erosionMat }
  }, [])

  const quadMesh = useMemo(() => {
    const geo = new THREE.PlaneGeometry(2, 2)
    const mesh = new THREE.Mesh(geo, materials.copyMat)
    sceneRef.current.add(mesh)
    return mesh
  }, [materials])

  useEffect(() => {
    if (!onReady || readyRef.current) return
    readyRef.current = true

    const handle: GPUErosionHandle = {
      erode: async (
        heightmap: Float32Array,
        resolution: number,
        params: ErosionParams,
        onProgress?: (progress: number) => void
      ): Promise<Float32Array> => {
        return new Promise((resolve) => {
          const size = resolution

          const heightData = new Float32Array(size * size * 4)
          const waterData = new Float32Array(size * size * 4)
          const sedimentData = new Float32Array(size * size * 4)

          for (let i = 0; i < size * size; i++) {
            heightData[i * 4] = heightmap[i]
            heightData[i * 4 + 1] = 0
            heightData[i * 4 + 2] = 0
            heightData[i * 4 + 3] = 1

            waterData[i * 4] = 0
            waterData[i * 4 + 1] = 0
            waterData[i * 4 + 2] = 0
            waterData[i * 4 + 3] = 1

            sedimentData[i * 4] = 0
            sedimentData[i * 4 + 1] = 0
            sedimentData[i * 4 + 2] = 0
            sedimentData[i * 4 + 3] = 1
          }

          const heightTex = new THREE.DataTexture(
            heightData, size, size,
            THREE.RGBAFormat,
            THREE.FloatType
          )
          heightTex.minFilter = THREE.LinearFilter
          heightTex.magFilter = THREE.LinearFilter
          heightTex.wrapS = THREE.ClampToEdgeWrapping
          heightTex.wrapT = THREE.ClampToEdgeWrapping
          heightTex.needsUpdate = true

          const waterTex = new THREE.DataTexture(
            waterData, size, size,
            THREE.RGBAFormat,
            THREE.FloatType
          )
          waterTex.minFilter = THREE.LinearFilter
          waterTex.magFilter = THREE.LinearFilter
          waterTex.needsUpdate = true

          const sedimentTex = new THREE.DataTexture(
            sedimentData, size, size,
            THREE.RGBAFormat,
            THREE.FloatType
          )
          sedimentTex.minFilter = THREE.LinearFilter
          sedimentTex.magFilter = THREE.LinearFilter
          sedimentTex.needsUpdate = true

          const rtParams = {
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
            format: THREE.RGBAFormat,
            type: THREE.FloatType,
            depthBuffer: false,
            stencilBuffer: false,
          }

          const rtPing = new THREE.WebGLRenderTarget(size, size, rtParams)
          const rtPong = new THREE.WebGLRenderTarget(size, size, rtParams)

          gl.setRenderTarget(rtPing)
          materials.copyMat.uniforms.uSource.value = heightTex
          quadMesh.material = materials.copyMat
          gl.render(sceneRef.current, cameraRef.current)

          const iterations = Math.min(params.iterations, 500)
          const iterationsPerFrame = Math.max(1, Math.floor(iterations / 50))

          let currentIteration = 0
          let readRT = rtPing
          let writeRT = rtPong

          const doIteration = () => {
            const itersThisBatch = Math.min(iterationsPerFrame, iterations - currentIteration)

            for (let i = 0; i < itersThisBatch; i++) {
              materials.erosionMat.uniforms.uHeightmap.value = readRT.texture
              materials.erosionMat.uniforms.uWater.value = waterTex
              materials.erosionMat.uniforms.uSediment.value = sedimentTex
              materials.erosionMat.uniforms.uResolution.value = size
              materials.erosionMat.uniforms.uDeltaTime.value = 0.5
              materials.erosionMat.uniforms.uGravity.value = params.gravity
              materials.erosionMat.uniforms.uErosionRate.value = params.erosionRate
              materials.erosionMat.uniforms.uDepositionRate.value = params.depositionRate
              materials.erosionMat.uniforms.uEvaporationRate.value = params.evaporationRate
              materials.erosionMat.uniforms.uWaterVolume.value = params.waterVolume
              materials.erosionMat.uniforms.uTime.value = performance.now() + i * 17

              quadMesh.material = materials.erosionMat
              gl.setRenderTarget(writeRT)
              gl.render(sceneRef.current, cameraRef.current)

              const tmp = readRT
              readRT = writeRT
              writeRT = tmp

              currentIteration++
            }

            gl.readRenderTargetPixels(readRT, 0, 0, size, size, waterData)
            for (let px = 0; px < size * size; px++) {
              waterData[px * 4] = waterData[px * 4 + 1]
              waterData[px * 4 + 1] = 0
              waterData[px * 4 + 2] = 0
            }
            waterTex.needsUpdate = true

            gl.readRenderTargetPixels(readRT, 0, 0, size, size, sedimentData)
            for (let px = 0; px < size * size; px++) {
              sedimentData[px * 4] = sedimentData[px * 4 + 2]
              sedimentData[px * 4 + 1] = 0
              sedimentData[px * 4 + 2] = 0
            }
            sedimentTex.needsUpdate = true

            if (onProgress) {
              onProgress(currentIteration / iterations)
            }

            if (currentIteration < iterations) {
              requestAnimationFrame(doIteration)
            } else {
              const resultBuffer = new Float32Array(size * size * 4)
              gl.readRenderTargetPixels(readRT, 0, 0, size, size, resultBuffer)

              const result = new Float32Array(size * size)
              for (let i = 0; i < size * size; i++) {
                result[i] = resultBuffer[i * 4]
              }

              heightTex.dispose()
              waterTex.dispose()
              sedimentTex.dispose()
              rtPing.dispose()
              rtPong.dispose()

              gl.setRenderTarget(null)

              resolve(result)
            }
          }

          requestAnimationFrame(doIteration)
        })
      },
    }

    onReady(handle)
  }, [onReady, gl, materials, quadMesh])

  useFrame(() => {})

  return null
}
