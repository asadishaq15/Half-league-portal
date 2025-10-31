// Compatibility: TweenMax is now GSAP
const TweenMax = gsap;

//----------------------------------------------------------------- BLACK AND WHITE FILTER
var isBlackAndWhite = false; // Toggle flag for black and white filter

function toggleBlackAndWhite() {
    isBlackAndWhite = !isBlackAndWhite;
    if (isBlackAndWhite) {
        renderer.domElement.style.filter = 'grayscale(100%)';
        console.log('Black and white filter: ON');
    } else {
        renderer.domElement.style.filter = 'grayscale(0%)';
        console.log('Black and white filter: OFF');
    }
}

// Keyboard shortcut: Press 'B' to toggle black and white filter
window.addEventListener('keydown', function(event) {
    if (event.key === 'b' || event.key === 'B') {
        toggleBlackAndWhite();
    }
});

//----------------------------------------------------------------- DEVICE DETECTION
var isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
console.log('isMobile:', isMobile);

// Three JS Template
//----------------------------------------------------------------- BASIC parameters
var renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setSize( window.innerWidth, window.innerHeight );

if (window.innerWidth > 800) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.needsUpdate = true;
    //renderer.toneMapping = THREE.ReinhardToneMapping;
    //console.log(window.innerWidth);
};
//---

document.body.appendChild( renderer.domElement );

// Apply initial black and white filter if flag is set to true
if (isBlackAndWhite) {
    renderer.domElement.style.filter = 'grayscale(100%)';
    console.log('Black and white filter: ON (initial)');
}

window.addEventListener('resize', onWindowResize, false);
function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize( window.innerWidth, window.innerHeight );
};

var camera = new THREE.PerspectiveCamera( 20, window.innerWidth / window.innerHeight, 1, 500 );

// Bird's eye view - high up looking down
camera.position.set(0, 18, 10);

var scene = new THREE.Scene();
var city = new THREE.Object3D();
var smoke = new THREE.Object3D();
var town = new THREE.Object3D();

// Rotate city for dynamic angle
city.rotation.y = Math.PI / 8; // 45 degrees for interesting perspective

var createCarPos = true;
var uSpeed = 0.00025; // Half speed (was 0.0005)

//----------------------------------------------------------------- FOG background

// Blue fog
var setcolor = 0x001a4d; // Dark blue fog
//var setcolor = 0x330000; // Dark red fog
//var setcolor = 0x000000; // Black
//var setcolor = 0x000d26; // Much darker blue
//var setcolor = 0x003d99; // Darker electric blue
//var setcolor = 0x0066ff; // Original electric blue
//var setcolor = 0x002d6e; // Even darker blue

scene.background = new THREE.Color(setcolor);
scene.fog = new THREE.Fog(setcolor, 8, 18); // Less thick
//scene.fog = new THREE.FogExp2(setcolor, 0.05);
//----------------------------------------------------------------- RANDOM Function
function mathRandom(num = 8) {
    var numValue = - Math.random() * num + Math.random() * num;
    return numValue;
};
//----------------------------------------------------------------- CHANGE bluilding colors
var setTintNum = true;
function setTintColor() {
    if (setTintNum) {
        setTintNum = false;
        var setColor = 0x000000; // Black buildings
    } else {
        setTintNum = true;
        var setColor = 0x000000; // Black buildings
    };
    //setColor = 0x222222;
    return setColor;
};

//----------------------------------------------------------------- CREATE City

