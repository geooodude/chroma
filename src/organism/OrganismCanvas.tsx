import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import * as THREE from 'three'
import {
  aimPointer,
  cancelPointer,
  createPointerState,
  movePointer,
  pressPointer,
  releasePointer,
  stepPointer,
  type PointerState,
} from './pointer'
import { organismFragment, organismVertex } from './shaders'
import { visitSeed } from './seed'
import { fieldFromClient } from './camera'
import { WireframeOrganism } from './WireframeOrganism'
import { fieldMaterial } from '../journey/material'
import { audio } from '../audio/engine'

type OrganismCanvasProps = {
  seedLabel: string
}

function liveCamera() {
  return { zoom: fieldMaterial.zoom, x: fieldMaterial.camX, y: fieldMaterial.camY }
}

function OrganismMesh({
  pointer,
  seed,
  reduced,
  onReady,
}: {
  pointer: MutableRefObject<PointerState>
  seed: number
  reduced: boolean
  onReady: () => void
}) {
  const material = useRef<THREE.ShaderMaterial>(null)
  const ready = useRef(false)
  const { gl, size } = useThree()

  const uniforms = useMemo(
    () => ({
      uRes: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uEnergy: { value: 0 },
      uHold: { value: 0 },
      uRipple: { value: 0 },
      uRippleAge: { value: 0 },
      uRipplePos: { value: new THREE.Vector2(0, 0) },
      uSpeed: { value: 0 },
      uSeed: { value: seed },
      uWarp: { value: 0.55 },
      uChrome: { value: 0.78 },
      uZoom: { value: 1 },
      uCam: { value: new THREE.Vector2(0, 0) },
      uReduced: { value: reduced ? 1 : 0 },
      uTint: { value: new THREE.Vector3(0.92, 0.95, 1.05) },
      uFlow: { value: 1 },
      uTextmode: { value: 0 },
      uInvert: { value: 0 },
    }),
    [reduced, seed],
  )

  useFrame((state, delta) => {
    // purpose: idle flow, pointer dent, hold, and biome chrome/warp stay on one rAF loop.
    const mat = material.current
    if (!mat?.uniforms?.uRes) return

    const screenX = Number.isFinite(pointer.current.screenX)
      ? pointer.current.screenX
      : window.innerWidth / 2
    const screenY = Number.isFinite(pointer.current.screenY)
      ? pointer.current.screenY
      : window.innerHeight / 2
    const mapped = fieldFromClient(
      screenX,
      screenY,
      window.innerWidth,
      window.innerHeight,
      liveCamera(),
    )
    aimPointer(pointer.current, mapped.x, mapped.y)
    if (!reduced) stepPointer(pointer.current, delta)

    const buffer = gl.getDrawingBufferSize(new THREE.Vector2())
    mat.uniforms.uRes.value.set(buffer.x, buffer.y)
    mat.uniforms.uTime.value = reduced ? 8 : state.clock.elapsedTime
    mat.uniforms.uMouse.value.set(pointer.current.x, pointer.current.y)
    mat.uniforms.uEnergy.value = reduced || !fieldMaterial.entered ? 0 : pointer.current.energy * Math.min(1, Math.max(0, (performance.now() - fieldMaterial.dragReadyAt) / 900 + 1))
    mat.uniforms.uHold.value = reduced || !fieldMaterial.entered ? 0 : pointer.current.hold
    mat.uniforms.uRipple.value = reduced ? 0 : pointer.current.ripple
    mat.uniforms.uRippleAge.value = pointer.current.rippleAge
    mat.uniforms.uRipplePos.value.set(pointer.current.rippleX, pointer.current.rippleY)
    mat.uniforms.uSpeed.value = reduced ? 0 : pointer.current.speed
    mat.uniforms.uSeed.value = seed
    mat.uniforms.uReduced.value = reduced ? 1 : 0
    mat.uniforms.uChrome.value = fieldMaterial.chrome
    mat.uniforms.uWarp.value = fieldMaterial.warp + (reduced ? 0 : fieldMaterial.warpBoost)
    mat.uniforms.uZoom.value = reduced ? 1 : fieldMaterial.zoom
    mat.uniforms.uCam.value.set(reduced ? 0 : fieldMaterial.camX, reduced ? 0 : fieldMaterial.camY)
    mat.uniforms.uTint.value.set(...fieldMaterial.tint)
    mat.uniforms.uFlow.value = reduced ? 1 : fieldMaterial.flow
    mat.uniforms.uInvert.value = reduced ? 0 : fieldMaterial.invert
    const tm = mat.uniforms.uTextmode.value as number
    mat.uniforms.uTextmode.value = tm + (fieldMaterial.textmode - tm) * Math.min(1, delta * 3.2)
    if (!reduced) audio.bend(pointer.current.hold)

    const xNode = document.getElementById('readout-x')
    const yNode = document.getElementById('readout-y')
    if (xNode) xNode.textContent = String(Math.round(screenX)).padStart(4, '0')
    if (yNode) yNode.textContent = String(Math.round(screenY)).padStart(4, '0')

    if (!ready.current) {
      ready.current = true
      onReady()
    }
  })

  useEffect(() => {
    const cap = Math.min(window.devicePixelRatio || 1, 1.75)
    gl.setPixelRatio(Math.max(1, cap) * 0.68)
    gl.setSize(size.width, size.height, false)
  }, [gl, size.height, size.width])

  return (
    <mesh frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={material}
        vertexShader={organismVertex}
        fragmentShader={organismFragment}
        uniforms={uniforms}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  )
}

