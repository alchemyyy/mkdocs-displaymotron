/**
 * DXFLoader for Three.js r128
 * Loads DXF files and converts them to Three.js geometries
 * Simplified loader for basic DXF entities
 */
THREE.DXFLoader = function (manager) {
  this.manager = (manager !== undefined) ? manager : THREE.DefaultLoadingManager;
};

THREE.DXFLoader.prototype = {
  constructor: THREE.DXFLoader,

  load: function (url, onLoad, onProgress, onError) {
    var scope = this;
    var loader = new THREE.FileLoader(scope.manager);
    loader.load(url, function (text) {
      try {
        onLoad(scope.parse(text));
      } catch (e) {
        if (onError) {
          onError(e);
        } else {
          console.error(e);
        }
        scope.manager.itemError(url);
      }
    }, onProgress, onError);
  },

  parse: function (data) {
    var group = new THREE.Group();
    var lines = data.split('\n');
    var entities = [];
    var currentEntity = null;
    var inEntitiesSection = false;

    // Parse DXF file
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      
      if (line === 'ENTITIES') {
        inEntitiesSection = true;
        continue;
      }
      
      if (line === 'ENDSEC' && inEntitiesSection) {
        inEntitiesSection = false;
        break;
      }

      if (inEntitiesSection) {
        if (line === '0') {
          if (currentEntity) {
            entities.push(currentEntity);
          }
          i++;
          var entityType = lines[i].trim();
          currentEntity = {
            type: entityType,
            data: {}
          };
        } else {
          var code = parseInt(line);
          if (!isNaN(code) && i + 1 < lines.length) {
            i++;
            var value = lines[i].trim();
            
            // Parse coordinate data
            if (code >= 10 && code <= 39) {
              var coord = ['x', 'y', 'z'][(code - 10) % 3];
              var index = Math.floor((code - 10) / 10);
              var key = 'point' + index;
              
              if (!currentEntity.data[key]) {
                currentEntity.data[key] = {};
              }
              currentEntity.data[key][coord] = parseFloat(value);
            }
            // Parse other data
            else if (code === 8) {
              currentEntity.data.layer = value;
            } else if (code === 62) {
              currentEntity.data.color = parseInt(value);
            } else if (code === 40) {
              currentEntity.data.radius = parseFloat(value);
            }
          }
        }
      }
    }

    if (currentEntity) {
      entities.push(currentEntity);
    }

    // Convert entities to Three.js objects
    var material = new THREE.LineBasicMaterial({ color: 0x0088cc });

    entities.forEach(function(entity) {
      try {
        if (entity.type === 'LINE' && entity.data.point0 && entity.data.point1) {
          var geometry = new THREE.BufferGeometry();
          var vertices = new Float32Array([
            entity.data.point0.x || 0, entity.data.point0.y || 0, entity.data.point0.z || 0,
            entity.data.point1.x || 0, entity.data.point1.y || 0, entity.data.point1.z || 0
          ]);
          geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
          var line = new THREE.Line(geometry, material);
          group.add(line);
        }
        else if (entity.type === 'CIRCLE' && entity.data.point0 && entity.data.radius) {
          var segments = 32;
          var geometry = new THREE.BufferGeometry();
          var vertices = [];
          var center = entity.data.point0;
          var radius = entity.data.radius;
          
          for (var j = 0; j <= segments; j++) {
            var theta = (j / segments) * Math.PI * 2;
            vertices.push(
              (center.x || 0) + radius * Math.cos(theta),
              (center.y || 0) + radius * Math.sin(theta),
              center.z || 0
            );
          }
          
          geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
          var circle = new THREE.Line(geometry, material);
          group.add(circle);
        }
        else if (entity.type === 'ARC' && entity.data.point0 && entity.data.radius) {
          var segments = 32;
          var geometry = new THREE.BufferGeometry();
          var vertices = [];
          var center = entity.data.point0;
          var radius = entity.data.radius;
          var startAngle = (entity.data.startAngle || 0) * Math.PI / 180;
          var endAngle = (entity.data.endAngle || 360) * Math.PI / 180;
          
          for (var j = 0; j <= segments; j++) {
            var theta = startAngle + (j / segments) * (endAngle - startAngle);
            vertices.push(
              (center.x || 0) + radius * Math.cos(theta),
              (center.y || 0) + radius * Math.sin(theta),
              center.z || 0
            );
          }
          
          geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
          var arc = new THREE.Line(geometry, material);
          group.add(arc);
        }
        else if (entity.type === 'POLYLINE' || entity.type === 'LWPOLYLINE') {
          // Simplified polyline handling
          var vertices = [];
          for (var key in entity.data) {
            if (key.startsWith('point')) {
              var point = entity.data[key];
              vertices.push(point.x || 0, point.y || 0, point.z || 0);
            }
          }
          
          if (vertices.length >= 6) {
            var geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
            var polyline = new THREE.Line(geometry, material);
            group.add(polyline);
          }
        }
      } catch (err) {
        console.warn('Error parsing DXF entity:', entity.type, err);
      }
    });

    // If no entities were loaded, add a simple placeholder
    if (group.children.length === 0) {
      var geometry = new THREE.BufferGeometry();
      var vertices = new Float32Array([
        -10, -10, 0,
        10, -10, 0,
        10, 10, 0,
        -10, 10, 0,
        -10, -10, 0
      ]);
      geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
      var line = new THREE.Line(geometry, material);
      group.add(line);
      console.warn('No DXF entities could be parsed, showing placeholder');
    }

    return group;
  }
};
