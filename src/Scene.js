import { useMemo, useRef, useEffect, useState, useCallback } from 'react'
import { useGLTF, Edges } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { applyMaterialToModel, applyGradientMaterial, MATERIALS } from './Materials'
import { createIntersectionSurfaces, mergeModelMeshes, computePlaneIntersection, createSurfaceFromLoop, mergeAndCloseGeometries } from './MeshProcessing'
import * as THREE from 'three'

// Performance: Skip frames for non-critical animations
const FRAME_SKIP = 2 // Update every 2nd frame for particles/gradients

function AnimatedShape({ shape, ...props }) {
  const meshRef = useRef()
  const animationDuration = 1500 // 1.5 seconds
  const isAnimatingRef = useRef(shape.isAnimating)
  
  useEffect(() => {
    if (meshRef.current) {
      meshRef.current.traverse((child) => {
        if (child.isMesh) {
          child.renderOrder = 10000 
          if (child.material) {
            child.material.depthTest = false
            child.material.depthWrite = false
          }
        }
      })
    }
  }, [])
  
  // PERFORMANCE: Only run animation logic when actually animating
  useFrame(() => {
    if (!meshRef.current || !isAnimatingRef.current) return
    
    const elapsed = Date.now() - shape.animationStartTime
    const progress = Math.min(elapsed / animationDuration, 1)
    
    if (progress < 1) {
      const easeProgress = 1 - Math.pow(1 - progress, 3)
      
      const newX = shape.entryPosition[0] + (shape.position[0] - shape.entryPosition[0]) * easeProgress
      const newY = shape.entryPosition[1] + (shape.position[1] - shape.entryPosition[1]) * easeProgress
      const newZ = shape.entryPosition[2] + (shape.position[2] - shape.entryPosition[2]) * easeProgress
      
      meshRef.current.position.set(newX, newY, newZ)
      meshRef.current.rotation.x += 0.02
      meshRef.current.rotation.y += 0.02
    } else {
      // Animation complete - stop running useFrame logic
      meshRef.current.position.set(...shape.position)
      shape.isAnimating = false
      isAnimatingRef.current = false
    }
  })
  
  return (
    <group ref={meshRef}>
      {props.children}
    </group>
  )
}

// Define game box clipping planes based on CITY_GAME.gltf
// Box boundaries in world space - ADJUST THESE TO MATCH YOUR CAGE GEOMETRY
// The cage model is positioned at Y = liftAmount + 0.2 = 1.4
const boxMinX = -19.0   // Left face (adjust if shapes clip outside cage walls)
const boxMaxX = 19.0    // Right face
const boxMinY = 1.5     // Bottom face (lowered to match cage bottom)
const boxMaxY = 72.0    // Top face (raised to match cage top)
const boxMinZ = -11.5   // Back face
const boxMaxZ = 11.5    // Front face

// Clipping planes: normal points outward, clips where normal · point + constant > 0
const clippingPlanes = [
  new THREE.Plane(new THREE.Vector3(-1, 0, 0), boxMinX),
  new THREE.Plane(new THREE.Vector3(1, 0, 0), -boxMaxX),
  new THREE.Plane(new THREE.Vector3(0, -1, 0), boxMinY),
  new THREE.Plane(new THREE.Vector3(0, 1, 0), -boxMaxY),
  new THREE.Plane(new THREE.Vector3(0, 0, -1), boxMinZ),
  new THREE.Plane(new THREE.Vector3(0, 0, 1), -boxMaxZ),
]

function applyMicroJitterToGeometry(geometry) {
  if (!geometry) return;
  
  const positionAttribute = geometry.getAttribute('position');
  if (positionAttribute) {
    const positions = positionAttribute.array;
    // Apply a tiny random offset to vertex positions
    for (let i = 0; i < positions.length; i += 3) {
      positions[i] += (Math.random() - 0.5) * 0.002;
      positions[i + 1] += (Math.random() - 0.5) * 0.002;
      positions[i + 2] += (Math.random() - 0.5) * 0.002;
    }
    positionAttribute.needsUpdate = true;
  }
}

