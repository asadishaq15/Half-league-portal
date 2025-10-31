import { useMemo, useRef, useEffect, useState } from 'react'
import { useGLTF, Edges } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { applyMaterialToModel, applyGradientMaterial, MATERIALS } from './Materials'
import * as THREE from 'three'

// Animated shape component with entry animation
function AnimatedShape({ shape, ...props }) {
  const meshRef = useRef()
  const [currentPos, setCurrentPos] = useState(shape.entryPosition || shape.position)
  const animationDuration = 1500 // 1.5 seconds
  
  useFrame((state) => {
    if (!meshRef.current || !shape.isAnimating) return
    
    const elapsed = Date.now() - shape.animationStartTime
    const progress = Math.min(elapsed / animationDuration, 1)
    
    if (progress < 1) {
      // Eased animation from entry to final position
      const easeProgress = 1 - Math.pow(1 - progress, 3) // Ease out cubic
      
      const newX = shape.entryPosition[0] + (shape.position[0] - shape.entryPosition[0]) * easeProgress
      const newY = shape.entryPosition[1] + (shape.position[1] - shape.entryPosition[1]) * easeProgress
      const newZ = shape.entryPosition[2] + (shape.position[2] - shape.entryPosition[2]) * easeProgress
      
      meshRef.current.position.set(newX, newY, newZ)
      
      // Add rotation during entry
      meshRef.current.rotation.x += 0.02
      meshRef.current.rotation.y += 0.02
    } else {
      // Animation complete
      meshRef.current.position.set(...shape.position)
      shape.isAnimating = false
    }
  })
  
  return (
    <group ref={meshRef}>
      {props.children}
    </group>
  )
}

// Define game box clipping planes based on CITY_GAME.gltf
// Box boundaries in world space
const boxMinX = -20.0   // Left face
const boxMaxX = 20.0    // Right face
const boxMinY = 35.0    // Bottom face
const boxMaxY = 59.0    // Top face (35 + 24)
const boxMinZ = -12.5   // Back face
const boxMaxZ = 12.5    // Front face

// Clipping planes: normal · point + constant = 0
// Plane clips where: normal · point + constant > 0 (outside/clipped)
// Normal points OUTWARD (away from visible region) for proper clipping
const clippingPlanes = [
  new THREE.Plane(new THREE.Vector3(-1, 0, 0), boxMinX),    // Left face at X=-20 (clips X < -20)
  new THREE.Plane(new THREE.Vector3(1, 0, 0), -boxMaxX),    // Right face at X=20 (clips X > 20)
  new THREE.Plane(new THREE.Vector3(0, -1, 0), boxMinY),    // Bottom face at Y=35 (clips Y < 35)
  new THREE.Plane(new THREE.Vector3(0, 1, 0), -boxMaxY),    // Top face at Y=59 (clips Y > 59)
  new THREE.Plane(new THREE.Vector3(0, 0, -1), boxMinZ),    // Back face at Z=-12.5 (clips Z < -12.5)
  new THREE.Plane(new THREE.Vector3(0, 0, 1), -boxMaxZ),    // Front face at Z=12.5 (clips Z > 12.5)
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
          
          // Add outline if requested (optimized - only once)
          if (showOutline && !child.userData.hasOutline) {
            const edges = new THREE.EdgesGeometry(child.geometry, 30) // Higher threshold = fewer lines
            const lineMaterial = new THREE.LineBasicMaterial({ 
              color: outlineColor, 
              linewidth: outlineColor === '#ffffff' ? 3 : 2,
              toneMapped: false,
              depthTest: outlineColor === '#ffffff' ? false : true, // Only white always on top
              depthWrite: false
            })
            const line = new THREE.LineSegments(edges, lineMaterial)
            line.renderOrder = outlineColor === '#ffffff' ? 10000 : renderOrder + 1
            child.add(line)
            child.userData.hasOutline = true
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

export default function Scene({ gameState }) {
  // Vertical offset to prevent z-fighting
  const liftAmount = 0.5
  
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
      
      {/* City Models - New York material with subtle outlines - BELOW game cage */}
      <Model url="/CITY_BUILDING.gltf" materialType="newYork" position={[-0.05, liftAmount, -0.05]} renderOrder={1} showOutline={true} outlineColor="#707070" castShadow receiveShadow />
      
      {/* Stadium Models - Below game layer */}
      <Model url="/CITY_STADIUM.gltf" materialType="stadium" position={[-0.1, liftAmount, -0.1]} renderOrder={2} castShadow receiveShadow />
      <Model url="/CITY_STADIUM-VURTUAL.gltf" materialType="portal" position={[0.1, liftAmount + 0.25, 0.1]} renderOrder={3} castShadow receiveShadow />
      
      {/* Virtual building - New York material with subtle outline - BELOW game cage */}
      <Model url="/CITY_BUILDING-VIRTUAL.gltf" materialType="newYork" position={[0.05, liftAmount + 0.35, 0.05]} renderOrder={1} showOutline={true} outlineColor="#707070" castShadow receiveShadow />
      
      {/* Proximity buildings - Transparent glass with subtle gray outlines - BELOW game cage */}
      <Model url="/CITY_PROX.gltf" materialType="proximity" position={[0, liftAmount + 0.1, 0]} renderOrder={1} showOutline={true} outlineColor="#707070" castShadow receiveShadow />
      
      {/* Tech elements - Drones with cyan glow - Very transparent, render last */}
      <Model url="/CITY_DRONES-SIMPLE.gltf" materialType="tech" position={[0, liftAmount + 0.05, 0]} renderOrder={20} castShadow receiveShadow />
      
      {/* Hide split with gradient - warm iridescent divider */}
      <Model url="/CITY_HIDE.gltf" useGradient={true} position={[0, liftAmount + 0.15, 0]} renderOrder={12} castShadow receiveShadow />
      
      {/* Game glass and roof - ABSOLUTE TOP LAYER with bright white outlines - ALWAYS VISIBLE ON TOP */}
      <Model url="/CITY_GAME.gltf" materialType="gameGlass" position={[0, liftAmount + 0.2, 0]} renderOrder={9999} showOutline={true} outlineColor="#ffffff" castShadow receiveShadow />
      <Model url="/CITY_ROOF.gltf" materialType="newYork" position={[0, liftAmount + 0.3, 0]} renderOrder={9999} showOutline={false} castShadow receiveShadow />
      
      {/* Dynamic Game Shapes - Rendered from game state with animations - TOP PRIORITY */}
      {gameState && gameState.placedShapes && gameState.placedShapes.map((shape) => {
        const shapeUrl = shape.team === 1 
          ? `/TEAM-A_TEAM-A-SHAPE-${(shape.shapeIndex % 12) + 1}.gltf`
          : `/TEAM-B_TEAM-B-SHAPE-${(shape.shapeIndex % 12) + 1}.gltf`
        
        return (
          <AnimatedShape key={shape.id} shape={shape}>
            <Model
              url={shapeUrl}
              materialType={shape.team === 1 ? 'teamA' : 'teamB'}
              position={[0, 0, 0]}
              rotation={shape.rotation}
              scale={shape.scale}
              renderOrder={9998}
              showOutline={false}
              useClipping={true}
              castShadow
              receiveShadow
            />
            
          </AnimatedShape>
        )
      })}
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

