"""3D model viewer module for Displaymotron plugin."""

import re
import uuid

EXTENSIONS = frozenset(['.stl', '.dxf'])

_ATTR_PATTERN = re.compile(r'(\w+)=(["\']?)([^"\'\s]+)\2')


def _parse_attributes(attr_string):
    """Parse attribute string into dictionary."""
    if not attr_string:
        return {}
    return {m.group(1): m.group(3) for m in _ATTR_PATTERN.finditer(attr_string)}


def render(path, attrs, ext):
    """Render 3D model viewer container HTML."""
    attrs_dict = _parse_attributes(attrs)

    width = attrs_dict.get('width', '100%')
    height = attrs_dict.get('height', '600px')
    color = attrs_dict.get('color', 'ffffff').lstrip('#')

    viewer_id = "viewer3d-" + uuid.uuid4().hex[:8]
    ext_type = ext[1:]

    return (
        f'\n\n<div id="{viewer_id}" class="model3d-container" '
        f'style="width: {width}; height: {height};" '
        f'data-model-path="{path}" '
        f'data-model-type="{ext_type}" '
        f'data-model-color="{color}"></div>\n\n'
    )


def get_head_injection():
    """Return CSS to inject into page head for 3D viewer support.
    
    The JS file (displaymotron_init_3d.js) is auto-registered via
    extra_javascript in plugin.py on_config for SPA navigation compatibility.
    It dynamically loads Three.js and loaders when needed.
    """
    return '''
<style>
.model3d-container {
  position: relative;
  border: 1px solid #ccc;
  border-radius: 4px;
  overflow: hidden;
  background: transparent;
  margin: 1em 0;
}
.model3d-container canvas {
  display: block;
}
.model3d-loading {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-family: sans-serif;
  color: #666;
  font-size: 14px;
}
.model3d-info {
  position: absolute;
  top: 10px;
  left: 10px;
  background: rgba(0, 0, 0, 0.75);
  color: #fff;
  padding: 10px 12px;
  border-radius: 4px;
  font-family: 'Courier New', monospace;
  font-size: 11px;
  line-height: 1.6;
  pointer-events: none;
  max-width: 280px;
  z-index: 10;
}
.model3d-info-title {
  font-weight: bold;
  margin-bottom: 6px;
  font-size: 12px;
  color: #4CAF50;
}
.model3d-info-row {
  display: flex;
  justify-content: space-between;
  margin: 2px 0;
}
.model3d-info-label {
  color: #aaa;
  margin-right: 8px;
}
.model3d-info-value {
  color: #fff;
  text-align: right;
}
.model3d-keybinds {
  position: absolute;
  top: 10px;
  right: 10px;
  background: rgba(0, 0, 0, 0.85);
  color: #fff;
  padding: 12px 14px;
  border-radius: 4px;
  font-family: 'Courier New', monospace;
  font-size: 11px;
  line-height: 1.8;
  pointer-events: none;
  max-width: 320px;
  z-index: 10;
}
.model3d-keybinds-title {
  font-weight: bold;
  margin-bottom: 8px;
  font-size: 13px;
  color: #4CAF50;
  border-bottom: 1px solid rgba(255, 255, 255, 0.2);
  padding-bottom: 4px;
}
.model3d-keybind-row {
  display: flex;
  justify-content: space-between;
  margin: 4px 0;
  align-items: center;
}
.model3d-keybind-key {
  background: rgba(255, 255, 255, 0.15);
  padding: 2px 8px;
  border-radius: 3px;
  font-weight: bold;
  color: #ffd700;
  min-width: 80px;
  text-align: center;
}
.model3d-keybind-action {
  color: #ccc;
  margin-left: 12px;
  flex: 1;
}
.model3d-keybind-section {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}
.model3d-keybind-section-title {
  color: #88ccff;
  font-size: 10px;
  text-transform: uppercase;
  margin-bottom: 4px;
  letter-spacing: 0.5px;
}
.model3d-controls {
  position: absolute;
  bottom: 10px;
  right: 10px;
  display: flex;
  gap: 6px;
  z-index: 10;
}
.model3d-button {
  background: rgba(0, 0, 0, 0.75);
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.2);
  padding: 6px 12px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 11px;
  font-family: sans-serif;
  transition: background 0.2s;
}
.model3d-button:hover {
  background: rgba(0, 0, 0, 0.9);
}
.model3d-axes {
  position: absolute;
  bottom: 10px;
  left: 10px;
  width: 80px;
  height: 80px;
  pointer-events: none;
  z-index: 10;
}
</style>
'''
