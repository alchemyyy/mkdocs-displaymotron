"""Image gallery module for Displaymotron plugin."""

import os
import re
import uuid
from pathlib import Path

from . import video

IMAGE_EXTENSIONS = frozenset(['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.bmp'])


def _natural_sort_key(s):
    """Sort filenames in human order: 1, 2, 10 instead of 1, 10, 2"""
    return [int(text) if text.isdigit() else text.lower() for text in re.split(r'(\d+)', s)]


def render(dir_path, md_path, md_stem, alt_text, attrs, is_ext_allowed_fn):
    """Render media gallery from directory."""
    orderby = None
    cols = None
    width = None
    attrs_clean = []

    for part in attrs.strip("{}").split():
        if part.startswith("orderby="):
            orderby = part.split("=", 1)[1].strip()
        elif part.startswith("cols="):
            try:
                cols = int(part.split("=", 1)[1].strip())
            except ValueError:
                pass
        elif part.startswith("width="):
            try:
                width_str = part.split("=", 1)[1].strip().rstrip('%')
                width = float(width_str)
            except ValueError:
                pass
        else:
            attrs_clean.append(part)
    attrs_clean_str = " ".join(attrs_clean)

    if cols is not None and cols > 0:
        num_cols = cols
    elif width is not None and width > 0:
        num_cols = int(100 // width)
        if num_cols < 1:
            num_cols = 1
    else:
        num_cols = 3

    gallery_id = f"gallery-{uuid.uuid4().hex[:8]}"

    media_files = []
    for f in dir_path.iterdir():
        ext = f.suffix.lower()
        if ext in IMAGE_EXTENSIONS and is_ext_allowed_fn('gallery', ext):
            media_files.append(f)
        elif ext in video.EXTENSIONS:
            media_files.append(f)

    if orderby == "date":
        media_files.sort(key=lambda f: f.stat().st_mtime)
    else:
        media_files.sort(key=lambda f: _natural_sort_key(f.name))

    html_lines = [
        f'<div id="{gallery_id}" class="image-gallery-grid" data-cols="{num_cols}">',
        '  <div class="grid-sizer"></div>',
        '  <div class="gutter-sizer"></div>'
    ]

    for f in media_files:
        try:
            rel_path = os.path.relpath(f, md_path).replace('\\', '/')
        except ValueError:
            rel_path = str(f).replace('\\', '/')

        parts = Path(rel_path).parts
        if parts and parts[0] == md_stem:
            rel_path = str(Path(*parts[1:]))

        ext = f.suffix.lower()

        if ext in IMAGE_EXTENSIONS:
            html_lines.append(
                f'  <div class="image-gallery-grid-item">'
                f'    <img src="{rel_path}" alt="{alt_text}" {attrs_clean_str}>'
                f'  </div>'
            )
        elif ext in video.EXTENSIONS:
            mime_type = video.MIME_TYPES.get(ext, f'video/{ext[1:]}')
            html_lines.append(
                f'  <div class="image-gallery-grid-item">'
                f'    <video controls preload="metadata" {attrs_clean_str}>'
                f'      <source src="{rel_path}" type="{mime_type}">'
                f'      {alt_text or "Your browser does not support the video tag."}'
                f'    </video>'
                f'  </div>'
            )

    html_lines.append('</div>')
    return "\n".join(html_lines)


def get_head_injection():
    """Return CSS to inject into page head for gallery support.

    The JS file (displaymotron_gallery_init.js) is auto-registered via
    extra_javascript in plugin.py on_config for SPA navigation compatibility.
    """
    return '''
<style>
.image-gallery-grid:after {
  content: '';
  display: block;
  clear: both;
}
.gutter-sizer {
  width: 15px;
}
.image-gallery-grid-item {
  float: left;
  margin-bottom: -5px;
  line-height: 0;
  font-size: 0;
  opacity: 0;
  transition: opacity 0.3s ease;
}
.image-gallery-grid-item.is-loaded {
  opacity: 1;
}
.image-gallery-grid-item img,
.image-gallery-grid-item video {
  display: block;
  width: 100%;
  height: auto;
  vertical-align: bottom;
}
</style>
'''
