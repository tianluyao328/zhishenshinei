"""Build an offline, dependency-free single HTML file."""
from pathlib import Path
import json
R=Path(__file__).resolve().parents[1]
page=(R/'app/shell.html').read_text()
page=page.replace('/* INLINE_CSS */',(R/'app/style.css').read_text()+'\n'+(R/'app/glass.css').read_text()+'\n'+(R/'app/cinema.css').read_text()+'\n'+(R/'app/daylight.css').read_text())
sources=json.loads((R/'app/sources.json').read_text())
page=page.replace('// INLINE_DATA',(R/'app/content.js').read_text()+'\nconst SOURCES='+json.dumps(sources,ensure_ascii=False)+';')
page=page.replace('// INLINE_ENGINE',(R/'app/engine.js').read_text()+'\n'+(R/'app/assessment.js').read_text()+'\n'+(R/'app/experience.js').read_text()+'\n'+(R/'app/scene3d.js').read_text())
page=page.replace('// INLINE_APP',(R/'app/main.js').read_text())
(R/'index-legacy.html').write_text(page)
print(f'Built index-legacy.html: {len(page.encode()):,} bytes')
