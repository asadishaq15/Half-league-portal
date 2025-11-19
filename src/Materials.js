import { useEffect } from 'react'
import * as THREE from 'three'
import { createClippedShapeMaterial } from './ClippedShapeMaterial'

// Material presets for different city elements and teams
export const MATERIALS = {
  newYork: {
    color: '#3a3a42',
    emissive: '#2a2a35',
    emissiveIntensity: 0.4,
    metalness: 0.9,
    roughness: 0.32,
    envMapIntensity: 2.0,
    side: THREE.DoubleSide,
    depthWrite: true,
    depthTest: true,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1
  },
  
  // Tokyo - Darker gray than New York
  tokyo: {
    color: '#25252a',
    emissive: '#1a1a20',
    emissiveIntensity: 0.3,
    metalness: 0.88,
    roughness: 0.4,
    envMapIntensity: 1.7,
    side: THREE.DoubleSide,
    depthWrite: true,
    depthTest: true,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1
  },
  
  virtualBuilding: {
    color: '#5a5a62',
    emissive: '#4a4a52',
    emissiveIntensity: 0.3,
    metalness: 0.9,
    roughness: 0.2,
    envMapIntensity: 2.5,
    side: THREE.DoubleSide,
    depthWrite: true,
    depthTest: true,
    polygonOffset: true,
    polygonOffsetFactor: 3,
    polygonOffsetUnits: 2
  },
  
  cityDark: {
    color: '#5a5a62',
    emissive: '#4a4a52',
    emissiveIntensity: 0.3,
    metalness: 0.9,
    roughness: 0.2,
    envMapIntensity: 2.5,
    side: THREE.DoubleSide,
    depthWrite: true,
    depthTest: true,
    polygonOffset: true,
    polygonOffsetFactor: 3,
    polygonOffsetUnits: 2
  },
  
  portal: {
    color: '#8a2a30',
    emissive: '#6a1a20',
    emissiveIntensity: 0.6,
    metalness: 0.6,
    roughness: 0.3,
    envMapIntensity: 2.0,
    side: THREE.DoubleSide,
    depthWrite: true,
    depthTest: true,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 1
  },
  
  // Game glass and roof - Fully transparent, always visible on top
  gameGlass: {
    color: '#ffffff',
    emissive: '#ffffff',
    emissiveIntensity: 0.1,
    metalness: 0.1,
    roughness: 0.1,
    transparent: true,
    opacity: 0.05,
    side: THREE.DoubleSide,
    envMapIntensity: 1.0,
    toneMapped: false,
    depthWrite: false,
    depthTest: false,
    polygonOffset: true,
    polygonOffsetFactor: 3,
    polygonOffsetUnits: 1
  },
  
  // Proximity buildings - Transparent glass
  proximity: {
    color: '#404048',
    emissive: '#303038',
    emissiveIntensity: 0.2,
    metalness: 0.9,
    roughness: 0.2,
    transparent: true,
    opacity: 0.4,
    side: THREE.DoubleSide,
    envMapIntensity: 2.5,
    depthWrite: false,
    depthTest: true,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1
  },
  
  // Stadium - With polygon offset to prevent z-fighting
  stadium: {
    color: '#6a6a70',
    emissive: '#4a4a50',
    emissiveIntensity: 0.4,
    metalness: 0.6,
    roughness: 0.35,
    envMapIntensity: 2.0,
    side: THREE.DoubleSide,
    depthWrite: true,
    depthTest: true,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 1
  },
  
  // Team A (NY side) - Bright red holographic, always visible on top
  teamA: {
    color: '#ff4444',
    emissive: '#ff4444',
    emissiveIntensity: 0.6,
    metalness: 0.14,
    roughness: 0.2,
    toneMapped: false,
    transparent: true,
    opacity: 0.9,
    envMapIntensity: 2.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: false,
    clipShadows: true,
    clipIntersection: false
  },
  
  // Team B (Tokyo side) - Bright blue holographic, always visible on top
  teamB: {
    color: '#0088ff',
    emissive: '#0088ff',
    emissiveIntensity: 0.6,
    metalness: 0.16,
    roughness: 0.24,
    toneMapped: false,
    transparent: true,
    opacity: 0.9,
    envMapIntensity: 2.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: false,
    clipShadows: true,
    clipIntersection: false
  },
  
  // Drones and tech - Subtle graphite glow, mostly transparent
  tech: {
    color: '#1b1416',
    emissive: '#471a1f',
    emissiveIntensity: 0.2,
    metalness: 0.78,
    roughness: 0.3,
    transparent: true,
    opacity: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: true
  },
  
  // Gradient hide - Custom gradient effect (handled separately)
  gradientHide: {
    color: '#0a0a0a',
    emissive: '#050505',
    emissiveIntensity: 0.1,
    metalness: 0.5,
    roughness: 0.6,
    transparent: true,
    opacity: 0.4,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: true
  }
}

