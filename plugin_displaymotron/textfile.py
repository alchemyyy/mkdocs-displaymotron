"""Text and binary file rendering module for Displaymotron plugin."""

import html


def render_text(file_path, label, encoding, collapsed, download_path=None):
    """Render text file as collapsible details block."""
    try:
        with open(file_path, "r", encoding=encoding) as fh:
            content = fh.read()
    except Exception as exc:
        return _render_details(
            label,
            f"Error reading file: {html.escape(str(exc))}",
            collapsed,
            is_error=True
        )

    ext = file_path.suffix.lstrip(".").lower()
    lang_class = f"language-{ext}" if ext else ""
    escaped = html.escape(content)

    return _render_details(
        label,
        f'<pre><code class="{lang_class}">{escaped}</code></pre>',
        collapsed,
        download_path=download_path
    )


def render_binary(file_path, label, collapsed, download_path=None):
    """Render binary file with hex preview."""
    try:
        with open(file_path, "rb") as fh:
            data = fh.read(256)

        hex_lines = []
        for i in range(0, len(data), 16):
            chunk = data[i:i+16]
            hex_part = ' '.join(f'{b:02x}' for b in chunk)
            ascii_part = ''.join(chr(b) if 32 <= b < 127 else '.' for b in chunk)
            hex_lines.append(f"{i:08x}  {hex_part:<48}  {ascii_part}")

        hex_dump = '\n'.join(hex_lines)
        if len(data) == 256:
            hex_dump += '\n\n[Showing first 256 bytes of binary file]'

        escaped = html.escape(hex_dump)

        return _render_details(
            label,
            f'<pre><code class="language-hexdump">{escaped}</code></pre>',
            collapsed,
            download_path=download_path
        )
    except Exception as exc:
        return _render_details(
            label,
            f"Error reading binary file: {html.escape(str(exc))}",
            collapsed,
            is_error=True
        )


def _render_details(label, inner_html, collapsed, is_error=False, download_path=None):
    """Render HTML details block with optional download button."""
    label_html = html.escape(label)
    open_attr = "" if collapsed else " open"
    class_attr = "displaymotron-text" + (" error" if is_error else "")

    # Build download button HTML if path is provided
    download_btn = ""
    if download_path and not is_error:
        escaped_path = html.escape(download_path)
        escaped_filename = html.escape(label)
        download_btn = (
            f'<a href="{escaped_path}" download="{escaped_filename}" '
            f'class="displaymotron-download" title="Download {escaped_filename}" '
            f'onclick="event.stopPropagation();">'
            f'<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" '
            f'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
            f'stroke-linejoin="round">'
            f'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>'
            f'<polyline points="7 10 12 15 17 10"/>'
            f'<line x1="12" y1="15" x2="12" y2="3"/>'
            f'</svg>'
            f'</a>'
        )

    return (
        f'<details class="{class_attr}"{open_attr}>'
        f'<summary>{download_btn}<span class="displaymotron-label">{label_html}</span></summary>\n'
        f'{inner_html}\n'
        f'</details>'
    )


def get_head_injection():
    """Return CSS styles for text file display."""
    return '''<style>
.displaymotron-text summary {
    display: flex;
    align-items: center;
    gap: 0.5em;
    cursor: pointer;
}
.displaymotron-download {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0.25em;
    color: inherit;
    opacity: 0.7;
    transition: opacity 0.2s;
    text-decoration: none;
}
.displaymotron-download:hover {
    opacity: 1;
}
.displaymotron-label {
    flex: 1;
}
</style>'''

