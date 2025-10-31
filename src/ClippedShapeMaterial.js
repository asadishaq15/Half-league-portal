import * as THREE from 'three'

/**
 * Custom shader material with proper clipping and yellow cross-sections
 * This uses THREE.js clipping planes with custom stencil rendering for caps
 */
export function createClippedShapeMaterial(baseColor, clippingPlanes) {
  // Convert Three.js Plane objects to vec4 format for shader
  // Each plane is stored as vec4(normal.x, normal.y, normal.z, constant)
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
      sectionColor: { value: new THREE.Color('#ffff00') }, // Bright yellow
      opacity: { value: 0.95 },
      clippingPlanes: { value: planeVectors }
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        vNormal = normalize(normalMatrix * normal);
        
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPosition = -mvPosition.xyz;
        
        gl_Position = projectionMatrix * mvPosition;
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
      varying vec3 vViewPosition;
      
      void main() {
        // Manual clipping test against all 6 planes
        for (int i = 0; i < 6; i++) {
          vec3 planeNormal = clippingPlanes[i].xyz;
          float planeConstant = clippingPlanes[i].w;
          float distance = dot(vWorldPosition, planeNormal) + planeConstant;
          
          // Hard clip - discard fragments outside the box
          if (distance > 0.0) {
            discard;
          }
        }
        
        // Check if we're near ANY clipping plane (cross-section rendering)
        float minDistToPlane = 1000.0;
        vec3 closestPlaneNormal = vec3(0.0);
        
        for (int i = 0; i < 6; i++) {
          vec3 planeNormal = clippingPlanes[i].xyz;
          float planeConstant = clippingPlanes[i].w;
          float distance = abs(dot(vWorldPosition, planeNormal) + planeConstant);
          
          if (distance < minDistToPlane) {
            minDistToPlane = distance;
            closestPlaneNormal = planeNormal;
          }
        }
        
        // Threshold for cross-section band (in world units)
        float threshold = 0.3;
        
        vec3 finalColor;
        float finalOpacity = opacity;
        
        if (minDistToPlane < threshold) {
          // We're at a cross-section! Render flat yellow
          // Make it face-aligned (ignore shape normal, use plane normal)
          float edgeFactor = 1.0 - (minDistToPlane / threshold);
          edgeFactor = smoothstep(0.0, 1.0, edgeFactor);
          
          // Pure flat yellow at the cross-section
          finalColor = sectionColor;
          finalOpacity = 1.0; // Fully opaque cross-section
        } else {
          // Normal shape rendering with emissive glow
          finalColor = baseColor + emissiveColor * emissiveIntensity;
        }
        
        gl_FragColor = vec4(finalColor, finalOpacity);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: true,
    depthTest: true,
    toneMapped: false
  })
}

