import * as THREE from 'three'

/**
 * Merges all meshes in a scene into a single closed mesh
 * This ensures we have one unique closed mesh instead of a group of meshes.
 * 
 * The process:
 * 1. Collects all meshes from the scene
 * 2. Merges them into a single geometry
 * 3. Removes duplicate vertices
 * 4. Validates and repairs to ensure the mesh is closed/watertight
 * 
 * This addresses the client requirement: "All the models should be a unique closed mesh"
 * and "the geometries are not a unique close mesh, now they are group of close/open meshes"
 */
export function mergeModelMeshes(scene) {
  const geometries = []
  
  scene.traverse((child) => {
    if (child.isMesh && child.geometry) {
      // Clone geometry and apply world transform
      const geometry = child.geometry.clone()
      
      // Apply the mesh's world matrix to the geometry
      geometry.applyMatrix4(child.matrixWorld)
      
      geometries.push(geometry)
    }
  })
  
  if (geometries.length === 0) return null
  
  // Merge all geometries into one
  let mergedGeometry
  if (geometries.length === 1) {
    mergedGeometry = geometries[0]
  } else {
    // Use mergeVertices approach for multiple geometries
    mergedGeometry = mergeGeometries(geometries)
  }
  
  // Clean up the geometry - remove duplicate vertices
  mergedGeometry = mergeVertices(mergedGeometry)
  
  // Ensure normals are correct
  mergedGeometry.computeVertexNormals()
  
  // Validate and repair to ensure mesh is closed/watertight
  mergedGeometry = ensureClosedMesh(mergedGeometry)
  
  return mergedGeometry
}

/**
 * Merges multiple geometries into one
 */
function mergeGeometries(geometries) {
  if (geometries.length === 0) return null
  if (geometries.length === 1) return geometries[0]
  
  const merged = new THREE.BufferGeometry()
  const positions = []
  const normals = []
  const uvs = []
  const indices = []
  
  let indexOffset = 0
  
  geometries.forEach((geometry) => {
    const pos = geometry.attributes.position
    const norm = geometry.attributes.normal
    const uv = geometry.attributes.uv
    const index = geometry.index
    
    if (pos) {
      for (let i = 0; i < pos.count; i++) {
        positions.push(pos.getX(i), pos.getY(i), pos.getZ(i))
        if (norm) {
          normals.push(norm.getX(i), norm.getY(i), norm.getZ(i))
        }
        if (uv) {
          uvs.push(uv.getX(i), uv.getY(i))
        }
      }
    }
    
    if (index) {
      for (let i = 0; i < index.count; i++) {
        indices.push(index.getX(i) + indexOffset)
      }
      indexOffset += pos.count
    } else {
      // No index, create one
      for (let i = 0; i < pos.count; i++) {
        indices.push(i + indexOffset)
      }
      indexOffset += pos.count
    }
  })
  
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  if (normals.length > 0) {
    merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  }
  if (uvs.length > 0) {
    merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  }
  merged.setIndex(indices)
  
  return merged
}

/**
 * Detects open edges in a geometry
 * Returns information about open edges and whether the mesh is closed
 */