function init() {
    var segments = 2;
    for (var i = 1; i<200; i++) { // Optimized for performance (was 350)
        var geometry = new THREE.BoxGeometry(1,1,1,segments,segments,segments);
        var material = new THREE.MeshStandardMaterial({
            color:setTintColor(),
            wireframe:false,
            //opacity:0.9,
            //transparent:true,
            //roughness: 0.3,
            //metalness: 1,
            //shading: THREE.SmoothShading,
            //shading:THREE.FlatShading,
            side:THREE.DoubleSide});
        var wmaterial = new THREE.MeshLambertMaterial({
            color:0xFFFFFF,
            wireframe:true,
            transparent:true,
            opacity: 0.03,
            side:THREE.DoubleSide/*,
            shading:THREE.FlatShading*/});

        var cube = new THREE.Mesh(geometry, material);
        var wire = new THREE.Mesh(geometry, wmaterial);
        var floor = new THREE.Mesh(geometry, material);
        var wfloor = new THREE.Mesh(geometry, wmaterial);
        
        // Removed wireframe - clean solid buildings
        // cube.add(wfloor);
        cube.castShadow = true;
        cube.receiveShadow = true;
        cube.rotationValue = 0.1+Math.abs(mathRandom(8));
        
        // Add billboard face with gradient texture (one side of building)
        var billboardGeometry = new THREE.PlaneGeometry(1, 1);
        
        // Create canvas for gradient
        var canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        var ctx = canvas.getContext('2d');
        
        // Create vibrant pink-to-cyan gradient
        var gradient = ctx.createRadialGradient(canvas.width/2, canvas.height/2, 0, canvas.width/2, canvas.height/2, canvas.width/2);
        gradient.addColorStop(0, '#ff0080');    // Hot pink center
        gradient.addColorStop(0.3, '#ff00ff');  // Magenta
        gradient.addColorStop(0.6, '#00ffff');  // Cyan
        gradient.addColorStop(1, '#00ff88');    // Green-cyan edge
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Create texture from canvas
        var texture = new THREE.CanvasTexture(canvas);
        
        var billboardMaterial = new THREE.MeshStandardMaterial({
            map: texture,
            transparent: true,
            opacity: 1.0,
            side: THREE.FrontSide,
            emissive: 0xffffff, // Glowing effect
            emissiveMap: texture,
            emissiveIntensity: 2.0,
            metalness: 0,
            roughness: 1
        });
        var billboard = new THREE.Mesh(billboardGeometry, billboardMaterial);
        
        // Randomize which face gets the billboard (front, back, left, or right)
        var randomFace = Math.floor(Math.random() * 4);
        if (randomFace === 0) {
            // Front face
            billboard.position.z = 0.501;
        } else if (randomFace === 1) {
            // Back face
            billboard.position.z = -0.501;
            billboard.rotation.y = Math.PI;
        } else if (randomFace === 2) {
            // Left face
            billboard.position.x = -0.501;
            billboard.rotation.y = Math.PI / 2;
        } else {
            // Right face
            billboard.position.x = 0.501;
            billboard.rotation.y = -Math.PI / 2;
        }
        
        billboard.renderOrder = 2;
        cube.add(billboard);
        
        // Store references for animation
        cube.billboardMaterial = billboardMaterial;
        cube.billboardCanvas = canvas;
        cube.billboardCtx = ctx;
        cube.billboardTexture = texture;
        cube.edgeAnimOffset = Math.random() * Math.PI * 2;
        
        //floor.scale.x = floor.scale.z = 1+mathRandom(0.33);
        floor.scale.y = 0.05;//+mathRandom(0.5);
        cube.scale.y = 1.0+Math.abs(mathRandom(20)); // Some taller standout buildings (was 15)
        //gsap.to(cube.scale, 1, {y:cube.rotationValue, repeat:-1, yoyo:true, delay:i*0.005, ease:"power1.inOut"});
        /*cube.setScale = 0.1+Math.abs(mathRandom());
        
        gsap.to(cube.scale, 4, {y:cube.setScale, ease:"elastic.inOut", delay:0.2*i, yoyo:true, repeat:-1});
        gsap.to(cube.position, 4, {y:cube.setScale / 2, ease:"elastic.inOut", delay:0.2*i, yoyo:true, repeat:-1});*/
        
        var cubeWidth = 0.9;
        cube.scale.x = cube.scale.z = cubeWidth+mathRandom(1-cubeWidth);
        //cube.position.y = cube.scale.y / 2;
        cube.position.x = Math.round(mathRandom(12)); // Wider spread (was 8 default)
        cube.position.z = Math.round(mathRandom(12)); // Wider spread (was 8 default)
        
        floor.position.set(cube.position.x, 0/*floor.scale.y / 2*/, cube.position.z)
        
        town.add(floor);
        town.add(cube);
    };
    //----------------------------------------------------------------- Particular
    
    var gmaterial = new THREE.MeshToonMaterial({color:0xFFFF00, side:THREE.DoubleSide});
    var gparticular = new THREE.CircleGeometry(0.01, 3);
    var aparticular = 5;
    
    for (var h = 1; h<150; h++) { // Optimized for performance (was 300)
        var particular = new THREE.Mesh(gparticular, gmaterial);
        particular.position.set(mathRandom(aparticular), mathRandom(aparticular),mathRandom(aparticular));
        particular.rotation.set(mathRandom(),mathRandom(),mathRandom());
        smoke.add(particular);
    };
    
    var pmaterial = new THREE.MeshPhongMaterial({
        color:0x000000,
        side:THREE.DoubleSide,
        roughness: 10,
        metalness: 0.6,
        opacity:0.9,
        transparent:true});
    var pgeometry = new THREE.PlaneGeometry(60,60);
    var pelement = new THREE.Mesh(pgeometry, pmaterial);
    pelement.rotation.x = -90 * Math.PI / 180;
    pelement.position.y = -0.001;
    pelement.receiveShadow = true;
    //pelement.material.emissive.setHex(0xFFFFFF + Math.random() * 100000);

    city.add(pelement);
    
    //----------------------------------------------------------------- GLOWING DIVIDER LINE
    
    // Create glowing line down the middle of the city (X=0)
    var lineGeometry = new THREE.BoxGeometry(0.1, 20, 80); // Taller and longer to match denser city
    var lineMaterial = new THREE.MeshBasicMaterial({
        color: 0x00ffff,
        transparent: true,
        opacity: 0.3, // Less opaque (was 0.8)
        emissive: 0x00ffff,
        emissiveIntensity: 2
    });
    var dividingLine = new THREE.Mesh(lineGeometry, lineMaterial);
    dividingLine.position.set(0, 10, 0); // Raised to center of taller line
    city.add(dividingLine);
    
    // Add glow effect with point light
    var lineLight = new THREE.PointLight(0x00ffff, 3, 15);
    lineLight.position.set(0, 10, 0);
    city.add(lineLight);
};

