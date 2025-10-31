import { useMemo, useRef, useEffect } from 'react'
import { useGLTF, Edges } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { applyMaterialToModel, applyGradientMaterial, MATERIALS } from './Materials'
import * as THREE from 'three'

// Define game box clipping planes (based on actual game box bounds)
// Box dimensions: approximately 30x30x30 centered at [0, 22, 0]
const boxHalfSize = 15
const boxMinY = 7  // Bottom at Y=7
const boxMaxY = 37 // Top at Y=37

const clippingPlanes = [
  new THREE.Plane(new THREE.Vector3(1, 0, 0), boxHalfSize),    // Left face at X=-15
  new THREE.Plane(new THREE.Vector3(-1, 0, 0), boxHalfSize),   // Right face at X=15
  new THREE.Plane(new THREE.Vector3(0, 1, 0), -boxMinY),       // Bottom face at Y=7
  new THREE.Plane(new THREE.Vector3(0, -1, 0), boxMaxY),       // Top face at Y=37
  new THREE.Plane(new THREE.Vector3(0, 0, 1), boxHalfSize),    // Back face at Z=-15
  new THREE.Plane(new THREE.Vector3(0, 0, -1), boxHalfSize),   // Front face at Z=15
]

// Component to load a single GLTF model with custom material
function Model({ url, materialType, useGradient, renderOrder = 0, showOutline = false, outlineColor = '#808080', useClipping = false, ...props }) {
  const { scene } = useGLTF(url)
  const clonedScene = scene.clone()
  const meshRef = useRef()
  
  // Apply gradient material or standard material with clipping if needed
  if (useGradient) {
    applyGradientMaterial(clonedScene)
  } else if (materialType && MATERIALS[materialType]) {
    applyMaterialToModel(clonedScene, MATERIALS[materialType], useClipping ? clippingPlanes : null)
  }
  
  // Set renderOrder and outlines (thicker for game box)
  useEffect(() => {
    if (clonedScene) {
      clonedScene.traverse((child) => {
        if (child.isMesh) {
          child.renderOrder = renderOrder
          
          // Add outline if requested
          if (showOutline) {
            const edges = new THREE.EdgesGeometry(child.geometry, 15)
            const lineMaterial = new THREE.LineBasicMaterial({ 
              color: outlineColor, 
              linewidth: outlineColor === '#ffffff' ? 3 : 2,
              toneMapped: false
            })
            const line = new THREE.LineSegments(edges, lineMaterial)
            child.add(line)
          }
        }
      })
    }
  }, [clonedScene, renderOrder, showOutline, outlineColor])
  
  // Update gradient shader time uniform only
  useFrame((state) => {
    if (meshRef.current && useGradient) {
      updateGradientTime(meshRef.current, state.clock.elapsedTime)
    }
  })
  
  return (
    <primitive 
      ref={meshRef}
      object={clonedScene}
      frustumCulled={false}
      {...props}
    />
  )
}

// Particle system for atmospheric effects
function Particles() {
  const count = 150
  const meshRef = useRef()
  const positions = useMemo(
    () =>
      Float32Array.from(
        Array.from({ length: count * 3 }, () => (Math.random() - 0.5) * 200)
      ),
    [count]
  )
  
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.y = state.clock.elapsedTime * 0.05
    }
  })
  
  return (
    <points ref={meshRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.25}
        color="#ff0000"
        transparent
        opacity={0.3}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  )
}

// Update gradient material time uniform
function updateGradientTime(object, time) {
  object.traverse((child) => {
    if (child.isMesh && child.material && child.material.uniforms && child.material.uniforms.time) {
      child.material.uniforms.time.value = time
    }
  })
}