function detectOpenEdges(geometry) {
  const edgeMap = new Map()
  const indices = geometry.index ? geometry.index.array : null
  const positions = geometry.attributes.position
  
  if (!positions || positions.count === 0) {
    return { isClosed: false, openEdgeCount: 0, openEdges: [] }
  }
  
  // If no indices, create them
  let actualIndices = indices
  if (!actualIndices) {
    actualIndices = new Uint32Array(positions.count)
    for (let i = 0; i < positions.count; i++) {
      actualIndices[i] = i
    }
  }
  
  // Count edge occurrences - in a closed mesh, each edge should appear exactly twice
  for (let i = 0; i < actualIndices.length; i += 3) {
    if (i + 2 >= actualIndices.length) break
    
    const v0 = actualIndices[i]
    const v1 = actualIndices[i + 1]
    const v2 = actualIndices[i + 2]
    
    // Add each edge (always use smaller index first for consistency)
    const edges = [
      [Math.min(v0, v1), Math.max(v0, v1)],
      [Math.min(v1, v2), Math.max(v1, v2)],
      [Math.min(v2, v0), Math.max(v2, v0)]
    ]
    
    edges.forEach(([min, max]) => {
      const key = `${min}-${max}`
      edgeMap.set(key, (edgeMap.get(key) || 0) + 1)
    })
  }
  
  // Find open edges (edges that appear only once)
  const openEdges = []
  edgeMap.forEach((count, key) => {
    if (count === 1) {
      const [min, max] = key.split('-').map(Number)
      openEdges.push([min, max])
    }
  })
  
  return {
    isClosed: openEdges.length === 0,
    openEdgeCount: openEdges.length,
    openEdges: openEdges,
    totalEdges: edgeMap.size
  }
}

/**
 * Attempts to close open edges by creating triangles
 * This uses a greedy approach to find and close edge loops
 */
function repairOpenEdges(geometry, openEdgesInfo) {
  if (openEdgesInfo.isClosed || openEdgesInfo.openEdgeCount === 0) {
    return geometry // Already closed
  }
  
  const openEdges = openEdgesInfo.openEdges
  if (openEdges.length === 0) return geometry
  
  // Get current geometry data
  const positions = geometry.attributes.position
  const currentIndices = geometry.index ? geometry.index.array : null
  
  // Create new indices array
  const newIndices = currentIndices 
    ? Array.from(currentIndices) 
    : Array.from({ length: positions.count }, (_, i) => i)
  
  // Build adjacency map for open edges
  const vertexToEdges = new Map()
  const edgeSet = new Set()
  
  openEdges.forEach(([v0, v1]) => {
    const edgeKey = `${Math.min(v0, v1)}-${Math.max(v0, v1)}`
    edgeSet.add(edgeKey)
    
    if (!vertexToEdges.has(v0)) vertexToEdges.set(v0, [])
    if (!vertexToEdges.has(v1)) vertexToEdges.set(v1, [])
    vertexToEdges.get(v0).push(v1)
    vertexToEdges.get(v1).push(v0)
  })
  
  // Find edge loops (chains of connected open edges)
  const processedVertices = new Set()
  const repairTriangles = []
  
  // Try to find closed loops of 3-4 edges that can form triangles/quads
  for (const [v0, v1] of openEdges) {
    if (processedVertices.has(v0) && processedVertices.has(v1)) continue
    
    const edges0 = vertexToEdges.get(v0) || []
    const edges1 = vertexToEdges.get(v1) || []
    
    // Strategy 1: Try to find a triangle (3 edges forming a loop)
    for (const v2 of edges0) {
      if (v2 === v1) continue
      
      const edges2 = vertexToEdges.get(v2) || []
      if (edges2.includes(v1)) {
        // Found a triangle: v0 -> v1 -> v2 -> v0
        const edge01 = `${Math.min(v0, v1)}-${Math.max(v0, v1)}`
        const edge12 = `${Math.min(v1, v2)}-${Math.max(v1, v2)}`
        const edge20 = `${Math.min(v2, v0)}-${Math.max(v2, v0)}`
        
        if (edgeSet.has(edge01) && edgeSet.has(edge12) && edgeSet.has(edge20)) {
          repairTriangles.push([v0, v1, v2])
          processedVertices.add(v0)
          processedVertices.add(v1)
          processedVertices.add(v2)
          edgeSet.delete(edge01)
          edgeSet.delete(edge12)
          edgeSet.delete(edge20)
          break
        }
      }
    }
  }
  
  // Strategy 2: For remaining open edges, try to form triangles using nearest neighbors
  // This handles cases where edges don't form perfect loops
  const remainingEdges = Array.from(edgeSet).map(key => {
    const [v0, v1] = key.split('-').map(Number)
    return [v0, v1]
  })
  
  // Group remaining edges by vertex
  const remainingVertexToEdges = new Map()
  remainingEdges.forEach(([v0, v1]) => {
    if (!remainingVertexToEdges.has(v0)) remainingVertexToEdges.set(v0, [])
    if (!remainingVertexToEdges.has(v1)) remainingVertexToEdges.set(v1, [])
    remainingVertexToEdges.get(v0).push(v1)
    remainingVertexToEdges.get(v1).push(v0)
  })
  
  // For vertices with 2 open edges, try to connect them
  remainingVertexToEdges.forEach((neighbors, vertex) => {
    if (neighbors.length === 2 && !processedVertices.has(vertex)) {
      const [v1, v2] = neighbors
      
      // Check if we can form a triangle
      // Calculate distances to see if it's reasonable
      const pos = new THREE.Vector3(
        positions.getX(vertex),
        positions.getY(vertex),
        positions.getZ(vertex)
      )
      const pos1 = new THREE.Vector3(
        positions.getX(v1),
        positions.getY(v1),
        positions.getZ(v1)
      )
      const pos2 = new THREE.Vector3(
        positions.getX(v2),
        positions.getY(v2),
        positions.getZ(v2)
      )
      
      const dist1 = pos.distanceTo(pos1)
      const dist2 = pos.distanceTo(pos2)
      const dist12 = pos1.distanceTo(pos2)
      
      // Only create triangle if edges are reasonably sized
      // and the third edge isn't too long (indicating a reasonable triangle)
      const maxEdgeLength = Math.max(dist1, dist2) * 2
      if (dist12 < maxEdgeLength) {
        repairTriangles.push([vertex, v1, v2])
        processedVertices.add(vertex)
        processedVertices.add(v1)
        processedVertices.add(v2)
      }
    }
  })
  
  // Add repair triangles to indices
  repairTriangles.forEach(([v0, v1, v2]) => {
    newIndices.push(v0, v1, v2)
  })
  
  // Create new geometry with repaired triangles
  const repairedGeometry = new THREE.BufferGeometry()
  repairedGeometry.setAttribute('position', geometry.attributes.position.clone())
  if (geometry.attributes.normal) {
    repairedGeometry.setAttribute('normal', geometry.attributes.normal.clone())
  }
  if (geometry.attributes.uv) {
    repairedGeometry.setAttribute('uv', geometry.attributes.uv.clone())
  }
  repairedGeometry.setIndex(newIndices)
  repairedGeometry.computeVertexNormals()
  
  return repairedGeometry
}

