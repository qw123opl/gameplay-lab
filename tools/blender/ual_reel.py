"""Library source frames at 24 Hz, output pose samples at 150 Hz, film at 25 Hz."""
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / 'docs/assassin-art/styles/blender/ual-preview'
FPS = 150
FILM_FPS = 25
# Library, action, last baked sample, (normalized time, source frame) knots.
CLIPS = {
    'idle': (1, 'Sword_Idle', 250, [(0, 0), (1, 40)]),
    'run': (1, 'Sprint_Loop', 100, [(0, 0), (1, 16)]),
    'dodge': (1, 'Roll', 36, [(0, 0), (.12, 1), (.20, 8), (.50, 14), (.72, 19), (1, 26)]),
    'dodge_c': (1, 'Crouch_Fwd_Loop', 36, [(0, 0), (.25, 4), (.67, 15), (1, 24)]),
    'light': (2, 'Melee_Hook', 90, [(0, 1), (.30, 4.8), (.48, 7.6), (1, 11)]),
    'light2': (2, 'Melee_Hook', 90, [(0, 1), (.30, 4.8), (.48, 7.6), (1, 11)]),
    'finisher': (2, 'Sword_Regular_C', 210, [(0, 8.8), (.30, 13.6), (.48, 18.4), (1, 48)]),
    'flurry': (2, 'Melee_Hook', 250, [(0, 0), (1, 11)]),
    'dashstab': (2, 'Sword_Regular_C', 120, [(0, 13), (.30, 14.4), (.48, 18.4), (1, 32)]),
    'backstab': (1, 'Sword_Attack', 140, [(0, 2), (.30, 8), (.48, 10.4), (1, 23)]),
    'chainhit': (1, 'Sword_Attack', 42, [(0, 6), (.30, 8.4), (.48, 10), (1, 12)]),
    'cast': (2, 'OverhandThrow', 88, [(0, 3), (.31, 7), (.41, 8), (.56, 10), (.70, 12), (1, 16)]),
    'charge': (2, 'Sword_Regular_A', 120, [(0, 0), (.70, 4), (1, 4)]),
    'hurt': (1, 'Hit_Chest', 54, [(0, 0), (.52, 6.4), (1, 8)]),
}
NAMES = ['備戰', '疾跑', 'A 前滾翻', 'C 前衝閃身', '輕擊一', '輕擊二', '收尾',
         '亂舞六刀', '滾後突刺', '背刺', '奧義連刺', '煙幕', '蓄力', '受擊']
SHOTS = [(name, zh, 'Melee_Hook / Sword_Regular_B / Sword_Regular_C' if name == 'flurry' else clip,
          count / FPS * FILM_FPS)
         for (name, (_, clip, count, _)), zh in zip(CLIPS.items(), NAMES)]
STRIP = [round(10000 * i / 15) for i in range(16)]


def timeline(name, duration):
    if name in ('idle', 'run'):
        return [(round(10000 * ((i / duration) % 1)), '循環') for i in range(100)]
    if name.startswith('dodge'):
        speeds = (1, .5)
    elif name in ('cast', 'hurt', 'charge'):
        speeds = (1, .5)
    else:
        speeds = (1, 1, .5)
    result = []
    for i, speed in enumerate(speeds):
        count = round(duration / speed)
        label = '半速  0.5×' if speed == .5 else f'原速  1×   ·   {i+1}'
        result.extend((round(j * 10000 / (count - 1)), label) for j in range(count))
    return result
