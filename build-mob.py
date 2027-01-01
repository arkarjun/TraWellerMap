import re
import os
d = os.path.dirname(os.path.abspath(__file__)) + '/'
t = open(d + 'src/template-mob.html').read()
logic = open(d + 'src/logic.js').read()
app = open(d + 'src/app.js').read()
assert '/*__LOGIC__*/' in t and '/*__APP__*/' in t and '/*__GIF__*/' in t
gif = open(d + 'src/gif.js').read()
t = t.replace('/*__GIF__*/', gif)
out = t.split('/*__LOGIC__*/')[0] + logic + t.split('/*__LOGIC__*/')[1].split('/*__APP__*/')[0] + app + t.split('/*__APP__*/')[1]
os.makedirs(d + 'mob', exist_ok=True)
open(d + 'mob/index.html', 'w').write(out)
# assets/icons/... and assets/music/... are relative paths hard-coded inside the
# unmodified logic.js / app.js; mob/index.html lives one directory deeper than the
# desktop index.html, so without this they'd resolve to mob/assets/... (404). A
# symlink keeps logic.js/app.js completely untouched while fixing the path.
link = d + 'mob/assets'
if not os.path.exists(link):
    os.symlink('../assets', link)
print(len(out))
