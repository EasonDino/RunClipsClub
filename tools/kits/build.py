"""用法：python3 tools/kits/build.py [風格 …]。需要 pip install bpy（Blender 的 Python 版）"""
import sys, os, importlib
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
from lib import export
out = os.path.join(here, '..', '..', 'js', 'kits'); os.makedirs(out, exist_ok=True)
for name in sys.argv[1:] or ['japan', 'gothic', 'magic', 'cyber', 'retro', 'marks']: export(importlib.import_module(name).MODELS, os.path.abspath(os.path.join(out, name + '.js')))
