import { PerspectiveCamera, Vector3 } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

export function createPreviewCamera() {
  return new PerspectiveCamera(60, 1, 0.1, 1000)
}

export class SharedOrbitControls {
  private readonly camera = createPreviewCamera()
  private readonly target = new Vector3()
  private controls?: OrbitControls
  private interacting = false
  private lastFrame = -1

  constructor() {
    this.reset()
  }

  activate(canvas: HTMLCanvasElement) {
    if (this.interacting || this.controls?.domElement === canvas) return

    if (this.controls) {
      this.controls.connect(canvas)
      return
    }

    const controls = new OrbitControls(this.camera, canvas)
    controls.target = this.target
    controls.enableDamping = true
    controls.dampingFactor = 0.05
    controls.minDistance = 5
    controls.maxDistance = 400

    controls.addEventListener('start', () => {
      this.interacting = true
    })
    controls.addEventListener('end', () => {
      this.interacting = false
    })

    controls.update()
    this.camera.updateMatrixWorld()
    this.controls = controls
  }

  updateCamera(camera: PerspectiveCamera, time: number) {
    // All renderers share a frame timestamp. Advance damping only once.
    if (time !== this.lastFrame) {
      this.lastFrame = time
      this.controls?.update()
      this.camera.updateMatrixWorld()
    }

    camera.position.copy(this.camera.position)
    camera.quaternion.copy(this.camera.quaternion)
  }

  detach(canvas: HTMLCanvasElement) {
    // Discard unfinished gestures but keep the viewpoint for the next canvas.
    if (this.controls?.domElement === canvas) this.dispose()
  }

  reset() {
    this.dispose()
    this.target.set(0, 0, 0)
    this.camera.position.set(-80, 120, 180)
    this.camera.lookAt(this.target)
    this.camera.updateMatrixWorld()
  }

  private dispose() {
    this.controls?.dispose()
    this.controls = undefined
    this.interacting = false
  }
}
