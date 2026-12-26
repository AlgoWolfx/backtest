"""Python + Pillow, fonttools[woff], playwright ve Chrome ile çalıştırılır."""
from pathlib import Path
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen

root = Path(__file__).resolve().parents[1]
out = root / 'cikti'
out.mkdir(exist_ok=True)
dark, light = '#0c0d0f', '#ededeb'
marks = [
    '<path d="M6 22V12M12 26V8M18 20V10M26 16V6" stroke="INK" stroke-width="4"/>',
    '<path fill="INK" fill-rule="evenodd" d="M6 12h1V8h2v4h1v10H9v4H7v-4H6zM12 8h2V4h2v4h2v10h-2v4h-2v-4h-2zM20 10h8v14h-8zM22 12v10h4V12z"/>',
    '<path fill="INK" fill-rule="evenodd" d="M8 4 28 16 8 28V18H4v-4h4zM12 11v3h4v4h-4v3l9-5z"/>'
]
def save(name, body, w=32, h=32):
    (out / (name+'.svg')).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{body}</svg>\n',encoding='utf8')

def symbol(i=1, bg=light, ink=dark, r=8):
    return f'<rect width="32" height="32" rx="{r}" fill="{bg}"/>'+marks[i].replace('INK',ink)

font = instantiateVariableFont(TTFont(root.parent/'site/fonts/archivo-latin-wdth-normal.woff2'),{'wght':760,'wdth':100})
glyphs = font.getGlyphSet()
scale = 16/font['OS/2'].sCapHeight
x, paths = 41, ''
for ch in 'GXREPLAY':
    glyph = glyphs[font.getBestCmap()[ord(ch)]]
    pen = SVGPathPen(glyphs)
    glyph.draw(pen)
    paths += f'<path transform="translate({x:.3f} 24) scale({scale:.7f} -{scale:.7f})" d="{pen.getCommands()}"/>'
    x += (glyph.width-36)*scale
for i,k in enumerate('abc'):
    save('logo-'+k,symbol(i))
for suffix,bg,ink in [('',light,dark),('-acik',dark,light)]:
    icon = symbol(1,bg,ink)
    save('logo-simge'+suffix,icon)
    save('logo-yatay'+suffix,icon+f'<g fill="{bg}">{paths}</g>',round(x+2))
save('logo-tek-renk',marks[1].replace('INK','currentColor'))
save('favicon',symbol())
candles = ''
for i,(y,end) in enumerate([(172,144),(144,124),(124,158),(158,138),(138,92),(92,110),(110,78),(78,56),(56,88),(88,72)]):
    cx = 26+29*i
    color = '#089981' if end<y else '#f23645'
    candles += f'<path stroke="{color}" stroke-width="2" d="M{cx} {min(y,end)-12}v{abs(y-end)+24}"/><rect x="{cx-8}" y="{min(y,end)}" width="16" height="{abs(y-end)}" fill="{color}"/>'
save('404',candles+'<path stroke="#a1a4a9" stroke-dasharray="5 6" d="M302 72H460"/>',480,240)

pw = sync_playwright().start()
browser = pw.chromium.launch(channel='chrome')
page = browser.new_page()
page.goto((root/'kaynak-kod/tasarim.html').as_uri())
def place(tag,x,y,extra='',body=''):
    return f'<{tag} style="left:{x}px;top:{y}px;{extra}">{body}</{tag}>'
def pic(name,x,y,w):
    return f'<img src="../cikti/{name}" style="left:{x}px;top:{y}px;width:{w}px">'
def render(name,w,h,body,transparent=False):
    page.set_viewport_size(dict(width=w,height=h))
    page.evaluate('(s)=>document.body.innerHTML=s',body)
    page.evaluate('async()=>{await Promise.all([...document.images].map(i=>i.decode()));await document.fonts.ready}')
    data = page.screenshot(omit_background=transparent)
    im = Image.open(BytesIO(data))
    if name:
        im.save(out/(name+'.png'),optimize=True)
    return im

page.evaluate("document.body.style.background='transparent'")
def raster(n,r=8):
    view = "-3 -3 38 38" if n==512 and not r else "0 0 32 32"
    return render(None,n,n,f'<svg width="{n}" height="{n}" viewBox="{view}"><rect x="-3" y="-3" width="38" height="38" fill="{light if not r else "none"}"/>{symbol(r=r)}</svg>',True)
