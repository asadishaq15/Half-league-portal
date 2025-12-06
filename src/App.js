import { Suspense, useState, useRef, useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, MeshReflectorMaterial, BakeShadows, ContactShadows, Environment, Stars } from '@react-three/drei'
import { EffectComposer, Bloom, ToneMapping, ChromaticAberration, Vignette, SMAA, Scanline, Noise, DepthOfField } from '@react-three/postprocessing'
import Scene from './Scene'
import { useGameController, GameUI, Hotspots } from './GameController'
import * as THREE from 'three'
import { useCallback } from 'react'

// Set initial perspective camera position and rotation to match orthographic version
function InitialCameraSetup({ controlsRef }) {
  const [animationStarted, setAnimationStarted] = useState(false);
  
  useEffect(() => {
    // Wait one frame to ensure camera/controls are initialized
    const timer = setTimeout(() => {
      // Get the camera from the controls ref if available
      const controls = controlsRef.current;
      if (controls && controls.object) {
        // Start with a more zoomed-in position (closer to the scene)
        controls.object.position.set(0, 200, 100);
        
        // Rotate a bit more to the right (increase azimuthal angle)
        // Math.PI/4 = 45 degrees, Math.PI/3 = 60 degrees
        controls.setAzimuthalAngle(Math.PI / 3); // Rotated more to the right
        
        // Set polar angle to give better perspective view
        controls.setPolarAngle(Math.PI / 5);
        controls.update();
        
        // Start animation after initial position is set
        setAnimationStarted(true);
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [controlsRef]);
  
  // Animate from zoomed-in to default position
  useEffect(() => {
    if (!animationStarted) return;
    
    const controls = controlsRef.current;
    if (!controls || !controls.object) return;
    
    const startPos = controls.object.position.clone();
    const endPos = new THREE.Vector3(0, 300, 150); // Your default final position
    
    const startTime = Date.now();
    const duration = 2500; // 2.5 seconds for smooth animation
    
    const animateCamera = () => {
      const now = Date.now();
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // Cubic easing for smooth motion
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      
      // Interpolate position
      controls.object.position.x = startPos.x + (endPos.x - startPos.x) * easeProgress;
      controls.object.position.y = startPos.y + (endPos.y - startPos.y) * easeProgress;
      controls.object.position.z = startPos.z + (endPos.z - startPos.z) * easeProgress;
      
      controls.update();
      
      if (progress < 1) {
        requestAnimationFrame(animateCamera);
      }
    };
    
    animateCamera();
    
    // Cleanup
    return () => {};
  }, [animationStarted, controlsRef]);
  
  return null;
}

// Optionally configure OrbitControls settings
function CustomOrbitControls({ controlsRef }) {
  useEffect(() => {
    if (controlsRef.current) {
      const controls = controlsRef.current
      controls.enableDamping = true
      controls.dampingFactor = 0.05
      controls.screenSpacePanning = true
      
      // Increase range to allow looking up more
      controls.maxPolarAngle = Math.PI / 2.5
      controls.minPolarAngle = 0
      
      controls.minDistance = 1.0
      controls.maxDistance = 200.0
      controls.zoomSpeed = 1.8
      controls.rotateSpeed = 0.7
      controls.enableZoom = true
      controls.panSpeed = 1.8
      
      // Temporarily disable these constraints when in POV mode
      const updatePOVConstraints = () => {
        if (controlsRef.current) {
          // Store whether we're in a POV
          const isPOV = controlsRef.current._isPOV;
          
          // If in POV, use different constraints
          if (isPOV) {
            // Disable panning and zooming in POV mode
            controls.enablePan = false;
            controls.enableZoom = false;
            controls.enableRotate = false;
            // Allow more freedom to look around
            controls.maxPolarAngle = Math.PI;
            controls.minPolarAngle = 0;
            
            // Optionally adjust rotation speed for more precise control
            controls.rotateSpeed = 0.5;
          } else {
            // Re-enable all controls in normal view
            controls.enablePan = true;
            controls.enableZoom = true;
            controls.enableRotate = true;
            
            // Return to default view constraints
            controls.maxPolarAngle = Math.PI / 2.5;
            controls.minPolarAngle = 0;
            controls.rotateSpeed = 0.7;
          }
          
          // Update controls with new settings
          controls.update();
        }
      }
      
      updatePOVConstraints();
      
      // Add event listener for constraint updates
      window.addEventListener('pov-changed', updatePOVConstraints);
      return () => {
        window.removeEventListener('pov-changed', updatePOVConstraints);
      };
    }
  }, [controlsRef])
  return null
}

export default function App() {
  const [enableCameraRig, setEnableCameraRig] = useState(false)
  const { gameState, placeShape, resetGame, skipTurn } = useGameController()
  const controlsRef = useRef()

  const [cameraTarget, setCameraTarget] = useState(null)
  const povPositions = {
    newYork: {
      position: [-65, 20, 0],   // Raised higher and not as far back
      lookAt: [0, 35, 0],        // Looking at a slightly lower point
      transition: 2000,
      isPOV: true
    },
    tokyo: {
      position: [65, 20, 0],    // Symmetrical with NY on other side
      lookAt: [0, 35, 0],         // Same target point
      transition: 2000,
      isPOV: true
    },
    reset: {
      position: [0, 300, 150],
      lookAt: [0, 0, 0],
      transition: 2000,
      isPOV: false  // Explicitly mark this as NOT a POV view
    }
  }
  // Handle POV button clicks
  const handlePOVClick = useCallback((povKey) => {
    setCameraTarget(povPositions[povKey])
  }, [])

  useEffect(() => {
    if (cameraTarget && controlsRef.current) {
      const controls = controlsRef.current
      const camera = controls.object
      const startPos = camera.position.clone()
      const startTarget = controls.target.clone()
      const endPos = new THREE.Vector3(...cameraTarget.position)
      const endTarget = new THREE.Vector3(...cameraTarget.lookAt)
      
      // Mark if we're going to a POV position based on the target's isPOV property
      controls._isPOV = cameraTarget.isPOV;
      
      // Dispatch event to update constraints
      window.dispatchEvent(new Event('pov-changed'));
      
      const startTime = Date.now()
      const duration = cameraTarget.transition
      
      const animateCamera = () => {
        const now = Date.now()
        const elapsed = now - startTime
        const progress = Math.min(elapsed / duration, 1)
        
        // Cubic easing for smooth motion
        const easeProgress = 1 - Math.pow(1 - progress, 3)
        
        // Interpolate position
        camera.position.x = startPos.x + (endPos.x - startPos.x) * easeProgress
        camera.position.y = startPos.y + (endPos.y - startPos.y) * easeProgress
        camera.position.z = startPos.z + (endPos.z - startPos.z) * easeProgress
        
        // Interpolate target
        controls.target.x = startTarget.x + (endTarget.x - startTarget.x) * easeProgress
        controls.target.y = startTarget.y + (endTarget.y - startTarget.y) * easeProgress
        controls.target.z = startTarget.z + (endTarget.z - startTarget.z) * easeProgress
        
        controls.update()
        
        if (progress < 1) {
          requestAnimationFrame(animateCamera)
        } else {
          // Ensure constraints are applied after animation completes
          window.dispatchEvent(new Event('pov-changed'));
        }
      }
      
      animateCamera()
    }
  }, [cameraTarget, povPositions])
  

  return (
    <>
      <GameUI 
        gameState={gameState} 
        placeShape={placeShape} 
        resetGame={resetGame} 
        skipTurn={skipTurn} 
        onPOVClick={handlePOVClick} 
      />
        <Hotspots onPOVClick={handlePOVClick} />
      <Canvas
        shadows
        dpr={[1, 1.5]}
        eventSource={document.getElementById('root')}
        eventPrefix="client"
        gl={{ 
          antialias: true,
          alpha: false,
          logarithmicDepthBuffer: true, 
          precision: "highp",            
        }}
        onCreated={({ gl }) => {
          gl.sortObjects = false;      
          gl.localClippingEnabled = true;
          gl.clearDepth();
        }}
        camera={{
          // Updated default camera position to be further back
          position: [0, 350, 150],
          fov: 60,
          near: 0.1,
          // Increased far plane to ensure visibility at greater distances
          far: 2000,
        }}
      >
        {/* Background - Pure black for dramatic sci-fi look */}
        <color attach="background" args={['#000000']} />
        <fog attach="fog" args={['#000000', 150, 400]} />

        {/* Lights - Homogeneous lighting that doesn't change with camera rotation */}
        <ambientLight intensity={0.6} />
        <hemisphereLight intensity={0.7} groundColor="#0a0a15" color="#15152a" />

        {/* Focused spotlights on central portal area - INTENSE */}
        <spotLight 
          position={[0, 80, 0]} 
          angle={0.6} 
          penumbra={0.8} 
          intensity={10} 
          distance={150}
          target-position={[0, 0, 0]}
          castShadow
          color="#ffffff"
        />

        {/* Warm accent light from NY side - stronger for reflections */}
        <pointLight position={[-50, 40, 0]} intensity={7} distance={150} decay={2} color="#4ac4ff" />
        <pointLight position={[-30, 15, 30]} intensity={4} distance={100} decay={2} color="#2d8fe0" />

        {/* Warm accent light from Tokyo side - stronger for reflections */}
        <pointLight position={[50, 40, 0]} intensity={7} distance={150} decay={2} color="#3fa2ff" />
        <pointLight position={[30, 15, -30]} intensity={4} distance={100} decay={2} color="#2b7bd1" />

        {/* Central uplighting for drama */}
        <pointLight position={[0, 5, 0]} intensity={8} distance={100} decay={2} color="#ffffff" />

        {/* Rim lights for depth on buildings */}
        <pointLight position={[-60, 20, -40]} intensity={2.6} distance={120} decay={2} color="#2a8adb" />
        <pointLight position={[60, 20, 40]} intensity={2.6} distance={120} decay={2} color="#276dc0" />

        {/* Main Scene */}
        <Suspense fallback={null}>
          <Scene gameState={gameState} />

          {/* Environment map for reflections */}
          <Environment preset="night" />

          {/* Subtle stars for space atmosphere */}
          <Stars radius={300} depth={60} count={1000} factor={2} saturation={0} fade speed={0.5} />

          {/* Ground plane with intense reflections - ultra dark wet surface */}
          <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
            <planeGeometry args={[500, 500]} />
            <MeshReflectorMaterial
              blur={[400, 100]}
              resolution={2048}
              mixBlur={1}
              mixStrength={800}
              roughness={0.05}
              depthScale={2.5}
              minDepthThreshold={0.1}
              maxDepthThreshold={2.5}
              color="#000000"
              metalness={1.0}
              mirror={1.0}
            />
          </mesh>

          {/* Contact shadows for dramatic depth */}
          <ContactShadows position={[0, 0, 0]} opacity={0.95} scale={200} blur={2} far={50} color="#000000" />
        </Suspense>

        {/* Post-processing effects - Vintage CRT look with depth */}
        <EffectComposer disableNormalPass>
          <Bloom 
            luminanceThreshold={0.3} 
            mipmapBlur 
            luminanceSmoothing={0.25} 
            intensity={1.2} 
            radius={0.65}
          />
          {/* Depth of field for subtle cinematic focus */}
          <DepthOfField
            focusDistance={0.01}
            focalLength={0.02}
            bokehScale={1.5}
            height={480}
          />
          {/* Chromatic aberration for vintage distortion */}
          <ChromaticAberration 
            offset={[0.002, 0.002]}
          />
          {/* Heavy scanline for vintage CRT feel */}
          <Scanline 
            density={2}
            opacity={0.15}
          />
          {/* Film grain noise */}
          <Noise 
            opacity={0.08}
            premultiply
          />
          {/* Vignette */}
          <Vignette offset={0.5} darkness={0.65} />
          {/* Anti-aliasing */}
          <SMAA />
          <ToneMapping />
        </EffectComposer>

        {/* Camera controls with enhanced settings */}
        <OrbitControls
          ref={controlsRef}
          enablePan={true}
          enableZoom={true}
          enableRotate={true}
          minZoom={5}
          maxZoom={10}
          minPolarAngle={0}
          maxPolarAngle={Math.PI / 3}
          target={[0, 0, 0]}
          enableDamping={true}
          dampingFactor={0.05}
        />

        {/* Set OrbitControls settings */}
        <CustomOrbitControls controlsRef={controlsRef} />

        {/* Set initial camera position/rotation to match ortho */}
        <InitialCameraSetup controlsRef={controlsRef} />

        {/* Bake shadows for better performance */}
        <BakeShadows />
      </Canvas>
    </>
  )
}