function Model({ url, materialType, useGradient, renderOrder = 0, showOutline = false, outlineColor = '#808080', useClipping = false, ...props }) {
  const { scene } = useGLTF(url);
  const meshRef = useRef();
  const frameCount = useRef(0);
  const intersectionMeshesRef = useRef([]);
  const groupRef = useRef();
  
  // PERFORMANCE FIX: Memoize cloned scene - only clone once per url
  const clonedScene = useMemo(() => {
    const cloned = scene.clone();
    
    // Apply micro jitter once during clone
    cloned.traverse((child) => {
      if (child.isMesh && child.geometry) {
        applyMicroJitterToGeometry(child.geometry);
        
        if (child.material && child.material.clone) {
          const uniqueMaterial = child.material.clone();
          if (!uniqueMaterial.polygonOffset) {
            uniqueMaterial.polygonOffset = true;
            uniqueMaterial.polygonOffsetFactor = renderOrder * 0.1 + 1;
            uniqueMaterial.polygonOffsetUnits = renderOrder * 0.1 + 1;
          }
          child.material = uniqueMaterial;
        }
      }
    });
    
    return cloned;
  }, [scene, renderOrder]);

  // Apply materials once
  useMemo(() => {
    if (useGradient) {
      applyGradientMaterial(clonedScene);
    } else if (materialType && MATERIALS[materialType]) {
      applyMaterialToModel(clonedScene, MATERIALS[materialType], useClipping ? clippingPlanes : null);
    }
  }, [clonedScene, useGradient, materialType, useClipping]);
  
  // Set renderOrder and outlines - only once
  useEffect(() => {
    if (clonedScene) {
      clonedScene.traverse((child) => {
        if (child.isMesh) {
          child.renderOrder = renderOrder;
          
          if (showOutline && !child.userData.hasOutline) {
            const edges = new THREE.EdgesGeometry(child.geometry, 45); // Higher threshold = fewer edge lines
            const lineMaterial = new THREE.LineBasicMaterial({ 
              color: outlineColor, 
              linewidth: outlineColor === '#ffffff' ? 3 : 4, // Increased thickness for building outlines
              toneMapped: false,
              depthTest: outlineColor !== '#ffffff',
              depthWrite: false
            });
            const line = new THREE.LineSegments(edges, lineMaterial);
            line.renderOrder = outlineColor === '#ffffff' ? 10000 : renderOrder + 1;
            child.add(line);
            child.userData.hasOutline = true;
          }
        }
      });
    }
  }, [clonedScene, renderOrder, showOutline, outlineColor]);
  
  // Function to compute and create intersection surfaces
  const updateIntersectionSurfaces = useCallback(() => {
    if (!useClipping || !clonedScene || !meshRef.current || !groupRef.current) return;
    
    // Clear previous intersection meshes
    intersectionMeshesRef.current.forEach(mesh => {
      groupRef.current.remove(mesh);
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) mesh.material.dispose();
    });
    intersectionMeshesRef.current = [];
    
    // Update world matrices to get correct positions
    meshRef.current.updateMatrixWorld(true);
    
    // Collect all meshes with their world transforms
    const meshesWithTransforms = [];
    meshRef.current.traverse((child) => {
      if (child.isMesh && child.geometry) {
        meshesWithTransforms.push({
          geometry: child.geometry,
          matrixWorld: child.matrixWorld.clone()
        });
      }
    });
    
    if (meshesWithTransforms.length === 0) return;
    
    // Merge geometries in world space
    const geometries = meshesWithTransforms.map(({ geometry, matrixWorld }) => {
      const geo = geometry.clone();
      geo.applyMatrix4(matrixWorld);
      return geo;
    });
    
    // Merge all geometries into a single closed mesh
    // This function handles merging, removing duplicate vertices, and ensuring the mesh is closed/watertight
    const mergedGeometry = mergeAndCloseGeometries(geometries);
    
    if (!mergedGeometry) {
      console.warn('Failed to merge geometries');
      return;
    }
    
        // Compute intersections with each clipping plane
        const sectionColor = 0x6BBF3B; // Kawasaki green
        clippingPlanes.forEach((plane) => {
          // Pass clippingPlanes to filter intersection points to only those inside the box
          const loops = computePlaneIntersection(mergedGeometry, plane, clippingPlanes);
          
          loops.forEach((loop) => {
            // Pass clippingPlanes to the surface creation so the material clips the surface
            const surfaceMesh = createSurfaceFromLoop(loop, plane, sectionColor, clippingPlanes);
            if (surfaceMesh) {
              surfaceMesh.renderOrder = renderOrder + 10001; // Above the shape
              groupRef.current.add(surfaceMesh);
              intersectionMeshesRef.current.push(surfaceMesh);
            }
          });
        });
  }, [clonedScene, useClipping, renderOrder]);
  
  // Create intersection surfaces when clipping is enabled
  useEffect(() => {
    if (!useClipping) return;
    
    // Use requestAnimationFrame to ensure scene is positioned
    let rafId = null;
    let timeoutId = setTimeout(() => {
      rafId = requestAnimationFrame(() => {
        updateIntersectionSurfaces();
      });
    }, 100); // Small delay to ensure positioning
    
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      if (rafId) cancelAnimationFrame(rafId);
      intersectionMeshesRef.current.forEach(mesh => {
        if (groupRef.current) {
          groupRef.current.remove(mesh);
        }
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) mesh.material.dispose();
      });
      intersectionMeshesRef.current = [];
    };
  }, [useClipping, updateIntersectionSurfaces, props.position, props.rotation, props.scale]);
  
  
  // PERFORMANCE: Skip frames for gradient updates
  useFrame((state) => {
    if (!meshRef.current || !useGradient) return;
    
    frameCount.current++;
    if (frameCount.current % FRAME_SKIP !== 0) return;
    
    updateGradientTime(meshRef.current, state.clock.elapsedTime);
  });
  
  return (
    <group ref={groupRef}>
      <primitive 
        ref={meshRef}
        object={clonedScene}
        frustumCulled={true}
        {...props}
      />
    </group>
  );
}



