<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue'
import * as THREE from 'three'
import { createPreviewCamera, SharedOrbitControls } from '@/lib/3d/sharedOrbitControls'
import type { ScenarioMap } from '@/stores/simulation/scenarios'
import type { SimulationPlane } from '@/lib/simulation/simulationResultPlanesUtils'
import {
  createGroundMaterial,
  createOscillatingMaterial,
  createSoilMaterial
} from '@/lib/3d/materials'
import {
  createBuildingInstancedMesh,
  createObjectsGroup,
  createSoilGeometry,
  disposeObject3D
} from '@/lib/3d/scenarioPreviewBuilders'

const props = defineProps<{
  map: ScenarioMap
  orbitControls?: SharedOrbitControls
  plane?: SimulationPlane | null
  point?: { x: number; y: number; z: number } | null
}>()

const container = ref<HTMLDivElement | null>(null)
const sceneSize = { x: 200, y: 200 }

const scene = new THREE.Scene()
const camera = createPreviewCamera()
const orbitControls = props.orbitControls ?? new SharedOrbitControls()
const mapGroup = new THREE.Group()
const ground = new THREE.Mesh(
  new THREE.BoxGeometry(sceneSize.x, 10, sceneSize.y),
  createGroundMaterial()
)
const planeMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), createOscillatingMaterial())
const pointMesh = new THREE.Mesh(
  new THREE.BoxGeometry(2, 2, 2),
  createOscillatingMaterial(0xff69b4, 0.8, 1)
)

let updateCallbacks: Array<() => void> = []
let renderer: THREE.WebGLRenderer | undefined
let resizeObserver: ResizeObserver | undefined

onMounted(() => {
  const host = container.value!
  scene.background = new THREE.Color(0xffffff)
  scene.scale.z = -1

  const light = new THREE.DirectionalLight(0xffffff, 1)
  light.position.set(10, 50, 20)
  scene.add(light, new THREE.AmbientLight(0xffffff, 0.4), createAxes())

  ground.position.y = -5.1
  planeMesh.renderOrder = 1
  pointMesh.renderOrder = 1
  scene.add(ground, mapGroup, planeMesh, pointMesh)

  renderer = new THREE.WebGLRenderer({ antialias: true })
  host.appendChild(renderer.domElement)

  resize()
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(host)

  watch(() => props.map, replaceMap, { immediate: true })
  watchEffect(updatePlane)
  watchEffect(updatePoint)
  watchEffect(updateGroundOpacity)
  renderer.setAnimationLoop(render)
})

function replaceMap(map: ScenarioMap) {
  disposeGroup(mapGroup)

  const soil = new THREE.Mesh(createSoilGeometry(sceneSize, 2, map.soil), createSoilMaterial())
  soil.rotateX(-Math.PI / 2)

  const buildings = createBuildingInstancedMesh(map.buildings, sceneSize)
  const objects = createObjectsGroup(map.objects, sceneSize)
  objects.group.position.set(-sceneSize.x / 2, 0, -sceneSize.y / 2)
  updateCallbacks = objects.updateCallbacks
  mapGroup.add(soil, buildings, objects.group)
}

function updatePlane() {
  const selection = props.plane
  planeMesh.visible = !!selection
  if (!selection) return

  const { position, rotation, size } = selection
  planeMesh.scale.set(size?.width ?? sceneSize.x, size?.height ?? sceneSize.y, 1)
  planeMesh.rotation.set(rotation.x ?? 0, rotation.y ?? 0, rotation.z ?? 0)
  planeMesh.position.set(position.x ?? 0, position.y ?? 0, position.z ?? 0)
}

function updatePoint() {
  const selection = props.point
  pointMesh.visible = !!selection
  if (!selection) return

  // Simulation Z is elevation. Three.js uses Y for height.
  const { x, y, z } = selection
  pointMesh.position.set(x - sceneSize.x / 2, z, y - sceneSize.y / 2)
}

function updateGroundOpacity() {
  const belowGround = (props.plane?.position.y ?? 0) < 0 || (props.point?.z ?? 0) < 0
  ground.material.uniforms.uOpacity.value = belowGround ? 0.5 : 1
}

function resize() {
  if (!container.value || !renderer) return
  const { clientWidth: width, clientHeight: height } = container.value
  if (!width || !height) return

  camera.aspect = width / height
  camera.updateProjectionMatrix()
  renderer.setSize(width, height)
}

// Connect during capture so OrbitControls receives the first event on the canvas.
function activateControls() {
  if (renderer) orbitControls.activate(renderer.domElement)
}

function render(time: number) {
  orbitControls.updateCamera(camera, time)
  for (const update of updateCallbacks) update()
  renderer?.render(scene, camera)
}

function disposeGroup(root: THREE.Object3D) {
  // The shared helper releases mesh, line and particle geometries and materials.
  disposeObject3D(root)
  root.traverse((object) => {
    if (object instanceof THREE.InstancedMesh) object.dispose()
    if (object instanceof THREE.Sprite) {
      object.material.map?.dispose()
      object.material.dispose()
    }
  })
  root.clear()
}

