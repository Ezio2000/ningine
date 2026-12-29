"""make — builds models: python packages/assets/blender/make.py [name …] [--all] [--blend] [--jobs 4]
Every file in beasts/ and props/ is a model (`make() → forge.Model`); each is built in a process of its own and written to src/models/<name>.glb. --blend also keeps <name>.blend in dist/blend.
Needs Blender as a Python module: pip install bpy scipy pillow (Python 3.13 for bpy 5.3)."""
import sys, os, subprocess, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../..')); OUT = os.path.join(HERE, '../src/models')
def models(): return {f[:-3]: os.path.join(HERE, d, f) for d in ('beasts', 'props') if os.path.isdir(os.path.join(HERE, d)) for f in sorted(os.listdir(os.path.join(HERE, d))) if f.endswith('.py') and not f.startswith('_')}
def one(name, blend):
    sys.path[:0] = [HERE, os.path.dirname(models()[name])]; import forge, finish; forge.clear(); s = importlib.util.spec_from_file_location(name, models()[name]); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); os.makedirs(OUT, exist_ok=True); finish.finish(m.make(), os.path.join(OUT, name + '.glb'), os.path.join(ROOT, 'dist/blend', name + '.blend') if blend else None)
if __name__ == '__main__':
    a = sys.argv[1:]; blend = '--blend' in a; jobs = int(a[a.index('--jobs') + 1]) if '--jobs' in a else 3; names = list(models()) if '--all' in a else [x for x in a if not x.startswith('--') and not x.isdigit()]
    if len(names) == 1: one(names[0], blend); sys.exit()
    run = []; bad = []
    while names or run:
        while names and len(run) < jobs: n = names.pop(0); run.append((n, subprocess.Popen([sys.executable, os.path.abspath(__file__), n] + (['--blend'] if blend else []), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)))
        n, p = run.pop(0); out, _ = p.communicate(); lines = [l for l in out.splitlines() if l.startswith('  ' + n)]; print(lines[-1] if p.returncode == 0 and lines else f'{n} FAILED\n{out[-3000:]}', flush=True); p.returncode and bad.append(n)
    sys.exit(1 if bad else 0)
