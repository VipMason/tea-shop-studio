from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from shutil import copyfile
import os
os.chdir(Path(__file__).resolve().parent)
out=Path('dist');out.mkdir(exist_ok=True)
for g,title,tag,credit in [('orchard','茶山小铺','山野茶事','Bazaar · Surya Kasturi')]:
 p=Path(g)/'src'
 html=Path('common/page.html').read_text('utf8').replace('@name',title).replace('@id',g).replace('@tag',tag).replace('@credit',credit)
 (p/'index.html').write_text(html,'utf8')
 for file in ['paint.js','app.js','style.css','platform.js']:copyfile(Path('common')/file,p/file)
 files=['index.html','style.css','paint.js','platform.js','core.js','scene.js','app.js']
 with ZipFile(out/(g+'.zip'),'w',ZIP_DEFLATED) as z:
  for file in files:z.write(p/file,file)
 print(g,(out/(g+'.zip')).stat().st_size)
 (p.parent/'play.html').write_text(html.replace('./','./src/').replace('<script src="./src/platform.js">','<script src="../browser.js"></script><script src="./src/platform.js">'),'utf8')
