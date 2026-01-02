"""Figure/caption module for Displaymotron plugin."""

import re

IMAGE_EXTENSIONS = frozenset([".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".bmp"])

# Pattern to parse key=value or key="value with spaces"
_ATTR_PATTERN = re.compile(r'([\w-]+)=(["\'])(.+?)\2|([\w-]+)=(\S+)')

# Pattern to find consecutive figures on same line
_CONSECUTIVE_FIGURES_PATTERN = re.compile(
    r"(!\[[^\]]*\]\([^)]+\)\{[^}]*caption[^}]*\}\s*)+"
)


def _parse_attributes(attr_string):
    """Parse attribute string into dictionary."""
    if not attr_string:
        return {}
    attrs = {}
    for m in _ATTR_PATTERN.finditer(attr_string):
        if m.group(1):  # quoted value
            attrs[m.group(1)] = m.group(3)
        elif m.group(4):  # unquoted value
            attrs[m.group(4)] = m.group(5)
    return attrs


def has_figure_attrs(attrs_str):
    """Check if attributes contain figure-specific options."""
    if not attrs_str:
        return False
    attrs = _parse_attributes(attrs_str)
    figure_keys = {"caption", "caption-width", "caption-align", "caption-style"}
    return bool(figure_keys & set(attrs.keys()))


def render_single(src_path, alt_text, attrs_str, in_row=False):
    """Render a single figure element with image and caption."""
    attrs = _parse_attributes(attrs_str)

    # Extract figure-specific attributes
    caption = attrs.pop("caption", None)
    caption_width = attrs.pop("caption-width", None)
    caption_align = attrs.pop("caption-align", "center")
    caption_style = attrs.pop("caption-style", "")

    # Figure container attributes
    fig_align = attrs.pop("align", "center")
    fig_class = attrs.pop("class", "")

    # Remaining attributes go to the img element
    img_attrs = []
    img_width = None
    for key, val in attrs.items():
        if key == "width":
            img_width = val
        img_attrs.append(f'{key}="{val}"')

    if alt_text:
        img_attrs.append(f'alt="{alt_text}"')

    img_attrs_str = " ".join(img_attrs)

    # Build figcaption style
    figcaption_styles = []

    # Caption width: default to image width if not specified
    if caption_width:
        figcaption_styles.append(f"max-width: {caption_width}")

    figcaption_styles.append(f"text-align: {caption_align}")

    if caption_style:
        figcaption_styles.append(caption_style)

    figcaption_style_str = "; ".join(figcaption_styles)

    # Build figure style
    if in_row:
        # In a row, use flex: 1 to share space equally
        fig_styles = ["flex: 1", "min-width: 0"]
    else:
        fig_styles = ["display: inline-block"]
        # Apply width to figure container for proper sizing
        if img_width:
            if img_width.isdigit():
                fig_styles.append(f"width: {img_width}px")
            else:
                fig_styles.append(f"width: {img_width}")

        if fig_align == "center":
            fig_styles.append("display: block")
            fig_styles.append("margin-left: auto")
            fig_styles.append("margin-right: auto")
            fig_styles.append("text-align: center")
        elif fig_align == "left":
            fig_styles.append("float: left")
            fig_styles.append("margin-right: 1em")
        elif fig_align == "right":
            fig_styles.append("float: right")
            fig_styles.append("margin-left: 1em")

    fig_style_str = "; ".join(fig_styles)
    fig_class_str = (
        f'class="displaymotron-figure {fig_class}"'
        if fig_class
        else 'class="displaymotron-figure"'
    )

    # Build HTML
    html_lines = [
        f'<figure {fig_class_str} style="{fig_style_str}">',
        f'  <img src="{src_path}" {img_attrs_str}>',
    ]

    if caption:
        html_lines.append(
            f'  <figcaption style="{figcaption_style_str}">{caption}</figcaption>'
        )

    html_lines.append("</figure>")

    return "\n".join(html_lines)


def render(src_path, alt_text, attrs_str):
    """Render figure element (single figure, not in a row)."""
    return render_single(src_path, alt_text, attrs_str, in_row=False)


def render_row(figures):
    """Render multiple figures in a row.

    Args:
        figures: List of (src_path, alt_text, attrs_str) tuples
    """
    html_parts = ['<div class="displaymotron-figure-row">']
    for src_path, alt_text, attrs_str in figures:
        html_parts.append(render_single(src_path, alt_text, attrs_str, in_row=True))
    html_parts.append("</div>")
    return "\n".join(html_parts)


def get_head_injection():
    """Return CSS to inject into page head for figure support."""
    return """
<style>
.displaymotron-figure {
  margin: 0.5em 0;
}
.displaymotron-figure img {
  display: block;
  width: 100%;
  max-width: 100%;
  height: auto;
}
.displaymotron-figure figcaption {
  margin-top: 0.5em;
  font-size: 0.9em;
  color: #e0e0e0;
  font-style: italic;
  text-align: center;
}
.displaymotron-figure-row {
  display: flex;
  gap: 1em;
  width: 100%;
  margin: 0.5em 0;
}
.displaymotron-figure-row .displaymotron-figure {
  margin: 0;
}
</style>
"""