export default function Scene() {
  // Vertical offset to prevent z-fighting
  const liftAmount = 0.5
  const baseHeight = liftAmount + 14
  const midHeight = baseHeight + 8
  const upperHeight = baseHeight + 16
  
  // Team shapes distributed across and extending beyond game box bounds
  const teamAShapes = useMemo(
    () => [
      { url: '/TEAM-A_TEAM-A-SHAPE-1.gltf', position: [-10, baseHeight + 1, -8], rotation: [0, 0.5, 0], scale: 0.3 },
      { url: '/TEAM-A_TEAM-A-SHAPE-2.gltf', position: [7, baseHeight + 2, -10], rotation: [0, -0.3, 0], scale: 0.3 },
      { url: '/TEAM-A_TEAM-A-SHAPE-3.gltf', position: [-3, baseHeight + 4, 4], rotation: [0, 0.8, 0], scale: 0.3 },
      { url: '/TEAM-A_TEAM-A-SHAPE-4.gltf', position: [15, baseHeight, -2], rotation: [0, -0.6, 0], scale: 0.3 },
      { url: '/TEAM-A_TEAM-A-SHAPE-5.gltf', position: [-16, midHeight + 2, 6], rotation: [0, 1.2, 0], scale: 0.3 },
      { url: '/TEAM-A_TEAM-A-SHAPE-6.gltf', position: [4, midHeight - 1, 8], rotation: [0, -0.9, 0], scale: 0.3 },
      { url: '/TEAM-A_TEAM-A-SHAPE-7.gltf', position: [-7, midHeight + 3, -5], rotation: [0, 0.4, 0], scale: 0.3 },
      { url: '/TEAM-A_TEAM-A-SHAPE-8.gltf', position: [12, midHeight, 2], rotation: [0, -1.1, 0], scale: 0.3 },
      { url: '/TEAM-A_TEAM-A-SHAPE-9.gltf', position: [-14, upperHeight - 1, -3], rotation: [0, 0.7, 0], scale: 0.3 },
      { url: '/TEAM-A_TEAM-A-SHAPE-10.gltf', position: [9, upperHeight + 2, 5], rotation: [0, -0.5, 0], scale: 0.3 },
      { url: '/TEAM-A_TEAM-A-SHAPE-11.gltf', position: [-5, upperHeight + 1, 10], rotation: [0, 1.0, 0], scale: 0.3 },
      { url: '/TEAM-A_TEAM-A-SHAPE-12.gltf', position: [16, upperHeight - 2, -8], rotation: [0, -0.7, 0], scale: 0.3 }
    ],
    [baseHeight, midHeight, upperHeight]
  )
  
  const teamBShapes = useMemo(
    () => [
      { url: '/TEAM-B_TEAM-B-SHAPE-1.gltf', position: [-11, baseHeight + 2, 9], rotation: [0, 0.6, 0], scale: 0.3 },
      { url: '/TEAM-B_TEAM-B-SHAPE-2.gltf', position: [6, baseHeight + 3, -5], rotation: [0, -0.8, 0], scale: 0.3 },
      { url: '/TEAM-B_TEAM-B-SHAPE-3.gltf', position: [-8, baseHeight + 1, 2], rotation: [0, 1.1, 0], scale: 0.3 },
      { url: '/TEAM-B_TEAM-B-SHAPE-4.gltf', position: [14, baseHeight + 4, 10], rotation: [0, -0.4, 0], scale: 0.3 },
      { url: '/TEAM-B_TEAM-B-SHAPE-5.gltf', position: [-2, midHeight + 2, -9], rotation: [0, 0.9, 0], scale: 0.3 },
      { url: '/TEAM-B_TEAM-B-SHAPE-6.gltf', position: [13, midHeight - 1, 3], rotation: [0, -1.2, 0], scale: 0.3 },
      { url: '/TEAM-B_TEAM-B-SHAPE-7.gltf', position: [-15, midHeight + 1, -2], rotation: [0, 0.3, 0], scale: 0.3 },
      { url: '/TEAM-B_TEAM-B-SHAPE-8.gltf', position: [3, midHeight + 3, 7], rotation: [0, -0.6, 0], scale: 0.3 },
      { url: '/TEAM-B_TEAM-B-SHAPE-9.gltf', position: [-10, upperHeight + 2, 5], rotation: [0, 1.3, 0], scale: 0.3 },
      { url: '/TEAM-B_TEAM-B-SHAPE-10.gltf', position: [10, upperHeight - 1, -7], rotation: [0, -0.9, 0], scale: 0.3 },
      { url: '/TEAM-B_TEAM-B-SHAPE-11.gltf', position: [-6, upperHeight, -11], rotation: [0, 0.5, 0], scale: 0.3 },
      { url: '/TEAM-B_TEAM-B-SHAPE-12.gltf', position: [15, upperHeight + 3, 1], rotation: [0, -1.0, 0], scale: 0.3 }
    ],
    [baseHeight, midHeight, upperHeight]
  )
  
  return (
    <group>
      {/* Atmospheric particles */}
      <Particles />
      
      {/* New York side - Ground layer (NOT raised) - Render first */}
      <Model url="/CITY_NY.gltf" materialType="newYork" renderOrder={0} castShadow receiveShadow />
      <Model url="/CITY_NY-G.gltf" materialType="newYork" renderOrder={0} castShadow receiveShadow />
      
      {/* Tokyo side - Ground layer (NOT raised) - Render first */}
      <Model url="/CITY_TK.gltf" materialType="tokyo" renderOrder={0} castShadow receiveShadow />
      <Model url="/CITY_T-G.gltf" materialType="tokyo" renderOrder={0} castShadow receiveShadow />
      
      {/* City Models - Off-white portal building with red outline */}
      <Model url="/CITY_BUILDING.gltf" materialType="cityDark" position={[-0.05, liftAmount, -0.05]} renderOrder={1} showOutline={true} outlineColor="#ff3333" castShadow receiveShadow />
      
      {/* Stadium Models - Slightly separated toward their cities to prevent clipping */}
      <Model url="/CITY_STADIUM.gltf" materialType="stadium" position={[-0.1, liftAmount, -0.1]} renderOrder={2} showOutline={true} outlineColor="#ff3333" castShadow receiveShadow />
      <Model url="/CITY_STADIUM-VURTUAL.gltf" materialType="portal" position={[0.1, liftAmount + 0.25, 0.1]} renderOrder={10} showOutline={true} outlineColor="#ff3333" castShadow receiveShadow />
      
      {/* Tech elements - Drones with cyan glow - Very transparent, render last */}
      <Model url="/CITY_DRONES-SIMPLE.gltf" materialType="tech" position={[0, liftAmount + 0.05, 0]} renderOrder={20} castShadow receiveShadow />
      
      {/* Proximity buildings - Transparent glass with gray outlines */}
      <Model url="/CITY_PROX.gltf" materialType="proximity" position={[0, liftAmount + 0.1, 0]} renderOrder={5} showOutline={true} castShadow receiveShadow />
      
      {/* Hide split with gradient - warm iridescent divider */}
      <Model url="/CITY_HIDE.gltf" useGradient={true} position={[0, liftAmount + 0.15, 0]} renderOrder={12} castShadow receiveShadow />
      
      {/* Game glass and roof - Fully transparent with thick white outlines */}
      <Model url="/CITY_GAME.gltf" materialType="gameGlass" position={[0, liftAmount + 0.2, 0]} renderOrder={10} showOutline={true} outlineColor="#ffffff" castShadow receiveShadow />
      <Model url="/CITY_ROOF.gltf" materialType="gameGlass" position={[0, liftAmount + 0.3, 0]} renderOrder={10} showOutline={true} outlineColor="#ffffff" castShadow receiveShadow />
      
      {/* Virtual building - Off-white portal container with red outline */}
      <Model url="/CITY_BUILDING-VIRTUAL.gltf" materialType="virtualBuilding" position={[0.05, liftAmount + 0.35, 0.05]} renderOrder={8} showOutline={true} outlineColor="#ff3333" castShadow receiveShadow />
      
      {/* Team A Shapes - Clipped to game box with red outlines */}
      {teamAShapes.map(({ url, position, rotation, scale }) => (
        <Model
          key={url}
          url={url}
          materialType="teamA"
          position={position}
          rotation={rotation}
          scale={scale}
          renderOrder={15}
          showOutline={true}
          outlineColor="#ff0000"
          useClipping={true}
          castShadow
          receiveShadow
        />
      ))}
      
      {/* Team B Shapes - Clipped to game box with blue outlines */}
      {teamBShapes.map(({ url, position, rotation, scale }) => (
        <Model
          key={url}
          url={url}
          materialType="teamB"
          position={position}
          rotation={rotation}
          scale={scale}
          renderOrder={15}
          showOutline={true}
          outlineColor="#0088ff"
          useClipping={true}
          castShadow
          receiveShadow
        />
      ))}
    </group>
  )
}

