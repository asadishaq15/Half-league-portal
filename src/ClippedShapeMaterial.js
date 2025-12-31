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
      sectionColor: { value: new THREE.Color('#ffff00') }, // Bright yellow for cross-sections
      opacity: { value: 0.95 },
      clippingPlanes: { value: planeVectors }
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      varying vec3 vNormal;
      varying vec3 vWorldNormal;
      varying vec3 vViewPosition;
      
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        vNormal = normalize(normalMatrix * normal);
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        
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
      varying vec3 vWorldNormal;
      varying vec3 vViewPosition;
      
      void main() {
        // Manual clipping test against all 6 planes
        // Track if we're very close to any clipping plane
        float minDistToPlane = 1000.0;
        int clippingPlaneIndex = -1;
        bool isClipped = false;
        
        for (int i = 0; i < 6; i++) {
          vec3 planeNormal = clippingPlanes[i].xyz;
          float planeConstant = clippingPlanes[i].w;
          float signedDistance = dot(vWorldPosition, planeNormal) + planeConstant;
          
          // Hard clip - discard fragments outside the box
          if (signedDistance > 0.0) {
            discard;
          }
          
          // Track distance to nearest plane (for section detection)
          float dist = abs(signedDistance);
          if (dist < minDistToPlane) {
            minDistToPlane = dist;
            clippingPlaneIndex = i;
          }
        }
        
        // Determine if this is a cross-section face
        // A cross-section occurs when:
        // 1. We're very close to a clipping plane (within threshold)
        // 2. The surface normal is pointing away from the plane (back-face of clipped geometry)
        
        float sectionThreshold = 0.5; // Increased threshold for solid sections
        bool isCrossSection = false;
        
        if (minDistToPlane < sectionThreshold) {
          // Get the closest plane's normal
          vec3 closestPlaneNormal = vec3(0.0);
          for (int i = 0; i < 6; i++) {
            if (i == clippingPlaneIndex) {
              closestPlaneNormal = clippingPlanes[i].xyz;
              break;
            }
          }
          
          // Check if surface normal aligns with plane normal (back-face being exposed)
          // When geometry is clipped, internal faces become visible
          // These internal faces have normals pointing "into" the clipping plane
          float normalAlignment = dot(vWorldNormal, closestPlaneNormal);
          
          // If normal points same direction as plane normal, this is an exposed internal face
          // Or if we're looking at a very thin slice near the plane
          if (normalAlignment > 0.1 || minDistToPlane < 0.15) {
            isCrossSection = true;
          }
        }
        
        vec3 finalColor;
        float finalOpacity;
        
        if (isCrossSection) {
          // Render solid yellow cross-section
          finalColor = sectionColor;
          finalOpacity = 1.0; // Fully opaque solid fill
        } else {
          // Normal shape rendering with emissive glow
          finalColor = baseColor + emissiveColor * emissiveIntensity;
          finalOpacity = opacity;
        }
        
        gl_FragColor = vec4(finalColor, finalOpacity);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,  
    depthTest: false,   
    toneMapped: false
  })
}
