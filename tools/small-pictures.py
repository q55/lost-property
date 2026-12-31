# Second step after pack-models.mjs: pip install pillow, then in the folder of the game: python3 tools/small-pictures.py <folder with the packed models>
# Every picture inside a model is made small (128 dots), the full ones go together into pics/<model>.pics. The same for tex/: small ones in tex/lo/.
# Always start from the packed models, never from the ones this made: their full pictures are already gone.
import glob, io, json, os, struct, sys
from PIL import Image
S = 128; os.makedirs('pics', exist_ok=True); os.makedirs('tex/lo', exist_ok=True)
for f in sorted(glob.glob(sys.argv[1] + '/*.glb')):
    d = open(f, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = d[28 + n:]; name = os.path.basename(f)
    im = {i['bufferView']: i for i in j.get('images', [])}; assert not any('extras' in i for i in im.values()), name + ' is already small'
    big, parts, at = b'', [], 0
    for k, v in enumerate(j['bufferViews']):
        t = v.get('extensions', {}).get('EXT_meshopt_compression') or v; o = t.get('byteOffset', 0); c = b[o:o + t['byteLength']]
        if k in im:
            p = Image.open(io.BytesIO(c))
            if max(p.size) > S: im[k]['extras'] = {'full': [len(big), len(c)]}; big += c; p.thumbnail((S, S), Image.LANCZOS); z = io.BytesIO(); p.save(z, 'WEBP', quality=80, method=6); c = z.getvalue()
        parts.append(b'\0' * (-at % 4) + c); at += -at % 4; t['byteOffset'] = at; t['byteLength'] = len(c); at += len(c)
    B = b''.join(parts); B += b'\0' * (-len(B) % 4); j['buffers'][0]['byteLength'] = len(B); J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
    open(name, 'wb').write(struct.pack('<III', 0x46546c67, 2, 28 + len(J) + len(B)) + struct.pack('<II', len(J), 0x4e4f534a) + J + struct.pack('<II', len(B), 0x4e4942) + B)
    if big: open('pics/' + name.replace('.glb', '.pics'), 'wb').write(big)
for f in glob.glob('tex/*.jpg'): p = Image.open(f); p.thumbnail((S, S), Image.LANCZOS); p.save('tex/lo/' + os.path.basename(f), quality=85)
