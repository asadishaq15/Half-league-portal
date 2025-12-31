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
        // Check all clipping planes and find the closest one
        float minDistToPlane = 1000.0;
        int closestPlaneIndex = 0;
        vec3 closestPlaneNormal = vec3(0.0);
        
        for (int i = 0; i < 6; i++) {
          vec3 planeNormal = clippingPlanes[i].xyz;
          float planeConstant = clippingPlanes[i].w;
          float signedDistance = dot(vWorldPosition, planeNormal) + planeConstant;
          
          // Hard clip - discard fragments outside the box
          if (signedDistance > 0.0) {
            discard;
          }
          
          // Track absolute distance to nearest plane
          float dist = abs(signedDistance);
          if (dist < minDistToPlane) {
            minDistToPlane = dist;
            closestPlaneIndex = i;
            closestPlaneNormal = planeNormal;
          }
        }
        
        // Determine if this fragment should show the cross-section color
        // A cross-section is any internal face that's now visible due to clipping
        
        // Check if this is a back-face (internal geometry now exposed)
        vec3 viewDir = normalize(vViewPosition);
        bool isBackFace = dot(vNormal, viewDir) < 0.0;
        
        // Check if the surface normal is pointing towards the clipping plane
        // (indicating an internal face exposed by the clip)
        float normalDotPlane = dot(vWorldNormal, closestPlaneNormal);
        
        vec3 finalColor;
        float finalOpacity;
        
        // Render as cross-section (solid yellow) if:
        // 1. We're close to the clipping plane AND it's a back-face (exposed internal geometry)
        // 2. OR the surface is facing the same direction as the clipping plane normal
        bool isCrossSection = false;
        
        // Method 1: Back-face near clipping plane
        if (isBackFace && minDistToPlane < 2.0) {
          isCrossSection = true;
        }
        
        // Method 2: Surface aligned with clipping plane (exposed cut face)
        if (normalDotPlane > 0.3 && minDistToPlane < 1.5) {
          isCrossSection = true;
        }
        
        // Method 3: Very close to plane - always show as section
        if (minDistToPlane < 0.2) {
          isCrossSection = true;
        }
        
        if (isCrossSection) {
          // Render solid yellow cross-section - FULLY FILLED
          finalColor = sectionColor;
          finalOpacity = 1.0;
        } else {
          // Normal shape rendering with emissive glow
          finalColor = baseColor + emissiveColor * emissiveIntensity;
          finalOpacity = opacity;
        }
        
        gl_FragColor = vec4(finalColor, finalOpacity);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,  // Important: render both sides to see internal faces
    depthWrite: false,  
    depthTest: false,   
    toneMapped: false
  })
}