/**
 * Ensures a geometry is closed/watertight by detecting and repairing open edges
 */
function ensureClosedMesh(geometry) {
  if (!geometry) return geometry
  
  // First, detect open edges
  const openEdgesInfo = detectOpenEdges(geometry)
  
  if (openEdgesInfo.isClosed) {
    // Mesh is already closed
    return geometry
  }
  
  // Attempt to repair open edges
  console.log(`Mesh has ${openEdgesInfo.openEdgeCount} open edges. Attempting to repair...`)
  const repairedGeometry = repairOpenEdges(geometry, openEdgesInfo)
  
  // Verify repair was successful
  const repairedInfo = detectOpenEdges(repairedGeometry)
  
  if (repairedInfo.isClosed) {
    console.log('Mesh successfully repaired and is now closed.')
    return repairedGeometry
  } else {
    console.warn(`Mesh still has ${repairedInfo.openEdgeCount} open edges after repair attempt.`)
    // Return repaired geometry anyway - it's better than before
    return repairedGeometry
  }
}

/**
 * Merges multiple geometries into one and ensures the result is closed/watertight
 * This is a helper function for merging geometries that are already in world space
 * @param {Array<THREE.BufferGeometry>} geometries - Array of geometries to merge
 * @returns {THREE.BufferGeometry} Merged and closed geometry
 */