// Particle system for atmospheric effects - OPTIMIZED
function Particles() {
  const count = 80 // Reduced from 150
  const meshRef = useRef()
  const frameCount = useRef(0)
  
  const positions = useMemo(
    () =>
      Float32Array.from(
        Array.from({ length: count * 3 }, () => (Math.random() - 0.5) * 200)
      ),
    [count]
  )
  
  // PERFORMANCE: Only update rotation every 3rd frame
  useFrame((state) => {
    if (!meshRef.current) return;
    
    frameCount.current++;
    if (frameCount.current % 3 !== 0) return;
    
    meshRef.current.rotation.y = state.clock.elapsedTime * 0.05;
  })
  
  return (
    <points ref={meshRef} frustumCulled={true}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.3}
        color="#ff0000"
        transparent
        opacity={0.35}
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
  const liftAmount = 1.2
  
  const buildingOffset = liftAmount + 0.05
  const stadiumOffset = buildingOffset + 0.15;
  const virtualBuildingOffset = stadiumOffset + 0.15;
  const proximityOffset = virtualBuildingOffset + 0.15;
  const techOffset = proximityOffset + 0.1;
  const hideOffset = techOffset + 0.1;
  const gameGlassOffset = hideOffset + 0.1;
  const roofOffset = gameGlassOffset + 0.2;
  
  return (
    <group>
      {/* Atmospheric particles */}
      <Particles />
      
      <Model url="/CITY_NY.gltf" materialType="newYork" renderOrder={0} castShadow receiveShadow />
      <Model url="/CITY_NY-G.gltf" materialType="newYork" renderOrder={0} castShadow receiveShadow />
      <Model url="/CITY_TK.gltf" materialType="tokyo" renderOrder={0} castShadow receiveShadow />
      <Model url="/CITY_T-G.gltf" materialType="tokyo" renderOrder={0} castShadow receiveShadow />
      
      <Model 
        url="/CITY_BUILDING.gltf" 
        materialType="newYork" 
        position={[-0.05, buildingOffset, -0.05]} 
        renderOrder={10} 
        showOutline={true} 
        outlineColor="#707070" 
        castShadow 
        receiveShadow 
      />
      
      <Model 
        url="/CITY_STADIUM.gltf" 
        materialType="stadium" 
        position={[-0.1, stadiumOffset, -0.1]} 
        renderOrder={20} 
        castShadow 
        receiveShadow 
      />
      <Model 
        url="/CITY_STADIUM-VURTUAL.gltf" 
        materialType="portal" 
        position={[0.1, stadiumOffset + 0.25, 0.1]} 
        renderOrder={30} 
        castShadow 
        receiveShadow 
      />
      
      <Model 
        url="/CITY_BUILDING-VIRTUAL.gltf" 
        materialType="newYork" 
        position={[0.05, virtualBuildingOffset, 0.05]} 
        renderOrder={40} 
        showOutline={true} 
        outlineColor="#707070" 
        castShadow 
        receiveShadow 
      />
      
      <Model 
        url="/CITY_PROX.gltf" 
        materialType="proximity" 
        position={[0, proximityOffset, 0]} 
        renderOrder={50} 
        showOutline={true} 
        outlineColor="#707070" 
        castShadow 
        receiveShadow 
      />
      
     
      

      <Model 
        url="/CITY_HIDE.gltf" 
        useGradient={true} 
        position={[0, hideOffset - 1.0, 0]}
        scale={[1.2, 0.5, 1.2]}
        renderOrder={-10}
        castShadow={false}       
        receiveShadow={false}
      />
      
      <Model 
        url="/CITY_GAME.glb" 
        materialType="gameGlass" 
        position={[0, liftAmount + 0.2, 0]} 
        renderOrder={9999} 
        showOutline={true} 
        outlineColor="#ffffff" 
        castShadow 
        receiveShadow 
      />
      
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
        renderOrder={10000}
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