//----------------------------------------------------------------- MOUSE function
var raycaster = new THREE.Raycaster();
var mouse = new THREE.Vector2(), INTERSECTED;
var intersected;

function onMouseMove(event) {
    event.preventDefault();
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
};
function onDocumentTouchStart( event ) {
    if ( event.touches.length == 1 ) {
        event.preventDefault();
        mouse.x = event.touches[ 0 ].pageX -  window.innerWidth / 2;
        mouse.y = event.touches[ 0 ].pageY - window.innerHeight / 2;
    };
};
function onDocumentTouchMove( event ) {
    if ( event.touches.length == 1 ) {
        event.preventDefault();
        mouse.x = event.touches[ 0 ].pageX -  window.innerWidth / 2;
        mouse.y = event.touches[ 0 ].pageY - window.innerHeight / 2;
    }
}

// Only enable mouse movement on desktop (not mobile)
if (!isMobile) {
    window.addEventListener('mousemove', onMouseMove, false);
}

// Never enable touch events on mobile - they cause fast spinning
if (!isMobile) {
    window.addEventListener('touchstart', onDocumentTouchStart, false );
    window.addEventListener('touchmove', onDocumentTouchMove, false );
}

//----------------------------------------------------------------- Lights
var ambientLight = new THREE.AmbientLight(0xFFFFFF, 4);
var lightFront = new THREE.SpotLight(0xFFFFFF, 20, 10);
var lightBack = new THREE.PointLight(0xFFFFFF, 0.5);

var spotLightHelper = new THREE.SpotLightHelper( lightFront );
//scene.add( spotLightHelper );

lightFront.rotation.x = 45 * Math.PI / 180;
lightFront.rotation.z = -45 * Math.PI / 180;
lightFront.position.set(5, 5, 5);
lightFront.castShadow = true;
lightFront.shadow.mapSize.width = 2048; // Optimized for performance (was 6000)
lightFront.shadow.mapSize.height = lightFront.shadow.mapSize.width;
lightFront.penumbra = 0.1;
lightBack.position.set(0,6,0);

smoke.position.y = 10;

scene.add(ambientLight);
city.add(lightFront);
scene.add(lightBack);
scene.add(city);
city.add(smoke);
city.add(town);

//----------------------------------------------------------------- GRID Helper
var gridHelper = new THREE.GridHelper( 60, 120, 0xFF0000, 0x000000);
city.add( gridHelper );

//----------------------------------------------------------------- CAR world
var generateCar = function() {
    
}
//----------------------------------------------------------------- LINES world

