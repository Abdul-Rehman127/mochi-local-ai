# Checks the colour pairs used by the app. Run: python3 tools/contrast.py
import sys
def L(h):
    h=h.lstrip('#'); r,g,b=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    f=lambda c: c/12.92 if c<=0.03928 else ((c+0.055)/1.055)**2.4
    return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b)
def cr(a,b):
    x,y=sorted([L(a),L(b)],reverse=True); return (x+0.05)/(y+0.05)
light=dict(ink='#3b2a35',soft='#6e5c69',paper='#fffdfa',bg='#fff6f0',theirs='#f6efe6',mine='#ffd3df',berry='#c8325e',onberry='#ffffff',berryink='#8f1f43',link='#b02558',danger='#b0304f',ctl='#9a8290',matcha='#2f8565')
dark=dict(ink='#fbeff2',soft='#c4aab6',paper='#2b2026',bg='#1d1519',theirs='#382b33',mine='#6a2f47',berry='#f07a9c',onberry='#2a0f1b',berryink='#ffd3df',link='#ff9db8',danger='#ff9db3',ctl='#8d7a87',matcha='#6fcfa6')
bad=0
for name,t in (('light',light),('dark',dark)):
    for fg,bgk in [('ink','paper'),('ink','bg'),('soft','paper'),('soft','theirs'),('soft','mine'),('onberry','berry'),('link','theirs'),('danger','theirs'),('ink','mine' if name=='dark' else 'theirs'),('berryink','mine' if name=='light' else 'paper')]:
        r=cr(t[fg],t[bgk]); ok=r>=4.5; bad+=not ok; print(name,fg,'on',bgk,round(r,2),'ok' if ok else 'FAIL')
    for fg,bgk in [('ctl','paper'),('matcha','paper'),('ctl','theirs')]:
        r=cr(t[fg],t[bgk]); ok=r>=3.0; bad+=not ok; print(name,fg,'on',bgk,round(r,2),'ok' if ok else 'FAIL')
sys.exit(1 if bad else 0)
