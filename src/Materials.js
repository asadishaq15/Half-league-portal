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

export function applyMaterialToModel(object, materialConfig, clippingPlanes = null) {
  object.traverse((child) => {
    if (child.isMesh) {
      // If using clipping planes with team materials, use custom shader for yellow cross-sections
      if (clippingPlanes && (materialConfig.color === '#4488ff' || materialConfig.color === '#00ddff')) {
        child.material = createClippedShapeMaterial(materialConfig.color, clippingPlanes)
        child.renderOrder = 10000
        child.material.depthTest = false
        child.material.depthWrite = false
      } else {
        const variance = Math.random() * 0.1 - 0.05
        const baseColor = new THREE.Color(materialConfig.color)
        const variedColor = baseColor.clone().offsetHSL(0, 0, variance)
        
        const mat = new THREE.MeshStandardMaterial({
          ...materialConfig,
          color: variedColor,
          clippingPlanes: clippingPlanes,
          clipShadows: clippingPlanes ? true : false
        })
        
        if (materialConfig === MATERIALS.teamA || materialConfig === MATERIALS.teamB) {
          mat.depthTest = false
          mat.depthWrite = false
          child.renderOrder = 10000
        } else if (materialConfig === MATERIALS.gameGlass) {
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

export function applyGradientMaterial(object) {
  object.traverse((child) => {
    if (child.isMesh) {
      child.renderOrder = 9500
      
      const material = new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        uniforms: {
<<<<<<< HEAD
          colorBottom: { value: new THREE.Color('#4488ff') }, // Bright blue
          colorMid: { value: new THREE.Color('#2266ff') },    // Intense blue
          colorTop: { value: new THREE.Color('#001a50') },    // Dark blue
          opacityBottom: { value: 0.6 },                     // Further reduced from 0.7 to 0.6
          opacityTop: { value: 0.04 },                       // Further reduced from 0.05 to 0.04
          emissiveIntensity: { value: 1.35 },                // Slightly reduced from 1.4 to 1.35
=======
          colorBottom: { value: new THREE.Color('#ff3a3a') },
          colorMid: { value: new THREE.Color('#ff1a1a') },
          colorTop: { value: new THREE.Color('#500000') },
          opacityBottom: { value: 0.6 },
          opacityTop: { value: 0.04 },
          emissiveIntensity: { value: 1.35 },
>>>>>>> 604873f (fix shapes container height)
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
          
          float smoothNoise(vec3 pos, float scale) {
            float noise1 = sin(pos.x * 0.1 * scale + time) * sin(pos.z * 0.1 * scale + time * 0.7) * 0.5 + 0.5;
            float noise2 = sin(pos.x * 0.2 * scale + time * 0.8) * sin(pos.z * 0.2 * scale + time * 1.1) * 0.5 + 0.5;
            float noise3 = sin(pos.x * 0.07 * scale + time * 1.2) * sin(pos.z * 0.07 * scale + time * 0.9) * 0.5 + 0.5;
            return (noise1 * 0.5 + noise2 * 0.3 + noise3 * 0.2);
          }
          
          void main() {
            float normalizedY = (vPosition.y + 50.0) / 100.0;
            normalizedY = clamp(normalizedY, 0.0, 1.0);
            
            vec3 color;
            if (normalizedY < 0.4) {
              color = mix(colorBottom, colorMid, normalizedY * 1.5);
            } else {
              color = mix(colorMid, colorTop, (normalizedY - 0.4) * 1.67);
            }
            
            float baseHeight = 0.13;
            float opacity;
            
            if (normalizedY < baseHeight) {
              opacity = mix(opacityBottom, opacityBottom * 0.85, normalizedY / baseHeight);
            } else {
              float t = (normalizedY - baseHeight) / (1.0 - baseHeight);
              t = t * t * (3.0 - 2.0 * t);
              t = pow(t, 1.8);
              opacity = mix(opacityBottom * 0.85, opacityTop, t);
            }
            
            float spatialNoise = smoothNoise(vWorldPosition, 0.5);
            spatialNoise = spatialNoise * 0.22 + 0.83;
            
            float timeEffect = sin(time * 0.5 + vPosition.y * 0.05) * 0.12 + 0.88;
            opacity *= timeEffect * spatialNoise;
            
            vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
            float fresnel = pow(1.0 - abs(dot(viewDirection, vNormal)), 2.6);
            
            float horizontalDist = length(vPosition.xz);
            float borderEffect = smoothstep(2.0, 10.0, horizontalDist) * 1.35;
            
            vec3 emissive = color * emissiveIntensity * (1.0 + fresnel * 0.95 + borderEffect);
            
            float variationAmt = 0.13;
            emissive *= (1.0 - variationAmt + variationAmt * spatialNoise);
            
            if (normalizedY > baseHeight) {
              float heightFade = pow(1.0 - (normalizedY - baseHeight) / (1.0 - baseHeight), 2.2);
              opacity *= heightFade * 0.93 + 0.07;
            }
            
            opacity *= 0.82;
            
            float transparencyNoise = smoothNoise(vWorldPosition * 2.0, 0.8);
            if (transparencyNoise < 0.22) {
              opacity *= transparencyNoise * 3.2;
            }
            
            gl_FragColor = vec4(emissive, opacity);
          }
        `
      });
      
      child.material = material;
      child.castShadow = false;
      child.receiveShadow = false;
    }
  });
}

export function useCyberpunkMaterial(object, materialType) {
  useEffect(() => {
    if (object && MATERIALS[materialType]) {
      applyMaterialToModel(object, MATERIALS[materialType])
    }
  }, [object, materialType])
}

