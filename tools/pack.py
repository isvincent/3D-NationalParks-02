"""打包可上傳 GitHub 的 zip：python tools/pack.py → dist/taiwan-national-parks-3d.zip"""
import pathlib, re, sys, zipfile

root = pathlib.Path(__file__).resolve().parent.parent
out = root / 'dist' / 'taiwan-national-parks-3d.zip'
SKIP = {'.claude', '.git', 'dist', 'node_modules', '__pycache__'}
files = sorted(p for p in root.rglob('*') if p.is_file() and not SKIP & set(p.relative_to(root).parts))
names = {p.relative_to(root).as_posix() for p in files}

# 打包前確認離線清單與模組引用的檔案都存在
sw = (root / 'sw.js').read_text(encoding='utf-8')
need = set(re.findall(r"'\./([\w./-]+\.\w+)'", sw))
for block, folder, ext in re.findall(r"\.\.\.\[([^\]]+)\]\.map\(\(n\) => `\./([\w/]+)/\$\{n\}\.(\w+)`", sw):
    need |= {f'{folder}/{n}.{ext}' for n in re.findall(r"'([\w-]+)'", block)}
for p in files:
    if p.suffix == '.js':
        for ref in re.findall(r"from '(\.{1,2}/[^']+)'", p.read_text(encoding='utf-8')):
            need.add((p.parent / ref).resolve().relative_to(root).as_posix())
missing = sorted(need - names)
if missing:
    sys.exit('缺少檔案：' + '、'.join(missing))
not_cached = sorted(n for n in names if n.startswith('js/') and n not in need)
if not_cached:
    print('提醒：未列入離線快取', not_cached)

out.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for p in files:
        z.write(p, p.relative_to(root).as_posix())
print(f'{out.relative_to(root)}：{len(files)} 個檔案，{out.stat().st_size / 1024:.0f} KB')