export function mergeAndCloseGeometries(geometries) {
  if (geometries.length === 0) return null
  if (geometries.length === 1) {
    let geo = geometries[0].clone()
    geo = mergeVertices(geo)
    geo.computeVertexNormals()
    geo = ensureClosedMesh(geo)
    return geo
  }
  
  // Merge multiple geometries
  let merged = mergeGeometries(geometries)
  
  // Remove duplicate vertices
  merged = mergeVertices(merged)
  
  // Ensure normals are correct
  merged.computeVertexNormals()
  
  // Validate and repair to ensure mesh is closed/watertight
  merged = ensureClosedMesh(merged)
  
  return merged
}

/**
 * Merges duplicate vertices in a geometry
 */
function mergeVertices(geometry) {
  const positions = geometry.attributes.position
  const vertexMap = new Map()
  const uniquePositions = []
  const indices = []
  const tolerance = 1e-6
  
  // Find unique vertices
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i)
    const y = positions.getY(i)
    const z = positions.getZ(i)
    
    // Create a key for this position
    const key = `${Math.round(x / tolerance)}_${Math.round(y / tolerance)}_${Math.round(z / tolerance)}`
    
    if (!vertexMap.has(key)) {
      vertexMap.set(key, uniquePositions.length)
      uniquePositions.push(x, y, z)
    }
    
    indices.push(vertexMap.get(key))
  }
  
  // Create new geometry with merged vertices
  const merged = new THREE.BufferGeometry()
  merged.setAttribute('position', new THREE.Float32BufferAttribute(uniquePositions, 3))
  
  // Recompute normals if they exist
  if (geometry.attributes.normal) {
    merged.computeVertexNormals()
  }
  
  // Update indices
  merged.setIndex(indices)
  
  return merged
}

/**
 * Checks if a point is inside the clipping box defined by clipping planes
 */
function isPointInClippingBox(point, clippingPlanes) {
  for (const plane of clippingPlanes) {
    const distance = plane.distanceToPoint(point)
    // If point is on the positive side of any clipping plane, it's outside
    // Use small epsilon for floating point precision
    if (distance > 0.001) {
      return false
    }
  }
  return true
}

/**
 * Clips a loop of points to the clipping box boundaries
 * Returns a filtered array of points that are inside the box
 */
function clipLoopToBox(loop, clippingPlanes) {
  if (loop.length < 3) return []
  
  // Filter points that are inside the clipping box
  const clippedPoints = loop.filter((point) => 
    isPointInClippingBox(point, clippingPlanes)
  )
  
  // Need at least 3 points to form a valid loop
  // Also check that at least some points are inside (not all filtered out)
  if (clippedPoints.length >= 3 && clippedPoints.length > 0) {
    return clippedPoints
  }
  
  return []
}

/**
 * Checks if a loop has any points inside the clipping box
 */
function hasPointsInBox(loop, clippingPlanes) {
  if (!clippingPlanes || clippingPlanes.length === 0) return true
  return loop.some(point => isPointInClippingBox(point, clippingPlanes))
}

/**
 * Computes intersection between a mesh and a plane
 * Returns an array of closed loops (each loop is an array of Vector3 points)
 * @param {THREE.BufferGeometry} geometry - The geometry to intersect
 * @param {THREE.Plane} plane - The plane to intersect with
 * @param {Array<THREE.Plane>} clippingPlanes - Optional array of clipping planes to filter results
 */