// Apply material to a mesh recursively with optional color variation and clipping
export function applyMaterialToModel(object, materialConfig, clippingPlanes = null) {
  object.traverse((child) => {
    if (child.isMesh) {
      // Save original position for later restoration
      const originalPosition = child.position.clone();

      if (clippingPlanes && (materialConfig.color === '#ff4444' || materialConfig.color === '#0088ff')) {
        child.material = createClippedShapeMaterial(materialConfig.color, clippingPlanes);
        child.renderOrder = 9998; // Force top layer
      } else {
        // Add subtle color variation for portal/stadium materials
        const variance = Math.random() * 0.1 - 0.05; // -0.05 to +0.05
        const baseColor = new THREE.Color(materialConfig.color);
        const variedColor = baseColor.clone().offsetHSL(0, 0, variance);
        
        // Create new material with variation
        const mat = new THREE.MeshStandardMaterial({
          ...materialConfig,
          color: variedColor,
          clippingPlanes: clippingPlanes,
          clipShadows: clippingPlanes ? true : false,
        });
        
        // Force top layer for game box
        if (materialConfig === MATERIALS.gameGlass) {
          mat.depthTest = false;
          child.renderOrder = 9999;
        }
        
        // Apply microoffset for meshes with the same material type
        // This helps prevent z-fighting between adjacent buildings
        if (materialConfig === MATERIALS.newYork || materialConfig === MATERIALS.tokyo) {
          // Apply a tiny random offset to prevent co-planar surfaces
          child.position.x += (Math.random() - 0.5) * 0.005;
          child.position.y += (Math.random() - 0.5) * 0.005;
          child.position.z += (Math.random() - 0.5) * 0.005;
        }
        
        child.material = mat;
      }
      
      child.castShadow = true;
      child.receiveShadow = true;
      
      // Ensure co-planar surfaces don't z-fight by applying a tiny bias to geometry
      if (child.geometry) {
        // Slightly offset vertices to prevent perfect overlap
        const positionAttribute = child.geometry.getAttribute('position');
        if (positionAttribute) {
          const positions = positionAttribute.array;
          // Apply a tiny random offset to vertex positions
          for (let i = 0; i < positions.length; i += 3) {
            // Add extremely small jitter to vertices
            positions[i] += (Math.random() - 0.5) * 0.002;
            positions[i + 1] += (Math.random() - 0.5) * 0.002;
            positions[i + 2] += (Math.random() - 0.5) * 0.002;
          }
          positionAttribute.needsUpdate = true;
        }
      }
    }
  });
}

// Apply gradient material with custom shader for vertical fade - holographic iridescent effect
export function applyGradientMaterial(object) {
  object.traverse((child) => {
    if (child.isMesh) {
      const material = new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        depthTest: true,
        uniforms: {
          colorBottom: { value: new THREE.Color('#ff5b4f') },
          colorMid: { value: new THREE.Color('#d22f3f') },
          colorTop: { value: new THREE.Color('#1a0508') },
          opacityBottom: { value: 0.9 },
          opacityTop: { value: 0.0 },
          emissiveIntensity: { value: 0.8 },
          time: { value: 0 }
        },
        vertexShader: `
          varying vec3 vPosition;
          varying vec3 vNormal;
          varying vec3 vWorldPosition;
          
          void main() {
            vPosition = position;
            vNormal = normal;
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vWorldPosition = worldPos.xyz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 colorBottom;
          uniform vec3 colorMid;
          uniform vec3 colorTop;
          uniform float opacityBottom;
          uniform float opacityTop;
          uniform float emissiveIntensity;
          uniform float time;
          
          varying vec3 vPosition;
          varying vec3 vNormal;
          varying vec3 vWorldPosition;
          
          void main() {
            // Normalize Y position for gradient
            float normalizedY = (vPosition.y + 50.0) / 100.0;
            normalizedY = clamp(normalizedY, 0.0, 1.0);
            
            // Create gradient: warm amber tones fading into smoke
            vec3 color;
            if (normalizedY < 0.5) {
              color = mix(colorBottom, colorMid, normalizedY * 2.0);
            } else {
              color = mix(colorMid, colorTop, (normalizedY - 0.5) * 2.0);
            }
            
            float opacity = clamp(mix(opacityBottom, opacityTop, normalizedY), 0.0, 1.0);
            
            // Add fresnel effect for iridescent look
            vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
            float fresnel = pow(1.0 - abs(dot(viewDirection, vNormal)), 2.5);
            
            // Enhanced emissive with fresnel and falloff
            float intensityFalloff = mix(1.0, 0.45, normalizedY);
            vec3 emissive = color * emissiveIntensity * intensityFalloff * (1.0 + fresnel * 0.6);
            
            gl_FragColor = vec4(emissive, opacity);
          }
        `
      })
      
      child.material = material
      child.castShadow = true
      child.receiveShadow = true
    }
  })
}

// Hook to apply materials to loaded models
export function useCyberpunkMaterial(object, materialType) {
  useEffect(() => {
    if (object && MATERIALS[materialType]) {
      applyMaterialToModel(object, MATERIALS[materialType])
    }
  }, [object, materialType])
}

