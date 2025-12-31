import * as THREE from 'three'

// Kawasaki green color for cross-sections
const SECTION_COLOR = '#6BBF3B'

// Front face material - increments stencil, renders normally
export function createFrontFaceMaterial(baseColor, clippingPlanes) {
  const material = new THREE.MeshStandardMaterial({
    color: baseColor,
    emissive: baseColor,
    emissiveIntensity: 0.3,
    metalness: 0.1,
    roughness: 0.4,
    side: THREE.FrontSide,
    clippingPlanes: clippingPlanes,
    clipShadows: true,
    stencilWrite: true,
    stencilRef: 0,
    stencilFunc: THREE.AlwaysStencilFunc,
    stencilFail: THREE.KeepStencilOp,
    stencilZFail: THREE.KeepStencilOp,
    stencilZPass: THREE.IncrementWrapStencilOp,
  })
  return material
}

// Back face material - decrements stencil, invisible
export function createBackFaceMaterial(clippingPlanes) {
  const material = new THREE.MeshBasicMaterial({
    color: 0x000000,
    side: THREE.BackSide,
    clippingPlanes: clippingPlanes,
    clipShadows: true,
    colorWrite: false,
    depthWrite: false,
    stencilWrite: true,
    stencilRef: 0,
    stencilFunc: THREE.AlwaysStencilFunc,
    stencilFail: THREE.KeepStencilOp,
    stencilZFail: THREE.KeepStencilOp,
    stencilZPass: THREE.DecrementWrapStencilOp,
  })
  return material
}

// Cap plane material - only renders where stencil != 0
export function createCapPlaneMaterial() {
  const material = new THREE.MeshBasicMaterial({
    color: SECTION_COLOR,
    side: THREE.DoubleSide,
    stencilWrite: false,
    stencilRef: 0,
    stencilFunc: THREE.NotEqualStencilFunc,
    stencilFail: THREE.KeepStencilOp,
    stencilZFail: THREE.KeepStencilOp,
    stencilZPass: THREE.KeepStencilOp,
  })
  return material
}

// Legacy function for compatibility - now returns front face material
export function createClippedShapeMaterial(baseColor, clippingPlanes) {
  return createFrontFaceMaterial(baseColor, clippingPlanes)
}