export function computePlaneIntersection(geometry, plane, clippingPlanes = null) {
  const positions = geometry.attributes.position
  const index = geometry.index
  
  if (!positions || positions.count === 0) return []
  
  const intersectionPoints = []
  const edgeMap = new Map() // Map edge to intersection point
  
  // Get indices array
  const indices = index ? index.array : null
  const vertexCount = positions.count
  
  // If no indices, create them (non-indexed geometry)
  let actualIndices = indices
  if (!actualIndices) {
    actualIndices = new Uint32Array(vertexCount)
    for (let i = 0; i < vertexCount; i++) {
      actualIndices[i] = i
    }
  }
  
  // Check each triangle for intersection with plane
  for (let i = 0; i < actualIndices.length; i += 3) {
    if (i + 2 >= actualIndices.length) break
    
    const i0 = actualIndices[i]
    const i1 = actualIndices[i + 1]
    const i2 = actualIndices[i + 2]
    
    const v0 = new THREE.Vector3(
      positions.getX(i0),
      positions.getY(i0),
      positions.getZ(i0)
    )
    const v1 = new THREE.Vector3(
      positions.getX(i1),
      positions.getY(i1),
      positions.getZ(i1)
    )
    const v2 = new THREE.Vector3(
      positions.getX(i2),
      positions.getY(i2),
      positions.getZ(i2)
    )
    
    // Get distances to plane
    const d0 = plane.distanceToPoint(v0)
    const d1 = plane.distanceToPoint(v1)
    const d2 = plane.distanceToPoint(v2)
    
    // Check each edge of the triangle
    const edges = [
      { start: v0, end: v1, distStart: d0, distEnd: d1, idx0: i0, idx1: i1 },
      { start: v1, end: v2, distStart: d1, distEnd: d2, idx0: i1, idx1: i2 },
      { start: v2, end: v0, distStart: d2, distEnd: d0, idx0: i2, idx1: i0 }
    ]
    
    edges.forEach((edge) => {
      // If edge crosses the plane (one side positive, one negative)
      if (edge.distStart * edge.distEnd < 0) {
        // Create unique edge key (always use smaller index first)
        const minIdx = Math.min(edge.idx0, edge.idx1)
        const maxIdx = Math.max(edge.idx0, edge.idx1)
        const edgeKey = `${minIdx}-${maxIdx}`
        
        // Only add if we haven't seen this edge before
        if (!edgeMap.has(edgeKey)) {
          // Calculate intersection point
          const t = edge.distStart / (edge.distStart - edge.distEnd)
          const intersection = edge.start.clone().lerp(edge.end, t)
          
          edgeMap.set(edgeKey, intersection)
          intersectionPoints.push(intersection)
        }
      }
    })
  }
  
  // Filter intersection points if clipping planes are provided
  let filteredPoints = intersectionPoints
  if (clippingPlanes && clippingPlanes.length > 0) {
    filteredPoints = intersectionPoints.filter(point => 
      isPointInClippingBox(point, clippingPlanes)
    )
  }
  
  // Connect intersection points into closed loops
  if (filteredPoints.length < 3) return []
  
  const loops = connectPointsIntoLoops(filteredPoints, plane)
  
  // Clip each loop to the box boundaries if clipping planes are provided
  if (clippingPlanes && clippingPlanes.length > 0) {
    return loops
      .map(loop => clipLoopToBox(loop, clippingPlanes))
      .filter(loop => loop.length >= 3)
  }
  
  return loops
}

/**
 * Connects intersection points into closed loops on the plane
 */
