import * as THREE from 'three'

export function createClippedShapeMaterial(baseColor, clippingPlanes) {
  // Simple clipped material with plastic shading - no cross-section fill
  const material = new THREE.MeshStandardMaterial({
    color: baseColor,
    emissive: baseColor,
    emissiveIntensity: 0.25,
    metalness: 0.1,
    roughness: 0.35,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95,
    clippingPlanes: clippingPlanes,
    clipShadows: true,
    depthWrite: false,
    depthTest: false,
  })
  
  return material
}
