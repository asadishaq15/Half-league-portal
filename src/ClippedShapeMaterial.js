import * as THREE from 'three'

// Kawasaki green color for cross-sections
const SECTION_COLOR = new THREE.Color('#6BBF3B')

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
      sectionColor: { value: SECTION_COLOR },
      opacity: { value: 0.95 },
      clippingPlanes: { value: planeVectors },
      lightPosition: { value: new THREE.Vector3(50, 100, 50) },
      ambientStrength: { value: 0.35 },
      diffuseStrength: { value: 0.65 },
      specularStrength: { value: 0.4 },
      shininess: { value: 24.0 }
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      varying vec3 vLocalPosition;
      
      void main() {
        vLocalPosition = position;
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
      uniform vec3 sectionColor;
      uniform float opacity;
      uniform vec4 clippingPlanes[6];
      uniform vec3 lightPosition;
      uniform float ambientStrength;
      uniform float diffuseStrength;
      uniform float specularStrength;
      uniform float shininess;
      
      varying vec3 vWorldPosition;
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      varying vec3 vLocalPosition;
      
      void main() {
        // Find minimum distance to any clipping plane
        float minDist = 1000.0;
        int closestPlane = 0;
        
        for (int i = 0; i < 6; i++) {
          vec3 planeNormal = clippingPlanes[i].xyz;
          float planeConstant = clippingPlanes[i].w;
          float signedDist = dot(vWorldPosition, planeNormal) + planeConstant;
          
          // Discard if outside clipping box
          if (signedDist > 0.0) {
            discard;
          }
          
          float dist = -signedDist;
          if (dist < minDist) {
            minDist = dist;
            closestPlane = i;
          }
        }
        
        // Check if this is a back-face (we're looking at the inside)
        vec3 viewDir = normalize(vViewPosition);
        vec3 normal = normalize(vNormal);
        bool isBackFace = dot(normal, viewDir) < 0.0;
        
        vec3 finalColor;
        float finalOpacity = opacity;
        
        // Show section color only at the actual cut (very close to clipping plane)
        // This creates a filled cross-section effect
        if (minDist < 0.8 && isBackFace) {
          // Solid kawasaki green at the cut surface
          finalColor = sectionColor;
          finalOpacity = 1.0;
        } else if (minDist < 0.3) {
          // Very edge of the cut - always green
          finalColor = sectionColor;
          finalOpacity = 1.0;
        } else if (isBackFace) {
          // Back face further from cut - darker base color
          finalColor = baseColor * 0.4;
          finalOpacity = 0.9;
        } else {
          // Front face - full plastic shading
          vec3 lightDir = normalize(lightPosition - vWorldPosition);
          
          // Ambient
          vec3 ambient = ambientStrength * baseColor;
          
          // Diffuse
          float diff = max(dot(normal, lightDir), 0.0);
          vec3 diffuse = diffuseStrength * diff * baseColor;
          
          // Specular
          vec3 halfwayDir = normalize(lightDir + viewDir);
          float spec = pow(max(dot(normal, halfwayDir), 0.0), shininess);
          vec3 specular = specularStrength * spec * vec3(1.0);
          
          // Rim light
          float rim = 1.0 - max(dot(viewDir, normal), 0.0);
          rim = smoothstep(0.5, 1.0, rim);
          vec3 rimLight = rim * 0.2 * baseColor;
          
          finalColor = ambient + diffuse + specular + rimLight;
          finalColor += baseColor * 0.1; // Slight emissive
        }
        
        gl_FragColor = vec4(finalColor, finalOpacity);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide, // Render both sides
    depthWrite: false,  
    depthTest: false,   
    toneMapped: false
  })
}