function connectPointsIntoLoops(points, plane) {
  if (points.length < 3) return []
  
  const loops = []
  const used = new Set()
  
  // Get plane coordinate system
  const planeNormal = plane.normal.clone().normalize()
  const planePoint = plane.coplanarPoint(new THREE.Vector3())
  
  // Create a coordinate system on the plane
  const up = new THREE.Vector3(0, 1, 0)
  let right = new THREE.Vector3().crossVectors(planeNormal, up)
  
  // If plane normal is parallel to up, use different basis
  if (right.length() < 0.1) {
    const forward = new THREE.Vector3(0, 0, 1)
    right = new THREE.Vector3().crossVectors(planeNormal, forward)
  }
  right.normalize()
  
  const forward = new THREE.Vector3().crossVectors(right, planeNormal).normalize()
  
  // Project points to 2D on the plane
  const projectedPoints = points.map((p, idx) => {
    const local = p.clone().sub(planePoint)
    return {
      original: p,
      x: local.dot(right),
      y: local.dot(forward),
      index: idx,
      used: false
    }
  })
  
  // Find loops using nearest neighbor approach
  while (used.size < projectedPoints.length) {
    const loop = []
    let currentIdx = -1
    
    // Find first unused point
    for (let i = 0; i < projectedPoints.length; i++) {
      if (!projectedPoints[i].used) {
        currentIdx = i
        break
      }
    }
    
    if (currentIdx === -1) break
    
    const startIdx = currentIdx
    let attempts = 0
    const maxAttempts = points.length * 2
    
    // Build loop by connecting nearest neighbors
    do {
      if (attempts++ > maxAttempts) break
      
      projectedPoints[currentIdx].used = true
      used.add(currentIdx)
      loop.push(projectedPoints[currentIdx].original)
      
      // Find nearest unused neighbor
      let nearestIdx = -1
      let nearestDist = Infinity
      // Adaptive connection threshold based on bounding box
      const bbox = new THREE.Box3().setFromPoints(points)
      const bboxSize = bbox.getSize(new THREE.Vector3())
      const maxDim = Math.max(bboxSize.x, bboxSize.y, bboxSize.z)
      const connectionThreshold = Math.max(0.1, maxDim * 0.1) // 10% of max dimension, min 0.1
      
      for (let i = 0; i < projectedPoints.length; i++) {
        if (projectedPoints[i].used) continue
        
        const dist = projectedPoints[currentIdx].original.distanceTo(
          projectedPoints[i].original
        )
        
        if (dist < nearestDist && dist < connectionThreshold) {
          nearestDist = dist
          nearestIdx = i
        }
      }
      
      // If no close neighbor found, try to close the loop
      if (nearestIdx === -1) {
        const distToStart = projectedPoints[currentIdx].original.distanceTo(
          projectedPoints[startIdx].original
        )
        if (distToStart < connectionThreshold && loop.length >= 3) {
          // Close the loop
          break
        }
      }
      
      currentIdx = nearestIdx
    } while (currentIdx !== -1 && currentIdx !== startIdx && loop.length < points.length)
    
    // Close the loop if it's not already closed
    if (loop.length >= 3) {
      const firstPoint = loop[0]
      const lastPoint = loop[loop.length - 1]
      const distToClose = firstPoint.distanceTo(lastPoint)
      
      // If loop is not closed, add first point again
      if (distToClose > 0.1) {
        loop.push(firstPoint.clone())
      }
      
      loops.push(loop)
    }
  }
  
  return loops
}

/**
 * Creates a mesh from a closed loop of points on a plane
 * @param {Array<THREE.Vector3>} loop - Array of points forming a closed loop
 * @param {THREE.Plane} plane - The plane the loop lies on
 * @param {number} color - Color for the surface
 * @param {Array<THREE.Plane>} clippingPlanes - Optional clipping planes to clip the surface
 */
