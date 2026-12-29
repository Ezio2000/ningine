"""python packages/assets/blender/make.py name… [--all] [--blend] [--jobs N] — models, from their scripts (beasts/, props/) to packages/assets/src/models/<name>.glb; --blend: and to dist/blend/<name>.blend.
A script makes the one it is called after (`make`), or several (`make_<name>`). Needs Blender as a Python module: pip install bpy scipy pillow (Python 3.13 for bpy 5.3)"""
import sys, os, re, glob, subprocess, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../..')); OUT = os.path.join(HERE, '../src/models')
def models():
    """name → (its script, the function in it that makes it)"""
    out = {}
    for d in ('beasts', 'props'):
        for f in sorted(glob.glob(f'{HERE}/{d}/*.py')): many = re.findall(r'^def make_(\w+)', open(f, encoding='utf-8').read(), re.M); out.update({n: (f, 'make_' + n) for n in many} if many else {os.path.basename(f)[:-3]: (f, 'make')})
    return out
def one(name, blend):
    path, fn = models()[name]; sys.path[:0] = [HERE, os.path.dirname(path)]; import forge, finish; forge.clear(); s = importlib.util.spec_from_file_location(os.path.basename(path)[:-3], path); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); os.makedirs(OUT, exist_ok=True); finish.finish(getattr(m, fn)(), os.path.join(OUT, name + '.glb'), os.path.join(ROOT, 'dist/blend', name + '.blend') if blend else None)
if __name__ == '__main__':
    a = sys.argv[1:]; blend = '--blend' in a; jobs = int(a[a.index('--jobs') + 1]) if '--jobs' in a else max(1, (os.cpu_count() or 2) - 1); names = [x for i, x in enumerate(a) if not x.startswith('--') and (i == 0 or a[i - 1] != '--jobs')] or (list(models()) if '--all' in a else [])
    if not names: sys.exit(__doc__ + '\nmodels: ' + ' '.join(models()))
    if len(names) == 1: one(names[0], blend); sys.exit()
    run = []; bad = []
    while names or run:
        while names and len(run) < jobs: n = names.pop(0); run.append((n, subprocess.Popen([sys.executable, os.path.abspath(__file__), n] + (['--blend'] if blend else []), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)))
        n, p = run.pop(0); out, _ = p.communicate(); lines = [l for l in out.splitlines() if l.startswith('  ' + n)]; print(lines[-1] if p.returncode == 0 and lines else f'{n} FAILED\n{out[-3000:]}', flush=True); p.returncode and bad.append(n)
    sys.exit(1 if bad else 0)
