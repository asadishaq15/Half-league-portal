import { useEffect } from 'react'
import * as THREE from 'three'
import { createClippedShapeMaterial } from './ClippedShapeMaterial'

// Material presets for different city elements and teams
export const MATERIALS = {
  // New York - Dark gray reflective
  newYork: {
    color: '#3a3a42',
    emissive: '#2a2a35',
    emissiveIntensity: 0.4,
    metalness: 0.9,
    roughness: 0.32,
    envMapIntensity: 2.0,
    side: THREE.DoubleSide,
    depthWrite: true,
    depthTest: true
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
    depthTest: true
  },
  
  // Virtual building - With polygon offset to prevent z-fighting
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
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 1
  },
  
  // City buildings - With polygon offset to prevent z-fighting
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
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 1
  },
  
  // Portal/Virtual elements - With polygon offset to prevent z-fighting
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
  
  // Team A (NY side) - Bright blue holographic, always visible on top
  teamA: {
    color: '#4488ff',
    emissive: '#4488ff',
    emissiveIntensity: 0.6,
    metalness: 0.14,
    roughness: 0.2,
    toneMapped: false,
    transparent: true,
    opacity: 0.9,
    envMapIntensity: 2.0,
    side: THREE.DoubleSide,
    depthWrite: false,  // Don't write to depth buffer
    depthTest: false,   // Don't test against depth buffer
    clipShadows: true,
    clipIntersection: false
  },
  
  // Team B (Tokyo side) - Bright cyan holographic, always visible on top
  teamB: {
    color: '#00ddff',
    emissive: '#00ddff',
    emissiveIntensity: 0.6,
    metalness: 0.16,
    roughness: 0.24,
    toneMapped: false,
    transparent: true,
    opacity: 0.9,
    envMapIntensity: 2.0,
    side: THREE.DoubleSide,
    depthWrite: false,  // Don't write to depth buffer
    depthTest: false,   // Don't test against depth buffer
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
// Apply material to a mesh recursively with optional color variation and clipping
export function applyMaterialToModel(object, materialConfig, clippingPlanes = null) {
  object.traverse((child) => {
    if (child.isMesh) {
      // If using clipping planes with team materials, use custom shader for yellow cross-sections
      if (clippingPlanes && (materialConfig.color === '#4488ff' || materialConfig.color === '#00ddff')) {
        child.material = createClippedShapeMaterial(materialConfig.color, clippingPlanes)
        child.renderOrder = 10000 // Highest possible render order
        child.material.depthTest = false // Don't test against depth buffer
        child.material.depthWrite = false // Don't write to depth buffer
      } else {
        // Add subtle color variation for portal/stadium materials
        const variance = Math.random() * 0.1 - 0.05 // -0.05 to +0.05
        const baseColor = new THREE.Color(materialConfig.color)
        const variedColor = baseColor.clone().offsetHSL(0, 0, variance)
        
        // Create new material with variation
        const mat = new THREE.MeshStandardMaterial({
          ...materialConfig,
          color: variedColor,
          clippingPlanes: clippingPlanes,
          clipShadows: clippingPlanes ? true : false
        })
        
        // Force team shapes to always be on top
        if (materialConfig === MATERIALS.teamA || materialConfig === MATERIALS.teamB) {
          mat.depthTest = false
          mat.depthWrite = false
          child.renderOrder = 10000 // Highest priority
        }
        // Force top layer for game box
        else if (materialConfig === MATERIALS.gameGlass) {
          mat.depthTest = false
          child.renderOrder = 9999
        }
        
        child.material = mat
      }
      child.castShadow = true
      child.receiveShadow = true
    }
  })
}

// Apply gradient material with custom shader for vertical fade - holographic iridescent effect
export function applyGradientMaterial(object) {
  object.traverse((child) => {
    if (child.isMesh) {
      // First, ensure proper rendering priority
      child.renderOrder = 9500; // Very high render order
      
      // Create a shader material that will specifically show up between city meshes
      const material = new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false, // Critical: Don't write to depth buffer
        depthTest: false,  // Critical: Don't test against depth buffer
        blending: THREE.AdditiveBlending, // Additive blending for glow effect
        toneMapped: false, // Don't tone map to preserve bright colors
        uniforms: {
          colorBottom: { value: new THREE.Color('#4488ff') }, // Bright blue
          colorMid: { value: new THREE.Color('#2266ff') },    // Intense blue
          colorTop: { value: new THREE.Color('#001a50') },    // Dark blue
          opacityBottom: { value: 0.6 },                     // Further reduced from 0.7 to 0.6
          opacityTop: { value: 0.04 },                       // Further reduced from 0.05 to 0.04
          emissiveIntensity: { value: 1.35 },                // Slightly reduced from 1.4 to 1.35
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
          
          // Improved noise function that avoids stripes
          float smoothNoise(vec3 pos, float scale) {
            // Use multiple frequencies to avoid banding
            float noise1 = sin(pos.x * 0.1 * scale + time) * sin(pos.z * 0.1 * scale + time * 0.7) * 0.5 + 0.5;
            float noise2 = sin(pos.x * 0.2 * scale + time * 0.8) * sin(pos.z * 0.2 * scale + time * 1.1) * 0.5 + 0.5;
            float noise3 = sin(pos.x * 0.07 * scale + time * 1.2) * sin(pos.z * 0.07 * scale + time * 0.9) * 0.5 + 0.5;
            
            // Blend them together
            return (noise1 * 0.5 + noise2 * 0.3 + noise3 * 0.2);
          }
          
          void main() {
            // Create a smoother gradient with emphasis on the base
            // Ensure the bottom 20% stays denser but still translucent
            float normalizedY = (vPosition.y + 50.0) / 100.0;
            normalizedY = clamp(normalizedY, 0.0, 1.0);
            
            // Use a steeper power curve for more aggressive fade
            float fadeStrength = pow(normalizedY, 3.2); // Further increased from 3.0 to 3.2 for even faster fade
            
            // Create gradient
            vec3 color;
            if (normalizedY < 0.4) {
              // Keep bottom 40% more consistent with slower color transition
              color = mix(colorBottom, colorMid, normalizedY * 1.5);
            } else {
              color = mix(colorMid, colorTop, (normalizedY - 0.4) * 1.67);
            }
            
            // Create a more translucent base
            float baseHeight = 0.13; // Further reduced base height from 0.15 to 0.13
            float opacity;
            
            if (normalizedY < baseHeight) {
              // Even the base is now more translucent with a gradient
              opacity = mix(opacityBottom, opacityBottom * 0.85, normalizedY / baseHeight); // Increased base gradient from 0.9 to 0.85
            } else {
              // More aggressive fade above the base
              float t = (normalizedY - baseHeight) / (1.0 - baseHeight);
              
              // Steeper fade curve
              t = t * t * (3.0 - 2.0 * t);
              t = pow(t, 1.8); // Increased from 1.7 to 1.8 for even faster fade
              
              // Apply the fade
              opacity = mix(opacityBottom * 0.85, opacityTop, t); // Updated from 0.9 to 0.85
            }
            
            // Add more pronounced spatial variation
            float spatialNoise = smoothNoise(vWorldPosition, 0.5);
            spatialNoise = spatialNoise * 0.22 + 0.83; // Increased variation from 0.2 to 0.22, reduced base from 0.85 to 0.83
            
            // Apply more pronounced time-based variation
            float timeEffect = sin(time * 0.5 + vPosition.y * 0.05) * 0.12 + 0.88; // Increased variation from 0.1 to 0.12
            opacity *= timeEffect * spatialNoise;
            
            // Enhanced fresnel effect - stronger at edges but transparent in middle
            vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
            float fresnel = pow(1.0 - abs(dot(viewDirection, vNormal)), 2.6); // Increased from 2.5 to 2.6
            
            // Calculate horizontal distance from center (X-Z plane)
            float horizontalDist = length(vPosition.xz);
            
            // Enhance brightness near city borders
            float borderEffect = smoothstep(2.0, 10.0, horizontalDist) * 1.35; // Increased from 1.3 to 1.35
            
            // Combine all effects for final emissive color
            vec3 emissive = color * emissiveIntensity * (1.0 + fresnel * 0.95 + borderEffect); // Increased fresnel from 0.9 to 0.95
            
            // Add more variation without creating stripes
            float variationAmt = 0.13; // Increased from 0.12 to 0.13
            emissive *= (1.0 - variationAmt + variationAmt * spatialNoise);
            
            // Apply a more aggressive opacity falloff for height
            if (normalizedY > baseHeight) {
              float heightFade = pow(1.0 - (normalizedY - baseHeight) / (1.0 - baseHeight), 2.2); // Increased from 2.1 to 2.2
              opacity *= heightFade * 0.93 + 0.07; // Updated from 0.95/0.05 to 0.93/0.07 for more transparency
            }
            
            // Apply additional global transparency
            opacity *= 0.82; // Further reduced from 0.85 to 0.82 (18% global reduction in opacity)
            
            // Add noise-based transparency to create subtle holes/gaps in the effect
            float transparencyNoise = smoothNoise(vWorldPosition * 2.0, 0.8);
            if (transparencyNoise < 0.22) { // Increased threshold from 0.2 to 0.22 for more holes
              opacity *= transparencyNoise * 3.2; // Increased from 3.0 to 3.2 for more pronounced holes
            }
            
            gl_FragColor = vec4(emissive, opacity);
          }
        `
      });
      
      child.material = material;
      // Don't cast or receive shadows - we want pure emissive effect
      child.castShadow = false;
      child.receiveShadow = false;
    }
  });
}

// Hook to apply materials to loaded models
export function useCyberpunkMaterial(object, materialType) {
  useEffect(() => {
    if (object && MATERIALS[materialType]) {
      applyMaterialToModel(object, MATERIALS[materialType])
    }
  }, [object, materialType])
}