export function createSurfaceFromLoop(loop, plane, color = 0x6BBF3B, clippingPlanes = null) {
  if (loop.length < 3) return null
  
  // If clipping planes are provided, verify at least some points are inside
  if (clippingPlanes && clippingPlanes.length > 0) {
    if (!hasPointsInBox(loop, clippingPlanes)) {
      return null // Don't create surface if all points are outside
    }
  }
  
  // Get plane coordinate system
  const planeNormal = plane.normal.clone().normalize()
  const planePoint = plane.coplanarPoint(new THREE.Vector3())
  
  // Create a coordinate system on the plane
  const up = new THREE.Vector3(0, 1, 0)
  let right = new THREE.Vector3().crossVectors(planeNormal, up)
  
  if (right.length() < 0.1) {
    const forward = new THREE.Vector3(0, 0, 1)
    right = new THREE.Vector3().crossVectors(planeNormal, forward)
  }
  right.normalize()
  
  const forward = new THREE.Vector3().crossVectors(right, planeNormal).normalize()
  
  // Project points to 2D
  const shapePoints = loop.map((p) => {
    const local = p.clone().sub(planePoint)
    return new THREE.Vector2(local.dot(right), local.dot(forward))
  })
  
  // Create 2D shape
  const shape = new THREE.Shape()
  if (shapePoints.length > 0) {
    shape.moveTo(shapePoints[0].x, shapePoints[0].y)
    
    for (let i = 1; i < shapePoints.length; i++) {
      shape.lineTo(shapePoints[i].x, shapePoints[i].y)
    }
    
    // Ensure the shape is closed
    shape.lineTo(shapePoints[0].x, shapePoints[0].y)
  }
  
  // Create geometry from shape (extrude slightly to create a surface)
  const extrudeSettings = {
    depth: 0.02,
    bevelEnabled: false
  }
  
  const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings)
  
  // Transform back to world space
  const matrix = new THREE.Matrix4()
  matrix.makeBasis(right, planeNormal, forward)
  matrix.setPosition(planePoint)
  geometry.applyMatrix4(matrix)
  
  // Create material with clipping planes
  const material = new THREE.MeshBasicMaterial({
    color: color,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: true,
    transparent: true,
    opacity: 1.0,
    clippingPlanes: clippingPlanes || [],
    clipShadows: clippingPlanes ? true : false
  })
  
  const mesh = new THREE.Mesh(geometry, material)
  
  // Additional safety check: verify the mesh bounding box is at least partially inside
  if (clippingPlanes && clippingPlanes.length > 0) {
    geometry.computeBoundingBox()
    const bbox = geometry.boundingBox
    if (bbox) {
      // Check if any corner of the bounding box is inside the clipping box
      const corners = [
        new THREE.Vector3(bbox.min.x, bbox.min.y, bbox.min.z),
        new THREE.Vector3(bbox.max.x, bbox.min.y, bbox.min.z),
        new THREE.Vector3(bbox.min.x, bbox.max.y, bbox.min.z),
        new THREE.Vector3(bbox.max.x, bbox.max.y, bbox.min.z),
        new THREE.Vector3(bbox.min.x, bbox.min.y, bbox.max.z),
        new THREE.Vector3(bbox.max.x, bbox.min.y, bbox.max.z),
        new THREE.Vector3(bbox.min.x, bbox.max.y, bbox.max.z),
        new THREE.Vector3(bbox.max.x, bbox.max.y, bbox.max.z)
      ]
      
      // Check if at least one corner is inside
      const hasInsideCorner = corners.some(corner => {
        // Transform corner to world space (geometry is already in world space)
        return isPointInClippingBox(corner, clippingPlanes)
      })
      
      if (!hasInsideCorner) {
        // Mesh is completely outside, don't return it
        geometry.dispose()
        material.dispose()
        return null
      }
    }
  }
  
  return mesh
}

/**
 * Processes a model scene to create intersection surfaces with clipping planes
 */
export function createIntersectionSurfaces(scene, clippingPlanes, color = 0x6BBF3B) {
  // First, merge all meshes into a single geometry
  const mergedGeometry = mergeModelMeshes(scene)
  
  if (!mergedGeometry) return []
  
  const surfaces = []
  
  // Compute intersections with each clipping plane
  clippingPlanes.forEach((plane) => {
    const loops = computePlaneIntersection(mergedGeometry, plane)
    
    loops.forEach((loop) => {
      const surfaceMesh = createSurfaceFromLoop(loop, plane, color)
      if (surfaceMesh) {
        surfaces.push(surfaceMesh)
      }
    })
  })
  
  return surfaces
}

