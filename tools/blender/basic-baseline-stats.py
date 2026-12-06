"""Print the baseline table and per-cast timings from a completed capture."""
import json
import math
import sys
from pathlib import Path

def intervals(frames):
    spans = []
    for f in frames:
        if spans and f == spans[-1][-1]+1:
            spans[-1][1] = f
        else:
            spans.append([f,f])
    return spans

def analyze(path):
    data=json.loads(path.read_text())
    all_rows=data["rows"]
    rows=[r for r in all_rows if r["f"]>=0]
    by_frame={r["f"]:r for r in all_rows}
    def maximum(key, subset=rows):
        row=max(subset,key=key)
        return round(key(row),3),row["f"]
    print("\n"+path.parent.name, "metrics.json")
    peak=max(rows,key=lambda r:r["area"])
    idle=by_frame[-18]["calls"]
    blades=[r for r in rows if r["knife"]]
    print("peak %, hero multiple, frame",round(peak["area"]/5760,3),round(peak["area"]/peak["body"],3),peak["f"],
          "overlap %",maximum(lambda r:100*r["over"]/r["body"]),
          "blade px",maximum(lambda r:r["dist"],blades) if blades else None,
          "white pixels",maximum(lambda r:r["white"]), "calls",maximum(lambda r:r["calls"]),"idle",idle)
    for key in ["area","knife","smoke","move","dim","frozen"]:
        print(key,intervals(r["f"] for r in rows if r[key]))
    for i,cast in enumerate(data["casts"]):
        active=[r for r in rows if r["cast"]==i+1 and r["move"]==cast["n"]]
        lit=[r for r in active if r["knife"]]
        # Only the first wind-up/active sweep, exclude camera motion, player translation and entry blend.
        swing=[r for r in active if r["f"]>cast["f"] and r["phase"]<=.48]
        speed=lambda r:math.dist(r["tip"],by_frame[r["f"]-1]["tip"])
        if not active:continue
        print("cast",cast,"judgment",[f for f in data["judgments"] if active[0]["f"]<=f<=active[-1]["f"]],
              "light onset",(lit[0]["f"],round(lit[0]["phase"],3)) if lit else None,
              "speed peak",maximum(speed,swing) if swing else None,"distance",maximum(lambda r:r["dist"],lit) if lit else None)
    for j,hit in enumerate(data["hits"]):
        f=hit["f"]
        end=next((h["f"] for h in data["hits"][j+1:] if h["id"]==hit["id"]),rows[-1]["f"]+1)
        same=[r for r in rows if f<=r["f"]<end]
        next_hit=data["hits"][j+1]["f"] if j+1<len(data["hits"]) else rows[-1]["f"]+1
        beat=[r for r in rows if f<=r["f"]<next_hit]
        effects=[r["f"] for r in rows if len(r["sparks"])>j and r["sparks"][j]]
        moving=[r["f"] for r in beat if len(rows[0]["whiteBodies"])==1 and math.dist(r["target"],by_frame[r["f"]-1]["target"])>.01]
        print("hit",f,"id",hit["id"],"white",sum(r["whiteBodies"][hit["id"]] for r in same),
              "spark",len(effects), "frozen",sum(r["frozen"] for r in beat),
              "target moved",intervals(moving), "blade distance",by_frame[f]["dist"])
    print("actual white by target", [intervals(r["f"] for r in rows if r["whiteBodies"][i])
                                     for i in range(len(rows[0]["whiteBodies"]))])

for file in sorted(Path(sys.argv[1]).glob("*/metrics.json")):
    analyze(file)
