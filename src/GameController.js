import { useState, useCallback, useRef } from 'react'
import * as THREE from 'three'
import { Html } from '@react-three/drei'

export function useGameController() {
  const [gameState, setGameState] = useState({
    currentTeam: 1,
    team1Moves: 12,
    team2Moves: 12,
    team1Score: 0,
    team2Score: 0,
    gameOver: false,
    placedShapes: []
  })
  
  const placedShapesRef = useRef([])
  const boundaryWidth = 38   // Match clipping box width (-19 to 19)
  const boundaryHeight = 56  // Match clipping box height (1.5 to 58)
  const boundaryDepth = 23   // Match clipping box depth (-11.5 to 11.5)
  const gameBoxY = 1.5       // Match clipping box bottom 
  
  const checkCollision = useCallback((position, scale = 1.0) => {
    const padding = 0.5
    const shapeRadius = 2.0 * scale // Approximate shape size
    
    // Create bounding box for new shape
    const newBox = new THREE.Box3(
      new THREE.Vector3(
        position.x - shapeRadius - padding,
        position.y - shapeRadius - padding,
        position.z - shapeRadius - padding
      ),
      new THREE.Vector3(
        position.x + shapeRadius + padding,
        position.y + shapeRadius + padding,
        position.z + shapeRadius + padding
      )
    )
    
    // Check boundary collision (aligned with CITY_GAME)
    const boundaryBox = new THREE.Box3(
      new THREE.Vector3(-boundaryWidth/2, gameBoxY, -boundaryDepth/2),
      new THREE.Vector3(boundaryWidth/2, gameBoxY + boundaryHeight, boundaryDepth/2)
    )
    
    if (!boundaryBox.containsBox(newBox)) {
      return true // Collision with boundary
    }
    
    // Check collision with existing shapes
    for (let shape of placedShapesRef.current) {
      const existingBox = new THREE.Box3(
        new THREE.Vector3(
          shape.position[0] - shapeRadius - padding,
          shape.position[1] - shapeRadius - padding,
          shape.position[2] - shapeRadius - padding
        ),
        new THREE.Vector3(
          shape.position[0] + shapeRadius + padding,
          shape.position[1] + shapeRadius + padding,
          shape.position[2] + shapeRadius + padding
        )
      )
      
      if (newBox.intersectsBox(existingBox)) {
        return true // Collision with existing shape
      }
    }
    
    return false // No collision
  }, [])
  
  // Find a valid random position for a new shape
  const findValidPosition = useCallback((team, maxAttempts = 100) => {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      // Random position within CITY_GAME box
      const x = (Math.random() - 0.5) * (boundaryWidth - 8)
      const y = gameBoxY + 2 + Math.random() * (boundaryHeight - 4) // Within CITY_GAME height
      const z = (Math.random() - 0.5) * (boundaryDepth - 8)
      
      const position = new THREE.Vector3(x, y, z)
      
      if (!checkCollision(position, 0.3)) {
        return [x, y, z]
      }
    }
    
    return null // Could not find valid position
  }, [checkCollision])
  
  // Calculate area coverage on cube faces
  const calculateProjections = useCallback(() => {
    const resolution = 40
    const faces = [
      { axis: 'x', value: boundaryWidth/2 },          // Right
      { axis: 'x', value: -boundaryWidth/2 },         // Left
      { axis: 'y', value: gameBoxY + boundaryHeight }, // Top
      { axis: 'y', value: gameBoxY },                  // Bottom
      { axis: 'z', value: boundaryDepth/2 },           // Front
      { axis: 'z', value: -boundaryDepth/2 }           // Back
    ]
    
    let team1Area = 0
    let team2Area = 0
    const totalArea = resolution * resolution * 6
    
    faces.forEach(face => {
      for (let i = 0; i < resolution; i++) {
        for (let j = 0; j < resolution; j++) {
          const centerY = gameBoxY + boundaryHeight / 2
          const maxDim = Math.max(boundaryWidth, boundaryDepth)
          const uScaled = (i / resolution - 0.5) * maxDim
          const vScaled = (j / resolution - 0.5) * maxDim
          
          let point
          
          if (face.axis === 'x') {
            point = new THREE.Vector3(face.value, uScaled + centerY, vScaled)
          } else if (face.axis === 'y') {
            point = new THREE.Vector3(uScaled, face.value, vScaled)
          } else {
            point = new THREE.Vector3(uScaled, vScaled + centerY, face.value)
          }
          
          // Find closest shape to this point
          let minDistance = Infinity
          let closestTeam = 0
          
          for (let shape of placedShapesRef.current) {
            const shapePos = new THREE.Vector3(...shape.position)
            const distance = point.distanceTo(shapePos)
            if (distance < minDistance) {
              minDistance = distance
              closestTeam = shape.team
            }
          }
          
          // If close enough to a shape, count it
          if (minDistance < boundaryHeight * 0.3) {
            if (closestTeam === 1) team1Area++
            else if (closestTeam === 2) team2Area++
          }
        }
      }
    })
    
    return {
      team1: team1Area,
      team2: team2Area,
      total: totalArea,
      team1Percentage: Math.round(team1Area * 100 / totalArea),
      team2Percentage: Math.round(team2Area * 100 / totalArea)
    }
  }, [])
  
  // Place a shape for the current team
  const placeShape = useCallback((shapeIndex) => {
    if (gameState.gameOver) {
      console.log('Game over')
      return false
    }
    
    const currentMoves = gameState.currentTeam === 1 ? gameState.team1Moves : gameState.team2Moves
    if (currentMoves <= 0) {
      console.log(`No moves left for team ${gameState.currentTeam}`)
      return false
    }
    
    // Find valid position
    const position = findValidPosition(gameState.currentTeam)
    if (!position) {
      console.log('Could not find valid position')
      return false
    }
    
    // Create shape data with animation info
    const entryX = gameState.currentTeam === 1 ? -40 : 40 // Entry from sides
    const newShape = {
      id: `${gameState.currentTeam}-${Date.now()}`,
      team: gameState.currentTeam,
      position: position,
      rotation: [Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI],
      scale: 0.5,
      shapeIndex: shapeIndex,
      isAnimating: true,
      animationStartTime: Date.now(),
      entryPosition: [entryX, position[1], position[2]]
    }
    
    // Add to placed shapes
    placedShapesRef.current.push(newShape)
    
    // Update game state
    const newMoves = gameState.currentTeam === 1 
      ? { team1Moves: gameState.team1Moves - 1 }
      : { team2Moves: gameState.team2Moves - 1 }
    
    const nextTeam = gameState.currentTeam === 1 ? 2 : 1
    
    // Calculate new scores
    const projections = calculateProjections()
    
    // Check if game is over
    const team1MovesLeft = gameState.currentTeam === 1 ? newMoves.team1Moves : gameState.team1Moves
    const team2MovesLeft = gameState.currentTeam === 2 ? newMoves.team2Moves : gameState.team2Moves
    const isGameOver = team1MovesLeft === 0 && team2MovesLeft === 0
    
    setGameState(prev => ({
      ...prev,
      ...newMoves,
      currentTeam: nextTeam,
      team1Score: projections.team1Percentage,
      team2Score: projections.team2Percentage,
      gameOver: isGameOver,
      placedShapes: [...placedShapesRef.current]
    }))
    
    return true
  }, [gameState, findValidPosition, calculateProjections])
  
  // Reset the game
  const resetGame = useCallback(() => {
    placedShapesRef.current = []
    setGameState({
      currentTeam: 1,
      team1Moves: 12,
      team2Moves: 12,
      team1Score: 0,
      team2Score: 0,
      gameOver: false,
      placedShapes: []
    })
  }, [])
  
  // Skip turn
  const skipTurn = useCallback(() => {
    if (gameState.gameOver) return
    
    const nextTeam = gameState.currentTeam === 1 ? 2 : 1
    setGameState(prev => ({
      ...prev,
      currentTeam: nextTeam
    }))
  }, [gameState])
  
  return {
    gameState,
    placeShape,
    resetGame,
    skipTurn
  }
}

