// Gallery initialization script - auto-registered via plugin.py on_config
// No arbitrary timeouts - purely event-driven architecture
(function() {

  // Track script loading state
  var scriptsLoaded = {
    packery: false,
    imagesloaded: false
  };
  var pendingCallbacks = [];

  function loadScript(src, globalName, callback) {
    // Already loaded and available
    if (window[globalName]) {
      if (callback) callback();
      return;
    }

    var existingScript = document.querySelector('script[src="' + src + '"]');

    if (existingScript) {
      // Wait for existing script to define its global
      var observer = new MutationObserver(function() {
        if (window[globalName]) {
          observer.disconnect();
          if (callback) callback();
        }
      });
      observer.observe(document, { childList: true, subtree: true });

      // Also check periodically in case mutation doesn't fire
      var checkInterval = setInterval(function() {
        if (window[globalName]) {
          clearInterval(checkInterval);
          observer.disconnect();
          if (callback) callback();
        }
      }, 10);
      return;
    }

    var script = document.createElement('script');
    script.src = src;
    script.onload = function() {
      // Script loaded, but global might not be defined yet - wait for it
      var checkInterval = setInterval(function() {
        if (window[globalName]) {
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

  function loadGalleryDependencies(callback) {
    if (typeof Packery !== 'undefined' && typeof imagesLoaded !== 'undefined') {
      callback();
      return;
    }

    pendingCallbacks.push(callback);

    // Only start loading if we're the first caller
    if (pendingCallbacks.length === 1) {
      loadScript('/js/packery.pkgd.min.js', 'Packery', function() {
        scriptsLoaded.packery = true;
        loadScript('/js/imagesloaded.pkgd.min.js', 'imagesLoaded', function() {
          scriptsLoaded.imagesloaded = true;
          // Fire all pending callbacks
          var callbacks = pendingCallbacks.slice();
          pendingCallbacks = [];
          callbacks.forEach(function(cb) { cb(); });
        });
      });
    }
  }

  function initializePackery(gridElement) {
    if (!gridElement || gridElement.getAttribute('data-packery-initialized')) return;

    // Wait for element to have layout width using ResizeObserver
    if (gridElement.offsetWidth === 0) {
      var resizeObserver = new ResizeObserver(function(entries) {
        if (gridElement.offsetWidth > 0) {
          resizeObserver.disconnect();
          initializePackery(gridElement);
        }
      });
      resizeObserver.observe(gridElement);
      return;
    }

    gridElement.setAttribute('data-packery-initialized', 'true');

    var cols = parseInt(gridElement.getAttribute('data-cols'), 10) || 3;

    var gutterPercent = 1.5;
    var totalGutterPercent = (cols - 1) * gutterPercent;
    var itemWidthPercent = (100 - totalGutterPercent) / cols;

    var gridSizer = gridElement.querySelector('.grid-sizer');
    var gutterSizer = gridElement.querySelector('.gutter-sizer');

    if (gridSizer) gridSizer.style.width = itemWidthPercent + '%';
    if (gutterSizer) gutterSizer.style.width = gutterPercent + '%';

    var allItems = gridElement.querySelectorAll('.image-gallery-grid-item');

    allItems.forEach(function(item) {
      item.style.width = itemWidthPercent + '%';
    });

    var pckry = new Packery(gridElement, {
      itemSelector: '.image-gallery-grid-item.is-loaded',
      percentPosition: true,
      columnWidth: '.grid-sizer',
      gutter: '.gutter-sizer'
    });

    // Process each item
    allItems.forEach(function(item) {
      var img = item.querySelector('img');
      var video = item.querySelector('video');

      function showItem() {
        if (item.classList.contains('is-loaded')) return;
        item.classList.add('is-loaded');
        pckry.appended(item);
        pckry.layout();
      }

      function setupAspectWrapper(width, height) {
        if (item.querySelector('.aspect-wrapper')) return;

        var aspectRatio = height / width;
        var wrapper = img.parentElement;

        var aspectWrapper = document.createElement('div');
        aspectWrapper.className = 'aspect-wrapper';
        aspectWrapper.style.position = 'relative';
        aspectWrapper.style.width = '100%';
        aspectWrapper.style.paddingBottom = (aspectRatio * 100) + '%';
        aspectWrapper.style.overflow = 'hidden';
        aspectWrapper.style.backgroundColor = '#1a1a1a';

        img.style.position = 'absolute';
        img.style.top = '0';
        img.style.left = '0';
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.objectFit = 'cover';

        if (wrapper.tagName === 'A') {
          wrapper.parentNode.insertBefore(aspectWrapper, wrapper);
          aspectWrapper.appendChild(wrapper);
        } else {
          img.parentNode.insertBefore(aspectWrapper, img);
          aspectWrapper.appendChild(img);
        }
      }

      if (img) {
        // Check if dimensions already available
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          setupAspectWrapper(img.naturalWidth, img.naturalHeight);
          showItem();
        } else {
          // Wait for any dimension info - use decode() for modern browsers
          if (img.decode) {
            img.decode().then(function() {
              setupAspectWrapper(img.naturalWidth || 4, img.naturalHeight || 3);
              showItem();
            }).catch(function() {
              setupAspectWrapper(4, 3);
              showItem();
            });
          }

          // Also listen for load event as backup
          img.addEventListener('load', function() {
            if (img.naturalWidth > 0) {
              setupAspectWrapper(img.naturalWidth, img.naturalHeight);
            }
            if (!item.classList.contains('is-loaded')) {
              showItem();
            }
            pckry.layout();
          });

          img.addEventListener('error', function() {
            setupAspectWrapper(4, 3);
            if (!item.classList.contains('is-loaded')) {
              showItem();
            }
          });
        }

      } else if (video) {
        function onVideoMeta() {
          if (video.videoWidth > 0) {
            video.style.aspectRatio = video.videoWidth + ' / ' + video.videoHeight;
          }
          showItem();
        }

        if (video.readyState >= 1) {
          onVideoMeta();
        } else {
          video.addEventListener('loadedmetadata', onVideoMeta);
          video.addEventListener('error', function() {
            showItem();
          });
        }
      }
    });
  }

  function initializeAllGalleries() {
    var galleries = document.querySelectorAll('.image-gallery-grid:not([data-packery-initialized])');
    if (galleries.length === 0) return;

    loadGalleryDependencies(function() {
      galleries.forEach(function(el) {
        initializePackery(el);
      });
    });
  }


  // Watch for new galleries added to DOM
  var galleryObserver = new MutationObserver(function(mutations) {
    var shouldInit = false;
    mutations.forEach(function(mutation) {
      mutation.addedNodes.forEach(function(node) {
        if (node.nodeType !== 1) return;
        if (node.classList && node.classList.contains('image-gallery-grid')) {
          shouldInit = true;
        }
        if (node.querySelectorAll) {
          var galleries = node.querySelectorAll('.image-gallery-grid');
          if (galleries.length > 0) shouldInit = true;
        }
      });
    });
    if (shouldInit) initializeAllGalleries();
  });

  function startObserving() {
    if (document.body) {
      galleryObserver.observe(document.body, { childList: true, subtree: true });
      initializeAllGalleries();
    } else {
      document.addEventListener('DOMContentLoaded', function() {
        galleryObserver.observe(document.body, { childList: true, subtree: true });
        initializeAllGalleries();
      });
    }
  }

  // Subscribe to Material theme's document$ observable
  function subscribeToDocumentObservable() {
    if (window.document$) {
      window.document$.subscribe(function() {
        initializeAllGalleries();
      });
    } else {
      // Wait for document$ to exist using MutationObserver
      var observer = new MutationObserver(function() {
        if (window.document$) {
          observer.disconnect();
          window.document$.subscribe(function() {
            initializeAllGalleries();
          });
        }
      });
      observer.observe(document, { childList: true, subtree: true });
    }
  }

  // Handle bfcache restores
  window.addEventListener('pageshow', function(event) {
    if (event.persisted) {
      initializeAllGalleries();
    }
  });

  // Start everything
  startObserving();
  subscribeToDocumentObservable();
})();
