"""Video rendering module for Displaymotron plugin."""

import re

EXTENSIONS = frozenset(['.mp4', '.webm', '.ogg', '.mov', '.avi', '.mkv'])

MIME_TYPES = {
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.ogg': 'video/ogg',
    '.mov': 'video/quicktime',
    '.avi': 'video/x-msvideo',
    '.mkv': 'video/x-matroska'
}

_ATTR_PATTERN = re.compile(r'(\w+)=(["\']?)([^"\'\s]+)\2')


def _parse_attributes(attr_string):
    """Parse attribute string into dictionary."""
    if not attr_string:
        return {}
    return {m.group(1): m.group(3) for m in _ATTR_PATTERN.finditer(attr_string)}


def render(src_path, alt_text, attributes_str, ext):
    """Render video element HTML."""
    attrs = _parse_attributes(attributes_str)
    
    video_attrs = []
    for key in ('align', 'width', 'height', 'style', 'class'):
        if key in attrs:
            video_attrs.append(f'{key}="{attrs[key]}"')
    
    if attrs.get('controls', 'true').lower() != 'false':
        video_attrs.append('controls')
    if attrs.get('autoplay', 'false').lower() == 'true':
        video_attrs.append('autoplay')
    if attrs.get('loop', 'false').lower() == 'true':
        video_attrs.append('loop')
    if attrs.get('muted', 'false').lower() == 'true':
        video_attrs.append('muted')
    
    preload = attrs.get('preload', 'metadata')
    video_attrs.append(f'preload="{preload}"')
    
    mime_type = MIME_TYPES.get(ext, f'video/{ext[1:]}')
    fallback_text = alt_text or "Your browser does not support the video tag."
    
    video_attrs_str = ' '.join(video_attrs)
    return f'<video {video_attrs_str}>\n  <source src="{src_path}" type="{mime_type}">\n  {fallback_text}\n</video>'