// Game state display component
export function GameUI({ gameState, placeShape, resetGame, skipTurn, onPOVClick, currentView }) {
  // Handle POV button click with tracking
  const handlePOVClick = (povKey) => {
    onPOVClick(povKey);
  };

  return (
    <>
      <div className="game-ui">
        <div className="game-panel">
          <h3>GAME CONTROLS</h3>
          <div className="turn-info">
            <div>Current Turn: Team {gameState.currentTeam === 1 ? 'A' : 'B'}</div>
            <div>Team A Moves: {gameState.team1Moves}/12</div>
            <div>Team B Moves: {gameState.team2Moves}/12</div>
          </div>
          
          <div className="score-info">
            <div>Team A Coverage: {gameState.team1Score}%</div>
            <div>Team B Coverage: {gameState.team2Score}%</div>
          </div>
          
          <div className="game-buttons">
            <button onClick={() => placeShape(Math.floor(Math.random() * 12))} disabled={gameState.gameOver}>
              Place Shape
            </button>
            <button onClick={skipTurn} disabled={gameState.gameOver}>
              Skip Turn
            </button>
            <button onClick={resetGame}>
              Reset Game
            </button>
            {currentView !== 'reset' && (
              <button
                className="reset-view-game"
                onClick={() => onPOVClick('reset')}
              >
                Reset View
              </button>
            )}
            
            {/* Add direct POV switch buttons */}
            {currentView === 'newYork' && (
              <button
                className="pov-button tokyo switch-pov"
                onClick={() => onPOVClick('tokyo')}
              >
                SWITCH TO TOKYO
              </button>
            )}
            {currentView === 'tokyo' && (
              <button
                className="pov-button new-york switch-pov"
                onClick={() => onPOVClick('newYork')}
              >
                SWITCH TO LA
              </button>
            )}
          </div>

          {gameState.gameOver && (
            <div className="game-over">
              <h2>GAME OVER</h2>
              <div>
                {gameState.team1Score > gameState.team2Score ? 'Team A Wins!' :
                gameState.team2Score > gameState.team1Score ? 'Team B Wins!' :
                'Draw!'}
              </div>
              <div>{gameState.team1Score}% vs {gameState.team2Score}%</div>
            </div>
          )}
        </div>
      </div>
      
      {/* Show camera view controls only when in default view */}
      {currentView === 'reset' && (
        <div className="pov-buttons">
          <h4>CAMERA VIEWS</h4>
          <div className="pov-button-group">
            <button 
              className="pov-button new-york" 
              onClick={() => onPOVClick('newYork')}
            >
              LA VIEW
            </button>
            <button 
              className="pov-button tokyo" 
              onClick={() => onPOVClick('tokyo')}
            >
              TOKYO VIEW
            </button>
          </div>
        </div>
      )}
      
    
    </>
  )
}
export function HotspotsOverlay({ onPOVClick }) {
  const [activeView, setActiveView] = useState('default');

  const handleSpotClick = (povKey) => {
    onPOVClick(povKey);
    setActiveView(povKey);
  };

  return (
    <div className="hotspot-container">
      {activeView === 'default' && (
        <>
          <div
            className="hotspot new-york"
            style={{
              left: '37%',
              bottom: '50%'
            }}
            onClick={() => handleSpotClick('newYork')}
          >
            <div className="hotspot-circle"></div>
            <div className="hotspot-circle-inner"></div>
            <div className="hotspot-label">LA VIEW</div>
          </div>

          <div
            className="hotspot tokyo"
            style={{
              right: '37%',
              bottom: '50%'
            }}
            onClick={() => handleSpotClick('tokyo')}
          >
            <div className="hotspot-circle"></div>
            <div className="hotspot-circle-inner"></div>
            <div className="hotspot-label">TOKYO VIEW</div>
          </div>
        </>
      )}

      {activeView !== 'default' && (
        <button
          className="reset-view-button"
          onClick={() => {
            onPOVClick('reset');
            setActiveView('default');
          }}
        >
          RESET VIEW
        </button>
      )}
    </div>
  );
}

