"""Make a single file build from Vite's dist, also usable via file://."""
from pathlib import Path
import re,base64,mimetypes
d=Path('dist')
def data(p):
 return 'data:'+(mimetypes.guess_type(p.name)[0] or 'application/octet-stream')+';base64,'+base64.b64encode(p.read_bytes()).decode()
html=(d/'index.html').read_text()
js=next((d/'assets').glob('*.js')).read_text()
css=next((d/'assets').glob('*.css')).read_text()
css=re.sub(r'/assets/[\w.-]+\.woff2?',lambda m:data(d/m.group()[1:]),css)
for path in Path('public').iterdir():
 if path.name=='danang.bin':
  js=js.replace('./danang.bin',data(path))
 else:
  js=js.replace(path.name,data(path))
js=js.replace('loadAsync(`./`+','loadAsync(""+')
html=re.sub(r'<script type="module".*?</script>','',html)
html=re.sub(r'<link rel="stylesheet".*?>',lambda m:'<style>'+css+'</style>',html)
html=html.replace('</body>','<script type="module">'+js+'</script></body>')
notices='\n'.join(f.read_text() for f in Path('licenses').glob('*.txt'))
Path('DaNang.html').write_text(html+'\n<!--'+notices.replace('--','- -')+'-->')
