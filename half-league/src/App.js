import { Suspense, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, MeshReflectorMaterial, BakeShadows, ContactShadows, OrthographicCamera, Environment, Stars } from '@react-three/drei'
import { EffectComposer, Bloom, ToneMapping, ChromaticAberration, Vignette, SMAA, Scanline, Noise, DepthOfField } from '@react-three/postprocessing'
import Scene from './Scene'
import { easing } from 'maath'

export default function App() {
  const [enableCameraRig, setEnableCameraRig] = useState(false)
  
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      eventSource={document.getElementById('root')}
      eventPrefix="client"
      orthographic
      gl={{ 
        antialias: true, 
        alpha: false
      }}
      onCreated={({ gl }) => {
        gl.sortObjects = true
        gl.localClippingEnabled = true
      }}>
      {/* Orthographic camera for axonometric view */}
      <OrthographicCamera
        makeDefault
        position={[-90, 150, 80]}
        zoom={8}
        near={-1000}
        far={1000}
      />
      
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
        {/* Vertical ground fog with gradient - fades from ground up */}
        <mesh position={[0, 50, 0]} rotation={[0, 0, 0]}>
          <boxGeometry args={[1200, 100, 1200]} />
          <shaderMaterial
            transparent
            depthWrite={false}
            side={2}
            uniforms={{
              fogColor: { value: [0, 0, 0] },
              fogDensity: { value: 0.95 }
            }}
            vertexShader={`
              varying vec3 vPosition;
              void main() {
                vPosition = position;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }
            `}
            fragmentShader={`
              uniform vec3 fogColor;
              uniform float fogDensity;
              varying vec3 vPosition;
              
              void main() {
                // Calculate vertical gradient (0 at bottom, 1 at top)
                float gradientFactor = (vPosition.y + 50.0) / 100.0;
                gradientFactor = clamp(gradientFactor, 0.0, 1.0);
                
                // Smooth exponential fade from dense at bottom to transparent at top
                float opacity = fogDensity * pow(1.0 - gradientFactor, 2.5);
                
                gl_FragColor = vec4(fogColor, opacity);
              }
            `}
          />
        </mesh>
        
        <Scene />
        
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
        
        {/* Optional camera rig for smooth animations */}
        {enableCameraRig && <CameraRig />}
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

      {/* Camera controls - optimized for orthographic */}
      <OrbitControls
        enablePan={true}
        enableZoom={true}
        enableRotate={true}
        minZoom={5}
        maxZoom={10}
        minPolarAngle={0}
        maxPolarAngle={Math.PI / 2.1}
        target={[0, 0, 0]}
        enableDamping={true}
        dampingFactor={0.05}
      />

      {/* Bake shadows for better performance */}
      <BakeShadows />
    </Canvas>
  )
}

// Camera rig for smooth cinematic movement
function CameraRig() {
  useFrame((state, delta) => {
    // Subtle camera movement based on mouse position and time
    const time = state.clock.elapsedTime * 0.1
    easing.damp3(
      state.camera.position,
      [
        100 + state.pointer.x * 20 + Math.sin(time) * 5,
        200 + state.pointer.y * 10 + Math.cos(time * 0.5) * 3,
        100 + state.pointer.x * 20 + Math.cos(time) * 5
      ],
      0.3,
      delta
    )
    state.camera.lookAt(0, 0, 0)
  })
  return null
}