// Preload all models for better performance
useGLTF.preload('/CITY_BUILDING.gltf')
useGLTF.preload('/CITY_BUILDING-VIRTUAL.gltf')
useGLTF.preload('/CITY_DRONES-SIMPLE.gltf')
useGLTF.preload('/CITY_GAME.gltf')
useGLTF.preload('/CITY_HIDE.gltf')
useGLTF.preload('/CITY_NY.gltf')
useGLTF.preload('/CITY_NY-G.gltf')
useGLTF.preload('/CITY_PROX.gltf')
useGLTF.preload('/CITY_ROOF.gltf')
useGLTF.preload('/CITY_TK.gltf')
useGLTF.preload('/CITY_T-G.gltf')
useGLTF.preload('/CITY_STADIUM.gltf')
useGLTF.preload('/CITY_STADIUM-VURTUAL.gltf')

useGLTF.preload('/TEAM-A_TEAM-A-SHAPE-1.gltf')
useGLTF.preload('/TEAM-A_TEAM-A-SHAPE-2.gltf')
useGLTF.preload('/TEAM-A_TEAM-A-SHAPE-3.gltf')
useGLTF.preload('/TEAM-A_TEAM-A-SHAPE-4.gltf')
useGLTF.preload('/TEAM-A_TEAM-A-SHAPE-5.gltf')
useGLTF.preload('/TEAM-A_TEAM-A-SHAPE-6.gltf')
useGLTF.preload('/TEAM-A_TEAM-A-SHAPE-7.gltf')
useGLTF.preload('/TEAM-A_TEAM-A-SHAPE-8.gltf')
useGLTF.preload('/TEAM-A_TEAM-A-SHAPE-9.gltf')
useGLTF.preload('/TEAM-A_TEAM-A-SHAPE-10.gltf')
useGLTF.preload('/TEAM-A_TEAM-A-SHAPE-11.gltf')
useGLTF.preload('/TEAM-A_TEAM-A-SHAPE-12.gltf')

useGLTF.preload('/TEAM-B_TEAM-B-SHAPE-1.gltf')
useGLTF.preload('/TEAM-B_TEAM-B-SHAPE-2.gltf')
useGLTF.preload('/TEAM-B_TEAM-B-SHAPE-3.gltf')
useGLTF.preload('/TEAM-B_TEAM-B-SHAPE-4.gltf')
useGLTF.preload('/TEAM-B_TEAM-B-SHAPE-5.gltf')
useGLTF.preload('/TEAM-B_TEAM-B-SHAPE-6.gltf')
useGLTF.preload('/TEAM-B_TEAM-B-SHAPE-7.gltf')
useGLTF.preload('/TEAM-B_TEAM-B-SHAPE-8.gltf')
useGLTF.preload('/TEAM-B_TEAM-B-SHAPE-9.gltf')
useGLTF.preload('/TEAM-B_TEAM-B-SHAPE-10.gltf')
useGLTF.preload('/TEAM-B_TEAM-B-SHAPE-11.gltf')
useGLTF.preload('/TEAM-B_TEAM-B-SHAPE-12.gltf')