// 3D-positioned hotspots used inside <Canvas />
export function Hotspots({ onPOVClick, currentView }) {
  const handleSpotClick = (povKey) => {
    onPOVClick(povKey);
  };

  // Don't render hotspots when in a POV view
  const shouldShowHotspots = currentView === 'reset';

  if (!shouldShowHotspots) return null;

  return (
    <>
      {/* New York Hotspot */}
      <mesh position={[-65, 20, 0]}>
        <sphereGeometry args={[0.6, 24, 24]} />
        <meshBasicMaterial visible={false} />
        <Html
          position={[0, 2.2, 0]}
          className="hotspot-3d-container"
          center
          distanceFactor={30}
        >
          <div
            className="hotspot new-york"
            onClick={() => handleSpotClick('newYork')}
            role="button"
            tabIndex={0}
          >
            <div className="hotspot-circle"></div>
            <div className="hotspot-circle-inner"></div>
            <div className="hotspot-label">LA VIEW</div>
          </div>
        </Html>
      </mesh>

      <mesh position={[65, 20, 0]}>
        <sphereGeometry args={[0.6, 24, 24]} />
        <meshBasicMaterial visible={false} />
        <Html
          position={[0, 2.2, 0]}
          className="hotspot-3d-container"
          center
          distanceFactor={30}
        >
          <div
            className="hotspot tokyo"
            onClick={() => handleSpotClick('tokyo')}
            role="button"
            tabIndex={0}
          >
            <div className="hotspot-circle"></div>
            <div className="hotspot-circle-inner"></div>
            <div className="hotspot-label">TOKYO VIEW</div>
          </div>
        </Html>
      </mesh>
    </>
  );
}
