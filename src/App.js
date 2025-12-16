import { Suspense, useState, useRef, useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, MeshReflectorMaterial, BakeShadows, ContactShadows, Environment, Stars} from '@react-three/drei'
import { EffectComposer, Bloom, ToneMapping, ChromaticAberration, Vignette, SMAA, Scanline, Noise, DepthOfField } from '@react-three/postprocessing'
import Scene from './Scene'
import { useGameController, GameUI, Hotspots } from './GameController'
import * as THREE from 'three'
import { useCallback } from 'react'

// Set initial perspective camera position and rotation to match orthographic version
function InitialCameraSetup({ controlsRef }) {
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls || !controls.object) return;

    // Immediately set the final top-down position (no close-up first)
    // This avoids the "bounce" caused by a staged position animation.
    controls.object.position.set(0, 900, 40); // high Y = top view, slight Z for perspective
    controls.target.set(0, 0, 0);

    // Polar: small angle -> near top-down (but not exactly 0 to preserve perspective)
    const polar = Math.PI / 22; // ~10°
    // Azimuthal: rotate left a bit
    const azimuthal = -Math.PI / 6;// ~ -15° (left). Use positive for right.

    // If your controls implement these helper methods, use them for clean setting:
    try {
      controls.setPolarAngle(polar);
      controls.setAzimuthalAngle(azimuthal);
    } catch (e) {
      // Fallback if those helpers are not present on this controls instance:
      // convert spherical to Cartesian around target and set camera position instead.
      const radius = controls.object.position.distanceTo(controls.target);
      const x = radius * Math.sin(polar) * Math.cos(azimuthal);
      const z = radius * Math.sin(polar) * Math.sin(azimuthal);
      const y = radius * Math.cos(polar);
      controls.object.position.set(x, y, z);
    }

    // Finalize
    controls.update();
  }, [controlsRef]);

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
      controls.maxPolarAngle = Math.PI / 5;
     controls.minPolarAngle = 0.08; 
      
      controls.minDistance = 1.0
      controls.maxDistance = 250.0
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

  // Add state to track current view for hotspot visibility
  const [currentView, setCurrentView] = useState('reset')
  const [cameraTarget, setCameraTarget] = useState(null)
  const povPositions = {
    newYork: {
      position: [-65, 20, 0],   // Raised higher and not as far back
      lookAt: [0, 55, 0],        // Looking at a slightly lower point
      transition: 2500,          // Increased duration for smoother animation
      isPOV: true
    },
    tokyo: {
      position: [65, 20, 0],    // Symmetrical with NY on other side
      lookAt: [0, 55, 0],         // Same target point
      transition: 2500,          // Increased duration for smoother animation
      isPOV: true
    },
    reset: {
      // Match initial camera animation setup
      position: [0, 900, 40],
      lookAt: [0, 0, 0],
      transition: 2500,  // Longer duration for smoother animation
      isPOV: false
    }
  }
  
  // Handle POV button clicks
  const handlePOVClick = useCallback((povKey) => {
    setCurrentView(povKey) // Update current view for hotspot visibility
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

      controls._isPOV = cameraTarget.isPOV;
      window.dispatchEvent(new Event('pov-changed'));

      const startTime = Date.now()
      const duration = cameraTarget.transition

      const animateCamera = () => {
        const now = Date.now()
        const elapsed = now - startTime
        const progress = Math.min(elapsed / duration, 1)
        
        // Improved easing function - smoother cubic easing
        // Use a combined ease-in-out cubic for more natural movement
        let easeProgress
        if (progress < 0.5) {
          // Ease in during first half
          easeProgress = 4 * Math.pow(progress, 3)
        } else {
          // Ease out during second half
          easeProgress = 1 - Math.pow(-2 * progress + 2, 3) / 2
        }

        camera.position.lerpVectors(startPos, endPos, easeProgress)
        controls.target.lerpVectors(startTarget, endTarget, easeProgress)
        controls.update()

        if (progress < 1) requestAnimationFrame(animateCamera)
        else {
          // Ensure we finish exactly at the target position
          camera.position.copy(endPos)
          controls.target.copy(endTarget)
          controls.update()
          
          // Notify about POV change completion
          window.dispatchEvent(new Event('pov-changed'))
        }
      }

      animateCamera()
    }
  }, [cameraTarget])

  return (
    <>
      <GameUI 
        gameState={gameState} 
        placeShape={placeShape} 
        resetGame={resetGame} 
        skipTurn={skipTurn} 
        onPOVClick={handlePOVClick}
        currentView={currentView} 
      />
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

        {/* Lights - same as before */}
        <ambientLight intensity={0.6} />
        <hemisphereLight intensity={0.7} groundColor="#0a0a15" color="#15152a" />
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
        <pointLight position={[-50, 40, 0]} intensity={7} distance={150} decay={2} color="#4ac4ff" />
        <pointLight position={[-30, 15, 30]} intensity={4} distance={100} decay={2} color="#2d8fe0" />
        <pointLight position={[50, 40, 0]} intensity={7} distance={150} decay={2} color="#3fa2ff" />
        <pointLight position={[30, 15, -30]} intensity={4} distance={100} decay={2} color="#2b7bd1" />
        <pointLight position={[0, 5, 0]} intensity={8} distance={100} decay={2} color="#ffffff" />
        <pointLight position={[-60, 20, -40]} intensity={2.6} distance={120} decay={2} color="#2a8adb" />
        <pointLight position={[60, 20, 40]} intensity={2.6} distance={120} decay={2} color="#276dc0" />

        {/* Main Scene */}
        <Suspense fallback={null}>
          <Scene gameState={gameState} />
          <Environment preset="night" />
          <Stars radius={300} depth={60} count={1000} factor={2} saturation={0} fade speed={0.5} />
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
          <ContactShadows position={[0, 0, 0]} opacity={0.95} scale={200} blur={2} far={50} color="#000000" />
          
          {/* Pass currentView to Hotspots to control visibility */}
          <Hotspots onPOVClick={handlePOVClick} currentView={currentView} />
        </Suspense>

        {/* Post-processing effects - same as before */}
        <EffectComposer disableNormalPass>
          <Bloom 
            luminanceThreshold={0.3} 
            mipmapBlur 
            luminanceSmoothing={0.25} 
            intensity={1.2} 
            radius={0.65}
          />
          <DepthOfField
            focusDistance={0.01}
            focalLength={0.02}
            bokehScale={1.5}
            height={480}
          />
          <ChromaticAberration 
            offset={[0.002, 0.002]}
          />
          <Scanline 
            density={2}
            opacity={0.15}
          />
          <Noise 
            opacity={0.08}
            premultiply
          />
          <Vignette offset={0.5} darkness={0.65} />
          <SMAA />
          <ToneMapping />
        </EffectComposer>

        <OrbitControls
          ref={controlsRef}
          enablePan={true}
          enableZoom={true}
          enableRotate={true}
          minZoom={5}
          maxZoom={10}
          minPolarAngle={0}
          maxPolarAngle={Math.PI / 5} 
          target={[0, 0, 0]}
          enableDamping={true}
          dampingFactor={0.05}
        />

        <CustomOrbitControls controlsRef={controlsRef} />
        <InitialCameraSetup controlsRef={controlsRef} />
        <BakeShadows />
      </Canvas>
    </>
  )
}