onBeforeUnmount(() => {
  renderer?.setAnimationLoop(null)
  resizeObserver?.disconnect()
  if (renderer) orbitControls.detach(renderer.domElement)
  updateCallbacks = []
  disposeGroup(scene)
  renderer?.dispose()
  renderer?.forceContextLoss()
  renderer?.domElement.remove()
})

function createArrow(arrowLength = 100, arrowWidth = 1, color = 0xff0000) {
  const arrow = new THREE.Group()

  const shaftGeometry = new THREE.CylinderGeometry(arrowWidth, arrowWidth, arrowLength, 8)
  const shaftMaterial = new THREE.MeshBasicMaterial({ color })
  const shaft = new THREE.Mesh(shaftGeometry, shaftMaterial)
  arrow.add(shaft)

  const headGeometry = new THREE.CylinderGeometry(0, arrowWidth * 2, arrowWidth * 4, 8)
  const headMaterial = new THREE.MeshBasicMaterial({ color })
  const head = new THREE.Mesh(headGeometry, headMaterial)
  head.position.y = arrowLength / 2 + arrowWidth * 2
  arrow.add(head)

  return arrow
}

function makeTextSprite(
  message: string,
  parameters: Partial<{ fontFace: string; fontSize: number; color: string }> = {}
) {
  const fontFace = parameters.fontFace || 'Arial'
  const fontSize = parameters.fontSize || 512
  const color = parameters.color || 'rgba(255, 255, 255, 1.0)'

  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not get canvas context')

  context.font = `${fontSize}px ${fontFace}`
  const textWidth = context.measureText(message).width

  canvas.width = textWidth
  canvas.height = fontSize * 1.2 // some padding
  context.clearRect(0, 0, canvas.width, canvas.height)

  // Redraw with correct size
  context.font = `${fontSize}px ${fontFace}`
  context.fillStyle = color
  context.fillText(message, 0, fontSize)

  const texture = new THREE.CanvasTexture(canvas)
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true })
  const sprite = new THREE.Sprite(material)
  sprite.renderOrder = 100

  // scale sprite so text isn't huge
  sprite.scale.set(canvas.width / 100, canvas.height / 100, 1)

  return sprite
}

function createAxis(
  length: number,
  color: number,
  label: string,
  labelsColor: string,
  graduationStep = 20,
  graduationOffset: THREE.Vector3 = new THREE.Vector3(0, 0, -5),
  scale = 1
) {
  const group = new THREE.Group()
  length *= scale

  const arrowX = createArrow(length, 1, color)
  group.add(arrowX)

  const xLabel = makeTextSprite(label, { color: labelsColor })
  xLabel.position.set(0, length / 2 + 5, 0)
  group.add(xLabel)

  for (let i = graduationStep; i * scale <= length; i += graduationStep) {
    const tick = makeTextSprite(`${i}m`, { fontSize: 256, color: labelsColor })
    tick.rotation.z = -Math.PI / 2
    tick.position.set(0, i * scale - length / 2, 0).add(graduationOffset)
    group.add(tick)
  }

  return group
}

function createAxes() {
  const axes = new THREE.Group()

  const xAxis = createAxis(sceneSize.x, 0xff0000, 'X', 'red')
  xAxis.rotation.z = -Math.PI / 2
  xAxis.position.set(0, 0, -sceneSize.y / 2)
  axes.add(xAxis)

  const yAxis = createAxis(sceneSize.y, 0x0000ff, 'Y', 'blue', 20, new THREE.Vector3(-5, 0, 0))
  yAxis.rotation.x = Math.PI / 2
  yAxis.position.set(-sceneSize.x / 2, 0, 0)
  axes.add(yAxis)

  const zHeight = 70
  const zAxis = createAxis(zHeight, 0x00ff00, 'Z', 'green', 10, new THREE.Vector3(-5, 0, -5))
  zAxis.position.set(-sceneSize.x / 2, zHeight / 2, -sceneSize.y / 2)
  axes.add(zAxis)

  const undergroundZAxis = createAxis(
    2,
    0x00ff00,
    '-Z',
    'green',
    0.5,
    new THREE.Vector3(-5, 0, 5),
    5
  )
  undergroundZAxis.rotation.x = Math.PI
  undergroundZAxis.position.set(-sceneSize.x / 2, -5, -sceneSize.y / 2)
  axes.add(undergroundZAxis)

  return axes
}
</script>

<template>
  <div
    ref="container"
    class="three-container"
    @pointerdown.capture="activateControls"
    @wheel.capture="activateControls"
    @contextmenu.prevent
  ></div>
</template>

<style scoped>
.three-container {
  touch-action: none;
  min-width: 0;
  max-width: 100%;
  height: 100%;
  overflow: hidden;
}

.three-container :deep(canvas) {
  display: block;
}
</style>
