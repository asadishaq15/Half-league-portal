import * as THREE from 'three'

export function createClippedShapeMaterial(baseColor, clippingPlanes) {
  const planeVectors = []
  for (let i = 0; i < clippingPlanes.length; i++) {
    const plane = clippingPlanes[i]
    planeVectors.push(new THREE.Vector4(
      plane.normal.x,
      plane.normal.y,
      plane.normal.z,
      plane.constant
    ))
  }
  
  return new THREE.ShaderMaterial({
    uniforms: {
      baseColor: { value: new THREE.Color(baseColor) },
      emissiveColor: { value: new THREE.Color(baseColor) },
      emissiveIntensity: { value: 0.6 },
      sectionColor: { value: new THREE.Color('#ffff00') },
      opacity: { value: 0.95 },
      clippingPlanes: { value: planeVectors }
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      varying vec3 vNormal;
      
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        vNormal = normalize(normalMatrix * normal);
        
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 baseColor;
      uniform vec3 emissiveColor;
      uniform float emissiveIntensity;
      uniform vec3 sectionColor;
      uniform float opacity;
      uniform vec4 clippingPlanes[6];
      
      varying vec3 vWorldPosition;
      varying vec3 vNormal;
      
      void main() {
        // Check clipping and find minimum distance to any plane
        float minDist = 1000.0;
        
        for (int i = 0; i < 6; i++) {
          vec3 planeNormal = clippingPlanes[i].xyz;
          float planeConstant = clippingPlanes[i].w;
          float signedDist = dot(vWorldPosition, planeNormal) + planeConstant;
          
          // Discard if outside clipping box
          if (signedDist > 0.0) {
            discard;
          }
          
          // Track distance to nearest plane (negative values = inside)
          float dist = -signedDist; // Convert to positive distance from inside
          if (dist < minDist) {
            minDist = dist;
          }
        }
        
        // Simple clean rendering - just the shape color with emissive
        vec3 finalColor = baseColor + emissiveColor * emissiveIntensity;
        
        gl_FragColor = vec4(finalColor, opacity);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,  
    depthTest: false,   
    toneMapped: false,
    clipping: true,
    clippingPlanes: clippingPlanes
  })
}
