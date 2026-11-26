"""自由城市街区布局。数据由 shared/city.ts 的 buildLayout() 导出。"""
from __future__ import annotations

import json
from pathlib import Path

_LAYOUT = None


def load_layout():
    global _LAYOUT
    if _LAYOUT is None:
        path = Path(__file__).with_name("free_city_layout.json")
        _LAYOUT = json.loads(path.read_text(encoding="utf-8"))
    return _LAYOUT


layout = load_layout()
