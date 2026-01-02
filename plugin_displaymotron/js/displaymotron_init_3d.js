// 3D Model Viewer initialization script - dynamically loads Three.js and loaders
// Follows same pattern as gallery init for SPA navigation compatibility
(function() {

  function loadScript(src, checkFn, callback) {
    // Already loaded and available
    if (checkFn()) {
      if (callback) callback();
      return;
    }

    var existingScript = document.querySelector('script[src="' + src + '"]');

    if (existingScript) {
      // Wait for existing script to define its global
      var checkInterval = setInterval(function() {
        if (checkFn()) {
          clearInterval(checkInterval);
          if (callback) callback();
        }
      }, 10);
      return;
    }

    var script = document.createElement('script');
    script.src = src;
    script.onload = function() {
      var checkInterval = setInterval(function() {
        if (checkFn()) {
          clearInterval(checkInterval);
          if (callback) callback();
        }
      }, 10);
    };
    script.onerror = function() {
      console.error('Failed to load script: ' + src);
    };
    document.head.appendChild(script);
  }

  function load3DDependencies(callback) {
    var hasThree = typeof THREE !== 'undefined';
    var hasOrbitControls = hasThree && typeof THREE.OrbitControls !== 'undefined';
    var hasSTLLoader = hasThree && typeof THREE.STLLoader !== 'undefined';
    var hasDXFLoader = hasThree && typeof THREE.DXFLoader !== 'undefined';

    if (hasThree && hasOrbitControls && hasSTLLoader && hasDXFLoader) {
      callback();
      return;
    }

    // Load Three.js first, then all loaders
    loadScript('/js/three.min.js', function() { return typeof THREE !== 'undefined'; }, function() {
      loadScript('/js/OrbitControls.js', function() { 
        return typeof THREE.OrbitControls !== 'undefined'; 
      }, function() {
        loadScript('/js/STLLoader.js', function() { 
          return typeof THREE.STLLoader !== 'undefined'; 
        }, function() {
          loadScript('/js/DXFLoader.js', function() { 
            return typeof THREE.DXFLoader !== 'undefined'; 
          }, function() {
            callback();
          });
        });
      });
    });
  }

  function init3DViewer(container) {
    if (!container || container.getAttribute('data-3d-initialized')) return;
    container.setAttribute('data-3d-initialized', 'true');

    var modelPath = container.getAttribute('data-model-path');
    var modelType = container.getAttribute('data-model-type');
    var modelColor = container.getAttribute('data-model-color') || 'ffffff';

    // Loading indicator (shown before Three.js loads)
    var loadingDiv = document.createElement('div');
    loadingDiv.className = 'model3d-loading';
    loadingDiv.textContent = 'Loading 3D viewer...';
    container.appendChild(loadingDiv);

    // Load dependencies first, THEN set up Three.js
    load3DDependencies(function() {
      loadingDiv.textContent = 'Loading 3D model...';
      
      var width = container.offsetWidth;
      var height = container.offsetHeight;

      // Info panel
      var infoDiv = document.createElement('div');
      infoDiv.className = 'model3d-info';
      infoDiv.style.display = 'none';
      infoDiv.innerHTML = 
        '<div class="model3d-info-title">Model Info</div>' +
        '<div class="model3d-info-row"><span class="model3d-info-label">Dimensions:</span><span class="model3d-info-value" id="info-dimensions-' + container.id + '">-</span></div>' +
        '<div class="model3d-info-row"><span class="model3d-info-label">Camera:</span><span class="model3d-info-value" id="info-camera-' + container.id + '">-</span></div>' +
        '<div class="model3d-info-row"><span class="model3d-info-label">Distance:</span><span class="model3d-info-value" id="info-distance-' + container.id + '">-</span></div>' +
        '<div class="model3d-info-row"><span class="model3d-info-label">Target:</span><span class="model3d-info-value" id="info-target-' + container.id + '">-</span></div>';
      container.appendChild(infoDiv);

      // Keybinds panel
      var keybindsDiv = document.createElement('div');
      keybindsDiv.className = 'model3d-keybinds';
      keybindsDiv.style.display = 'none';
      keybindsDiv.innerHTML = 
        '<div class="model3d-keybinds-title">Controls</div>' +
        '<div class="model3d-keybind-section-title">Mouse</div>' +
        '<div class="model3d-keybind-row"><span class="model3d-keybind-key">Left Drag</span><span class="model3d-keybind-action">Orbit</span></div>' +
        '<div class="model3d-keybind-row"><span class="model3d-keybind-key">Right Drag</span><span class="model3d-keybind-action">Pan</span></div>' +
        '<div class="model3d-keybind-row"><span class="model3d-keybind-key">Scroll</span><span class="model3d-keybind-action">Zoom</span></div>' +
        '<div class="model3d-keybind-section"><div class="model3d-keybind-section-title">Keyboard</div>' +
        '<div class="model3d-keybind-row"><span class="model3d-keybind-key">Q / E</span><span class="model3d-keybind-action">Roll camera</span></div></div>';
      container.appendChild(keybindsDiv);

      // Control buttons
      var controlsDiv = document.createElement('div');
      controlsDiv.className = 'model3d-controls';
      controlsDiv.innerHTML = 
        '<button class="model3d-button" id="rotate-ccw-' + container.id + '" title="Rotate CCW">↺</button>' +
        '<button class="model3d-button" id="rotate-cw-' + container.id + '" title="Rotate CW">↻</button>' +
        '<button class="model3d-button" id="reset-' + container.id + '">Reset</button>' +
        '<button class="model3d-button" id="download-' + container.id + '" title="Download">⬇</button>' +
        '<button class="model3d-button" id="toggle-info-' + container.id + '">Info</button>' +
        '<button class="model3d-button" id="toggle-keybinds-' + container.id + '">?</button>';
      container.appendChild(controlsDiv);

      // Three.js scene setup - NOW safe to use THREE
      var scene = new THREE.Scene();
      scene.background = null;

      var camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 10000);

      var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setSize(width, height);
      renderer.setPixelRatio(window.devicePixelRatio);
      renderer.setClearColor(0x000000, 0);
      container.appendChild(renderer.domElement);

      // Lighting
      scene.add(new THREE.AmbientLight(0xffffff, 0.5));
      var light1 = new THREE.DirectionalLight(0xffffff, 0.6);
      light1.position.set(5, 5, 5);
      scene.add(light1);
      var light2 = new THREE.DirectionalLight(0xffffff, 0.3);
      light2.position.set(-5, -5, -5);
      scene.add(light2);
      var light3 = new THREE.DirectionalLight(0xffffff, 0.2);
      light3.position.set(0, -5, 0);
      scene.add(light3);

      // Mini axes helper
      var axesContainer = document.createElement('div');
      axesContainer.className = 'model3d-axes';
      container.appendChild(axesContainer);

      var axesScene = new THREE.Scene();
      var axesCamera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
      axesCamera.position.set(0, 0, 3);

      var axesRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      axesRenderer.setSize(80, 80);
      axesRenderer.setClearColor(0x000000, 0);
      axesContainer.appendChild(axesRenderer.domElement);
      axesScene.add(new THREE.AxesHelper(1));

      // Controls
      var controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.05;
      controls.screenSpacePanning = false;
      controls.minDistance = 1;
      controls.maxDistance = 5000;
      controls.target.set(0, 0, 0);

      var modelSize, initialCameraPosition;
      var cameraRoll = 0;
      var keysPressed = {};

      document.addEventListener('keydown', function(e) { keysPressed[e.key.toLowerCase()] = true; });
      document.addEventListener('keyup', function(e) { keysPressed[e.key.toLowerCase()] = false; });


      function applyCameraRoll(rollAngle) {
        var forward = new THREE.Vector3().subVectors(controls.target, camera.position).normalize();
        var newUp = new THREE.Vector3(0, 1, 0).applyAxisAngle(forward, rollAngle);
        camera.up.copy(newUp);
        camera.lookAt(controls.target);
      }

      function centerAndFrameModel(geometry) {
        geometry.computeBoundingBox();
        var center = new THREE.Vector3();
        geometry.boundingBox.getCenter(center);
        modelSize = new THREE.Vector3();
        geometry.boundingBox.getSize(modelSize);

        var maxDim = Math.max(modelSize.x, modelSize.y, modelSize.z);
        var fov = camera.fov * (Math.PI / 180);
        var dist = Math.abs(maxDim / (2 * Math.tan(fov / 2))) * 1.5;
        var angle = Math.PI / 4;

        initialCameraPosition = new THREE.Vector3(
          dist * Math.cos(angle), dist * 0.5, dist * Math.sin(angle)
        );
        camera.position.copy(initialCameraPosition);
        camera.lookAt(0, 0, 0);
        controls.target.set(0, 0, 0);
        controls.update();
        updateInfo();
      }

      function updateInfo() {
        if (!modelSize) return;
        var dimEl = document.getElementById('info-dimensions-' + container.id);
        if (dimEl) dimEl.textContent = modelSize.x.toFixed(1) + ' × ' + modelSize.y.toFixed(1) + ' × ' + modelSize.z.toFixed(1);
        
        var camEl = document.getElementById('info-camera-' + container.id);
        if (camEl) camEl.textContent = '(' + camera.position.x.toFixed(1) + ', ' + camera.position.y.toFixed(1) + ', ' + camera.position.z.toFixed(1) + ')';
        
        var distEl = document.getElementById('info-distance-' + container.id);
        if (distEl) distEl.textContent = camera.position.distanceTo(controls.target).toFixed(1);
        
        var targetEl = document.getElementById('info-target-' + container.id);
        if (targetEl) targetEl.textContent = '(' + controls.target.x.toFixed(1) + ', ' + controls.target.y.toFixed(1) + ', ' + controls.target.z.toFixed(1) + ')';
      }

      function resetView() {
        if (initialCameraPosition) {
          camera.position.copy(initialCameraPosition);
          camera.up.set(0, 1, 0);
          camera.lookAt(0, 0, 0);
          controls.target.set(0, 0, 0);
          controls.update();
          cameraRoll = 0;
        }
      }

      function rotateCamera(direction) {
        var target = controls.target.clone();
        var offset = camera.position.clone().sub(target);
        var dist = offset.length();
        var angle = direction * Math.PI / 6;
        var x = offset.x * Math.cos(angle) - offset.z * Math.sin(angle);
        var z = offset.x * Math.sin(angle) + offset.z * Math.cos(angle);
        offset.x = x; offset.z = z;
        offset.normalize().multiplyScalar(dist);
        camera.position.copy(target).add(offset);
        camera.lookAt(target);
        controls.update();
      }

      // Button handlers
      document.getElementById('rotate-ccw-' + container.id).onclick = function() { rotateCamera(1); };
      document.getElementById('rotate-cw-' + container.id).onclick = function() { rotateCamera(-1); };
      document.getElementById('reset-' + container.id).onclick = resetView;
      document.getElementById('download-' + container.id).onclick = function() {
        var link = document.createElement('a');
        link.href = modelPath;
        link.download = modelPath.split('/').pop();
        link.click();
      };
      document.getElementById('toggle-info-' + container.id).onclick = function() {
        infoDiv.style.display = infoDiv.style.display === 'none' ? 'block' : 'none';
      };
      document.getElementById('toggle-keybinds-' + container.id).onclick = function() {
        keybindsDiv.style.display = keybindsDiv.style.display === 'none' ? 'block' : 'none';
      };


      // Load model
      function loadModel() {
        if (modelType === 'stl') {
          new THREE.STLLoader().load(modelPath, function(geometry) {
            var material = new THREE.MeshPhongMaterial({
              color: parseInt(modelColor, 16),
              specular: 0x222222,
              shininess: 30
            });
            var mesh = new THREE.Mesh(geometry, material);
            geometry.computeBoundingBox();
            var center = new THREE.Vector3();
            geometry.boundingBox.getCenter(center);
            geometry.translate(-center.x, -center.y, -center.z);
            scene.add(mesh);
            centerAndFrameModel(geometry);
            loadingDiv.remove();
          }, undefined, function(err) {
            loadingDiv.textContent = 'Error loading model';
            console.error('STL load error:', err);
          });
        } else if (modelType === 'dxf') {
          new THREE.DXFLoader().load(modelPath, function(group) {
            var bbox = new THREE.Box3().setFromObject(group);
            var center = new THREE.Vector3();
            bbox.getCenter(center);
            group.position.sub(center);
            scene.add(group);
            var size = new THREE.Vector3();
            new THREE.Box3().setFromObject(group).getSize(size);
            centerAndFrameModel({ boundingBox: new THREE.Box3().setFromObject(group), computeBoundingBox: function() {} });
            loadingDiv.remove();
          }, undefined, function(err) {
            loadingDiv.textContent = 'Error loading model';
            console.error('DXF load error:', err);
          });
        }
      }

      // Animation loop
      function animate() {
        requestAnimationFrame(animate);
        controls.update();
        
        // Handle keyboard roll
        if (keysPressed['q']) { cameraRoll -= 0.02; applyCameraRoll(cameraRoll); }
        if (keysPressed['e']) { cameraRoll += 0.02; applyCameraRoll(cameraRoll); }
        
        updateInfo();
        
        // Update mini axes
        axesCamera.position.copy(camera.position).normalize().multiplyScalar(3);
        axesCamera.up.copy(camera.up);
        axesCamera.lookAt(0, 0, 0);
        axesRenderer.render(axesScene, axesCamera);
        
        renderer.render(scene, camera);
      }

      // Handle resize
      window.addEventListener('resize', function() {
        var w = container.offsetWidth;
        var h = container.offsetHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });

      loadModel();
      animate();
    }); // end load3DDependencies callback
  } // end init3DViewer

  function initializeAll3DViewers() {
    requestAnimationFrame(function() {
      document.querySelectorAll('.model3d-container:not([data-3d-initialized])').forEach(function(el) {
        init3DViewer(el);
      });
    });
  }

  // Watch for new containers
  var observer = new MutationObserver(function(mutations) {
    var found = false;
    mutations.forEach(function(m) {
      m.addedNodes.forEach(function(n) {
        if (n.nodeType === 1 && (n.classList.contains('model3d-container') || (n.querySelectorAll && n.querySelectorAll('.model3d-container').length))) {
          found = true;
        }
      });
    });
    if (found) initializeAll3DViewers();
  });

  function start() {
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
      initializeAll3DViewers();
    } else {
      document.addEventListener('DOMContentLoaded', function() {
        observer.observe(document.body, { childList: true, subtree: true });
        initializeAll3DViewers();
      });
    }
  }

  // Subscribe to Material theme's document$ for SPA navigation
  function subscribeToDocument$() {
    if (window.document$) {
      window.document$.subscribe(function() { initializeAll3DViewers(); });
    } else {
      var obs = new MutationObserver(function() {
        if (window.document$) {
          obs.disconnect();
          window.document$.subscribe(function() { initializeAll3DViewers(); });
        }
      });
      obs.observe(document, { childList: true, subtree: true });
    }
  }

  window.addEventListener('pageshow', function(e) { if (e.persisted) initializeAll3DViewers(); });

  start();
  subscribeToDocument$();
})();
