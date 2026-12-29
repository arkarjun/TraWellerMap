import re
import os
d=os.path.dirname(os.path.abspath(__file__))+'/'
t=open(d+'src/template.html').read()
logic=open(d+'src/logic.js').read(); app=open(d+'src/app.js').read()
assert '/*__LOGIC__*/' in t and '/*__APP__*/' in t and '/*__GIF__*/' in t
gif=open(d+'src/gif.js').read()
t=t.replace('/*__GIF__*/',gif)
out=t.replace('/*__LOGIC__*/',lambda m:logic) if False else t.split('/*__LOGIC__*/')[0]+logic+t.split('/*__LOGIC__*/')[1].split('/*__APP__*/')[0]+app+t.split('/*__APP__*/')[1]
open(d+'index.html','w').write(out)
print(len(out))