var createCars = function(cScale = 2, cPos = 20, cColor = 0xFFFF00) {
    var cMat = new THREE.MeshToonMaterial({
        color:cColor,
        emissive: cColor,
        emissiveIntensity: 0.5,
        side:THREE.DoubleSide
    });
    var cGeo = new THREE.BoxGeometry(1, cScale/40, cScale/40);
    var cElem = new THREE.Mesh(cGeo, cMat);
    var cAmp = 3;
    
    if (createCarPos) {
        createCarPos = false;
        cElem.position.x = -cPos;
        cElem.position.z = (mathRandom(cAmp));

        gsap.to(cElem.position, {x:cPos, duration:6, repeat:-1, yoyo:true, delay:mathRandom(3)}); // Half speed (was 3)
    } else {
        createCarPos = true;
        cElem.position.x = (mathRandom(cAmp));
        cElem.position.z = -cPos;
        cElem.rotation.y = 90 * Math.PI / 180;
    
        gsap.to(cElem.position, {z:cPos, duration:10, repeat:-1, yoyo:true, delay:mathRandom(3), ease:"power1.inOut"}); // Half speed (was 5)
    };
    cElem.receiveShadow = true;
    cElem.castShadow = true;
    cElem.position.y = Math.abs(mathRandom(10));
    city.add(cElem);
};

var generateLines = function() {
    for (var i = 0; i<30; i++) { // Optimized for performance (was 60)
        createCars(0.1, 20);
    };
};

//----------------------------------------------------------------- CAMERA position

var cameraSet = function() {
    createCars(0.1, 20, 0xFFFFFF);
    //gsap.to(camera.position, {y:1+Math.random()*4, duration:1, ease:"expo.inOut"})
};

//----------------------------------------------------------------- ANIMATE

var frameCount = 0; // For optimizing billboard updates
var animate = function() {
    var time = Date.now() * 0.00005;
    requestAnimationFrame(animate);
    frameCount++;
    
    city.rotation.y -= ((mouse.x * 8) - camera.rotation.y) * uSpeed;
    city.rotation.x -= (-(mouse.y * 2) - camera.rotation.x) * uSpeed;
    if (city.rotation.x < -0.05) city.rotation.x = -0.05;
    else if (city.rotation.x>1) city.rotation.x = 1;
    var cityRotation = Math.sin(Date.now() / 5000) * 13;
    //city.rotation.x = cityRotation * Math.PI / 180;
    
    //console.log(city.rotation.x);
    //camera.position.y -= (-(mouse.y * 20) - camera.rotation.y) * uSpeed;;
    
    // Only update billboards every 3 frames for performance (20fps instead of 60fps)
    if (frameCount % 3 === 0) {
        for ( let i = 0, l = town.children.length; i < l; i ++ ) {
            var object = town.children[ i ];
            
            // Animate billboard face - gradient rotation and pulsing
            if (object.billboardMaterial && object.billboardCtx) {
                var billboardTime = (Date.now() * 0.00015 + object.edgeAnimOffset); // Half speed (was 0.0003)
            
            // Redraw gradient with animated colors
            var ctx = object.billboardCtx;
            var canvas = object.billboardCanvas;
            
            // Calculate animated color stops with smoother transitions
            var hueShift = billboardTime * 30;
            
            // Create rotating radial gradient
            var centerX = canvas.width * 0.5 + Math.cos(billboardTime * 0.5) * canvas.width * 0.2;
            var centerY = canvas.height * 0.5 + Math.sin(billboardTime * 0.5) * canvas.height * 0.2;
            
            var gradient = ctx.createRadialGradient(
                centerX, centerY, 0,
                centerX, centerY, canvas.width * 0.7
            );
            
            // Vibrant gradient colors cycling smoothly
            gradient.addColorStop(0, 'hsl(' + ((330 + hueShift) % 360) + ', 100%, 65%)');
            gradient.addColorStop(0.4, 'hsl(' + ((300 + hueShift) % 360) + ', 100%, 60%)');
            gradient.addColorStop(0.7, 'hsl(' + ((180 + hueShift) % 360) + ', 100%, 55%)');
            gradient.addColorStop(1, 'hsl(' + ((160 + hueShift) % 360) + ', 100%, 50%)');
            
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            object.billboardTexture.needsUpdate = true;
            
            // Smooth pulsing brightness - more reflective
            object.billboardMaterial.opacity = 0.9 + Math.sin(billboardTime * 2) * 0.1; // Brighter (was 0.7)
            }
        
            //object.scale.y = Math.sin(time*50) * object.rotationValue;
            //object.rotation.y = (Math.sin((time/object.rotationValue) * Math.PI / 180) * 180);
            //object.rotation.z = (Math.cos((time/object.rotationValue) * Math.PI / 180) * 180);
        }
    } // End billboard update optimization
    
    smoke.rotation.y += 0.005; // Half speed (was 0.01)
    smoke.rotation.x += 0.005; // Half speed (was 0.01)
    
    camera.lookAt(city.position);
    renderer.render( scene, camera );  
}

//----------------------------------------------------------------- START functions
generateLines();
init();
animate();