export function OrganismCanvas({ seedLabel }: OrganismCanvasProps) {
  const pointer = useRef<PointerState>(createPointerState())
  const seed = useMemo(() => visitSeed(), [])
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [reduced, setReduced] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      pointer.current.screenX = event.clientX
      pointer.current.screenY = event.clientY
      const xNode = document.getElementById('readout-x')
      const yNode = document.getElementById('readout-y')
      if (xNode) xNode.textContent = String(Math.round(event.clientX)).padStart(4, '0')
      if (yNode) yNode.textContent = String(Math.round(event.clientY)).padStart(4, '0')
      if (reduced || !fieldMaterial.entered || performance.now() < fieldMaterial.dragReadyAt) return
      const { x, y } = fieldFromClient(
        event.clientX,
        event.clientY,
        window.innerWidth,
        window.innerHeight,
        liveCamera(),
      )
      movePointer(pointer.current, x, y)
    }
    const onDown = (event: PointerEvent) => {
      if (reduced || !fieldMaterial.entered || performance.now() < fieldMaterial.dragReadyAt) return
      if ((event.target as HTMLElement | null)?.closest('button, a, input, label')) return
      const { x, y } = fieldFromClient(
        event.clientX,
        event.clientY,
        window.innerWidth,
        window.innerHeight,
        liveCamera(),
      )
      movePointer(pointer.current, x, y)
      pointer.current.screenX = event.clientX
      pointer.current.screenY = event.clientY
      pressPointer(pointer.current)
      audio.press()
    }
    const onUp = () => {
      if (reduced) return
      const held = pointer.current.pressed || pointer.current.hold > 0.04
      releasePointer(pointer.current)
      if (held) audio.release()
    }
    const onCancel = () => {
      cancelPointer(pointer.current)
    }
    const onVisibility = () => {
      setHidden(document.hidden)
    }
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMotion = () => {
      setReduced(motionQuery.matches)
    }

    const onRipple = () => {
      if (reduced) return
      const center = fieldFromClient(window.innerWidth / 2, window.innerHeight / 2, window.innerWidth, window.innerHeight, liveCamera())
      pointer.current.rippleX = center.x
      pointer.current.rippleY = center.y
      pointer.current.ripple = 1.25
      audio.pulse()
      pointer.current.rippleAge = 0
    }
    window.addEventListener('geo-ripple', onRipple)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('pointerleave', onCancel)
    document.addEventListener('visibilitychange', onVisibility)
    motionQuery.addEventListener('change', onMotion)
    return () => {
      window.removeEventListener('geo-ripple', onRipple)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('pointerleave', onCancel)
      document.removeEventListener('visibilitychange', onVisibility)
      motionQuery.removeEventListener('change', onMotion)
    }
  }, [reduced])

  return (
    <div className="organism" data-seed={seedLabel}>
      {!failed && (
        <Canvas
          className="organism-canvas"
          dpr={window.innerWidth <= 900 ? [1, 1.25] : [1, 1.75]}
          frameloop={hidden ? 'never' : 'always'}
          gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
          orthographic
          camera={{ position: [0, 0, 1], near: 0, far: 2 }}
          onCreated={({ gl }) => {
            gl.setClearColor('#07080b')
            const cap = Math.min(window.devicePixelRatio || 1, 1.75)
            gl.setPixelRatio(Math.max(1, cap) * 0.68)
          }}
          onError={() => setFailed(true)}
        >
          <OrganismMesh
            pointer={pointer}
            seed={seed}
            reduced={reduced}
            onReady={() => setReady(true)}
          />
        </Canvas>
      )}
      {(!ready || failed) && <WireframeOrganism />}
    </div>
  )
}
