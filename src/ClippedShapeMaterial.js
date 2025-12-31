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
      opacity: { value: 0.92 },
      clippingPlanes: { value: planeVectors },
      // Lighting uniforms for plastic look
      lightPosition: { value: new THREE.Vector3(50, 100, 50) },
      ambientStrength: { value: 0.3 },
      diffuseStrength: { value: 0.7 },
      specularStrength: { value: 0.5 },
      shininess: { value: 32.0 }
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
      
      void main() {
        // Clipping check
        for (int i = 0; i < 6; i++) {
          vec3 planeNormal = clippingPlanes[i].xyz;
          float planeConstant = clippingPlanes[i].w;
          float signedDist = dot(vWorldPosition, planeNormal) + planeConstant;
          
          if (signedDist > 0.0) {
            discard;
          }
        }
        
        // Normalize vectors
        vec3 normal = normalize(vNormal);
        vec3 viewDir = normalize(vViewPosition);
        vec3 lightDir = normalize(lightPosition - vWorldPosition);
        
        // Ambient lighting
        vec3 ambient = ambientStrength * baseColor;
        
        // Diffuse lighting (Lambert)
        float diff = max(dot(normal, lightDir), 0.0);
        vec3 diffuse = diffuseStrength * diff * baseColor;
        
        // Specular lighting (Blinn-Phong) for plastic shine
        vec3 halfwayDir = normalize(lightDir + viewDir);
        float spec = pow(max(dot(normal, halfwayDir), 0.0), shininess);
        vec3 specular = specularStrength * spec * vec3(1.0); // White specular highlight
        
        // Rim lighting for extra plastic feel
        float rim = 1.0 - max(dot(viewDir, normal), 0.0);
        rim = smoothstep(0.4, 1.0, rim);
        vec3 rimLight = rim * 0.3 * baseColor;
        
        // Combine all lighting
        vec3 finalColor = ambient + diffuse + specular + rimLight;
        
        // Add slight emissive glow
        finalColor += baseColor * 0.15;
        
        gl_FragColor = vec4(finalColor, opacity);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,  
    depthTest: false,   
    toneMapped: false
  })
}
