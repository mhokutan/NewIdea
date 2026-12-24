#!/usr/bin/env python3
"""Instagram and TikTok week 1 (CEO 2026-12-24): clean EN copies without the site name on the end card."""
import sys, json, pathlib, importlib.util
spec = importlib.util.spec_from_file_location("ext", pathlib.Path(__file__).parent / "plan_ext.py")
ext = importlib.util.module_from_spec(spec); spec.loader.exec_module(ext)
pm, B, V = ext.pm, ext.B, ext.V
ORDER = ["poleris-board2027","hauling-borders","dovelet-photos","dropolis-rocket","hauling-startsmall","dovelet-chat","dropolis-yourway"]
if __name__ == "__main__":
    work = sys.argv[1]; pathlib.Path(work).mkdir(parents=True, exist_ok=True)
    for n, vid in enumerate(ORDER, 1):
        date, app, slides, hz, langs, mode = V[vid]
        intro, notes = langs["en"]
        p = pm.project_for(app, work, vid, "en")
        cfg = dict(B.APPS[app]); cfg.update(dict(intro=intro, intro_acc=1, slides=slides, notes=[tuple(x) for x in notes], name=pm.NAME[app], lang="en", store=pm.STORE[app]["en"], mode=mode, nourl=True))
        cfg.pop("caps", None)
        B.APPS[vid] = cfg
        B.build(str(p), vid)
        print("JOB", p, "../plan/media", hz, f"{n}-{vid}.en")
