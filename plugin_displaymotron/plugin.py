"""
Displaymotron - MkDocs plugin for displaying various file types.

Supports:
- Videos: ![](video.mp4)
- 3D Models: ![](model.stl)
- Text Files: ![](code.py)
- Media Galleries: ![](directory/)
- Binary Files: ![](file.bin) - shows hex preview
"""

import os
import re
from pathlib import Path

from mkdocs.config import config_options
from mkdocs.plugins import BasePlugin
from mkdocs.utils import copy_file

from . import figure, gallery, model3d, textfile, video

# Regex pattern for matching image syntax: ![alt](path){attrs}
_IMAGE_PATTERN = re.compile(r"!\[([^\]]*)\]\(([^)]+)\)(?:\{([^}]*)\})?")

# Pattern for consecutive figure images (2+ figures on same line, only spaces/tabs between)
_FIGURE_ROW_PATTERN = re.compile(
    r"(!\[[^\]]*\]\([^)]+\)\{[^}]*caption[^}]*\})([ \t]*!\[[^\]]*\]\([^)]+\)\{[^}]*caption[^}]*\})+"
)


class DisplaymotronPlugin(BasePlugin):
    """MkDocs plugin for rendering videos, 3D models, galleries, and file previews."""

    config_scheme = (
        ("text_encoding", config_options.Type(str, default="utf-8")),
        ("text_collapsed", config_options.Type(bool, default=True)),
        ("gallery_allowed_extensions", config_options.Type(list, default=[])),
        ("gallery_blocked_extensions", config_options.Type(list, default=[])),
        ("model_allowed_extensions", config_options.Type(list, default=[])),
        ("model_blocked_extensions", config_options.Type(list, default=[])),
    )

    def on_config(self, config):
        self.plugin_root = os.path.dirname(__file__)

        # Auto-register JS files for SPA navigation compatibility
        # These scripts need to be loaded globally, not per-page injected
        js_files_to_register = [
            "js/displaymotron_init_gallery.js",
            "js/displaymotron_init_3d.js",
        ]

        for js_file in js_files_to_register:
            js_path = "/" + js_file
            if js_path not in config.get("extra_javascript", []):
                if "extra_javascript" not in config:
                    config["extra_javascript"] = []
                config["extra_javascript"].append(js_path)

        return config

    def on_post_build(self, config):
        """Copy JS files to site directory."""
        src_js_dir = os.path.join(self.plugin_root, "js")
        dest_js_dir = os.path.join(config["site_dir"], "js")

        if not os.path.exists(src_js_dir):
            return

        os.makedirs(dest_js_dir, exist_ok=True)

        for root, _, files in os.walk(src_js_dir):
            for file in files:
                if file.lower().endswith(".js"):
                    src_path = os.path.join(root, file)
                    dest_path = os.path.join(dest_js_dir, file)
                    copy_file(src_path, dest_path)

    def on_page_markdown(self, markdown, page, config, files):
        """Process markdown to handle all supported file types."""
        page.meta["displaymotron_video"] = False
        page.meta["displaymotron_3d"] = False
        page.meta["displaymotron_text"] = False
        page.meta["displaymotron_gallery"] = False
        page.meta["displaymotron_figure"] = False

        md_path = Path(page.file.abs_src_path).parent
        md_stem = Path(page.file.src_path).stem

        def replace_figure_row(match):
            """Replace consecutive figures with a flex row."""
            row_text = match.group(0)
            # Extract individual figures from the row
            figures = []
            for img_match in _IMAGE_PATTERN.finditer(row_text):
                alt_text = img_match.group(1).strip() if img_match.group(1) else ""
                path = img_match.group(2).strip().strip("\"'")
                attrs = img_match.group(3) or ""

                if figure.has_figure_attrs(attrs):
                    figures.append((path, alt_text, attrs))

            if len(figures) >= 2:
                page.meta["displaymotron_figure"] = True
                return figure.render_row(figures)
            return row_text

        # First pass: handle consecutive figures as rows
        markdown = _FIGURE_ROW_PATTERN.sub(replace_figure_row, markdown)

        def replace_match(match):
            alt_text = match.group(1).strip() if match.group(1) else ""
            path = match.group(2).strip().strip("\"'")
            attrs = match.group(3) or ""

            resolved = self._resolve_path(path, md_path, md_stem)
            if not resolved:
                return match.group(0)

            # Directory → gallery
            if resolved.is_dir():
                page.meta["displaymotron_gallery"] = True
                return gallery.render(
                    resolved, md_path, md_stem, alt_text, attrs, self._is_allowed
                )

            ext = resolved.suffix.lower()

            # Video
            if ext in video.EXTENSIONS:
                page.meta["displaymotron_video"] = True
                return video.render(path, alt_text or "", attrs, ext)

            # 3D model
            if ext in model3d.EXTENSIONS and self._is_allowed("model", ext):
                page.meta["displaymotron_3d"] = True
                return model3d.render(path, attrs, ext)

            # Image - check for figure attributes, otherwise let Material/browser handle
            if ext in gallery.IMAGE_EXTENSIONS:
                if figure.has_figure_attrs(attrs):
                    page.meta["displaymotron_figure"] = True
                    return figure.render(path, alt_text, attrs)
                return match.group(0)

            # Try text, fallback to binary
            try:
                with open(resolved, "r", encoding=self.config["text_encoding"]) as f:
                    f.read()
                page.meta["displaymotron_text"] = True
                label = alt_text or resolved.name
                return textfile.render_text(
                    resolved,
                    label,
                    self.config["text_encoding"],
                    self.config["text_collapsed"],
                    download_path=path,
                )
            except (UnicodeDecodeError, IOError):
                page.meta["displaymotron_text"] = True
                label = alt_text or resolved.name
                return textfile.render_binary(
                    resolved, label, self.config["text_collapsed"], download_path=path
                )

        return _IMAGE_PATTERN.sub(replace_match, markdown)

    def on_post_page(self, output, page, config):
        """Inject CSS/JS for features used on this page."""
        injections = []

        if page.meta.get("displaymotron_gallery"):
            injections.append(gallery.get_head_injection())

        if page.meta.get("displaymotron_3d"):
            injections.append(model3d.get_head_injection())

        if page.meta.get("displaymotron_text"):
            injections.append(textfile.get_head_injection())

        if page.meta.get("displaymotron_figure"):
            injections.append(figure.get_head_injection())

        if injections and "</head>" in output:
            output = output.replace("</head>", "".join(injections) + "</head>", 1)

        return output

    def _is_allowed(self, feature_type, ext):
        """Check if extension is allowed for a feature."""
        ext_clean = ext.lstrip(".").lower()

        blocked = [
            e.lstrip(".").lower()
            for e in self.config.get(f"{feature_type}_blocked_extensions", [])
        ]
        if ext_clean in blocked:
            return False

        allowed = [
            e.lstrip(".").lower()
            for e in self.config.get(f"{feature_type}_allowed_extensions", [])
        ]
        if allowed:
            return ext_clean in allowed

        return True

    def _resolve_path(self, path_str, md_path, md_stem):
        """Resolve a path string to an actual Path object."""
        cleaned_path = path_str.rstrip("/\\")
        path_obj = Path(cleaned_path)

        # Try direct resolution
        candidate = (md_path / path_obj).resolve()
        if candidate.exists():
            return candidate

        # Try with md_stem subdirectory
        candidate = (md_path / md_stem / path_obj).resolve()
        if candidate.exists():
            return candidate

        return None
