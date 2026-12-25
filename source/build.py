# Builds the downloadable game and its update files. Run from the source folder:
#   python3 build.py VERSION "what's new"
#   MINUTES=10 python3 build.py ...   to warn players for longer than 5 minutes
# VERSION must be a whole number higher than the one in ../update/version.json. Commit and push, and every copy updates itself.
import sys,re,json,base64,os
v=int(sys.argv[1]); note=sys.argv[2]; addr='https://raw.githubusercontent.com/Pacogod123/The-Lamp-Of-Wikmere/main/update/'
server=os.environ.get('SERVER','https://game.wolfpackosrs.synology.me') # where the game server lives
minutes=float(os.environ.get('MINUTES','5')) # how long players are warned before this version goes live
page_to=sys.argv[3] if len(sys.argv)>3 else '..'; out=page_to+'/update'
os.makedirs(out,exist_ok=True); S='site/'
h=open(S+'index.html').read(); body=re.search(r'<body>(.*?)</body>',h,re.S).group(1); order=re.findall(r'<script src="(js/[^"]+)"',body); body=re.sub(r'<script src=.*?</script>\s*','',body)
b64=lambda p:base64.b64encode(open(p,'rb').read()).decode(); F='lib/'
fonts=f"@font-face{{font-family:Almendra;font-weight:700;src:url(data:font/woff2;base64,{b64(F+'almendra-latin-700-normal.woff2')})}}"+''.join(f"@font-face{{font-family:'Alegreya Sans';font-weight:{w};src:url(data:font/woff2;base64,{b64(F+f'alegreya-sans-latin-{w}-normal.woff2')})}}" for w in (400,500,700,800))
extra="#newver{position:fixed;z-index:9;left:50%;top:14px;transform:translateX(-50%);display:flex;flex-wrap:wrap;gap:8px;align-items:center;max-width:calc(100% - 28px);background:#35233f;color:#f6ecd9;padding:10px 14px;border-radius:10px;box-shadow:0 0 0 3px #7fe8ff,0 8px 24px #0008;font-weight:700}claude-share,claude-header{display:none}"
pack={'v':v,'html':body,'css':fonts+open(S+'style.css').read()+extra,'lib':open('lib/three.min.js').read(),'server':server,'js':f'const SERVER = {json.dumps(server)};\n'+'\n'.join(open(S+o).read() for o in order)}
json.dump(pack,open(out+'/game.json','w')); json.dump({'v':v,'note':note,'minutes':minutes},open(out+'/version.json','w'))
safe=json.dumps({**pack,'address':addr}).replace('<','\\u003c')
page=f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>The Lamp of Wickmere</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{{height:100%;margin:0;background:#a98fae}}#boot{{height:100%;display:grid;place-content:center;text-align:center;color:#f6ecd9;font:700 20px/1.4 "Segoe UI",sans-serif;background:#35233f}}#boot h1{{font:700 44px/1.1 Georgia,serif;margin:0 0 10px}}</style></head>
<body><div id="boot"><h1>The Lamp of Wickmere</h1><p id="bootmsg">Opening</p></div>
<script type="application/json" id="pack">{safe}</script>
<script>{open('boot.js').read()}</script></body></html>'''
open(page_to+'/The Lamp of Wickmere.html','w').write(page); print('version',v,len(page)//1024,'KB')