frames = [raster(n) for n in (16,32,48)]
frames[-1].save(out/'favicon.ico',sizes=[i.size for i in frames],append_images=frames[:-1])
for name,n,r in [('apple-touch-icon',180,0),('icon-192',192,8),('icon-512',512,8),('icon-maskable-512',512,0),('profil',1080,0)]:
    im = raster(n,r)
    (im if r else im.convert('RGB')).save(out/(name+'.png'))
page.evaluate("document.body.style.background=''")
sheet = ''
for i,k in enumerate('abc'):
    for j,(bg,ink) in enumerate([(dark,light),(light,dark)]):
        col = 800*i
        top = 675*j
        sheet += place('div',col,top,f'background:{bg};width:800px;height:675px')
        sheet += place('b',col+60,top+44,f'color:{ink}',k.upper())
        for size,y in [(256,78),(64,394),(32,502),(16,580)]:
            fs = min(58,size*.77)
            sheet += place('article',col,top+y,f'width:800px;height:{size}px;font-size:{fs}px;color:{ink};gap:{min(32,size/3)}px',f'<svg width="{size}" height="{size}" viewBox="0 0 32 32">{symbol(i,ink,bg)}</svg>GXREPLAY')
render('logo-oneriler',2400,1350,sheet)

def crop(src,x,y,w,h,sx,sy,z):
    return place('section',x,y,f'width:{w}px;height:{h}px',f'<img src="../kaynak/{src}.webp" style="width:{1600*z}px;left:{-sx*z}px;top:{-sy*z}px">')
def card(name,src,headline,sub,fs,frame):
    og = name.startswith('og')
    story = name.endswith('hikaye')
    w,h = (1200,630) if og else (1080,1920 if story else 1350)
    pad = 64 if og else 72
    top = 266 if story else 72
    body = pic('logo-yatay.svg',pad,top,184 if og else 234)
    body += place('h1',pad,top+(119 if og else 144),f'font-size:{fs}px;white-space:nowrap',headline)
    if sub:
        body += place('small',pad,top+(119 if og else 144)+round(fs*1.04*(1+headline.count('<br>')))+(26 if og else 32),f'font-size:{25 if og else 40}px;white-space:nowrap',sub)
    render(name,w,h,body+crop(src,*frame))
card('og-ana','emir','Sonraki mumu<br>görmeden<br>karar ver.','Mum mum backtest.<br>Tarayıcında, ücretsiz.',70,(604,106,532,418,728,187,.64))
card('og-rehber','oturum','İlk backtestin<br>için beş adım.','GXREPLAY nasıl kullanılır',73,(604,64,532,502,552,379,1))
card('duyuru-dikey','emir','Sonraki mumu<br>görmeden karar ver.','Ücretsiz backtest.',96,(72,584,936,694,601,117,.98))
card('duyuru-hikaye','ilerlet','Geçmişe dön,<br>mumları tek tek aç.','Ücretsiz backtest.',99,(72,778,936,875,64,118,.97))
card('ozellik-sablon','sablon','FVG, Order Block, Breaker.<br>Şablonların hazır.','',75,(72,446,936,832,57,55,.947))
card('ozellik-sonuc','sonuc','Her işlemin kaydı<br>ve sonucu.','Örnek hesap',104,(72,590,936,684,49,164,1.245))
preview = pic('logo-oneriler.png',48,48,960)
preview += place('div',1040,48,'background:#ededeb;width:512px;height:184px;border-radius:14px')
preview += pic('logo-yatay-acik.svg',1096,104,392)+pic('logo-yatay.svg',1096,275,392)
for i,n in enumerate(['logo-simge.svg','logo-simge-acik.svg','logo-tek-renk.svg','favicon.svg','apple-touch-icon.png','icon-192.png','icon-512.png','icon-maskable-512.png']):
    xx,yy = 1056+i%4*124,386+i//4*110
    if i in (1,2):
        preview += place('div',xx-5,yy-5,'width:98px;height:98px;background:#ededeb')
    preview += pic(n,xx,yy,88)
for i,n in enumerate(['og-ana','og-rehber']):
    preview += pic(n+'.png',48+i*764,636,740)
for i,n in enumerate(['duyuru-dikey','ozellik-sablon','ozellik-sonuc','duyuru-hikaye']):
    preview += pic(n+'.png',48+i*382,1072,358)
preview += pic('profil.png',48,1552,176)+pic('404.svg',294,1536,388)
for n in (16,32,48):
    preview += pic('favicon.ico',720+n*6,1620,n)
render('onizleme',1600,1776,preview)
browser.close()
pw.stop()

