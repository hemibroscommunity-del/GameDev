"""A pose guide for an image maker: 8 stick figures running to the right,
seen from the side, his NEAR arm and leg blue and his FAR ones orange.

v2.3.7165 (card ART): the owner's image makers (ChatGPT, then Gemini) drew
the run to the right as ONE step twice, and turned his chest to us and away,
because the guide they were given (today's game bro, ./newbro-strip.py's
"the guide") shows two legs alike in a small pixel figure: its two steps
read as one, and they copied that.  The owner: "Redo right (east run)".
With the near and the far limbs coloured, which leg leads each step cannot
be misread; Gemini's next strip from it was drawn frame by frame, side on.

  python3 tools/art/figure-render/pose-guide.py OUT.png

Each leg goes through LEG's eight phases, the far one four behind; each
arm swings opposite the leg on its side; frames 4 and 8 have both feet off
the ground (LIFT).  The frame numbers on it are labels: the prompt tells
the image maker not to draw them.
"""
import sys
import math
from PIL import Image, ImageDraw, ImageFont
W, H, N = 300, 360, 8
GROUND = 320
THIGH, SHIN, FOOT = 62, 60, 22
UPPER, FORE = 44, 40
TORSO, HEAD = 78, 22
# one leg's phase: (thigh, shin) angles from straight down, degrees, + = forward (to the right)
LEG = [(30, 12),    # 0 reaches forward, heel touching
       (8, -22),    # 1 flat under him, knee bent
       (-24, -34),  # 2 pushes off behind
       (-32, -78),  # 3 trails behind, heel up (in the air)
       (-12, -105), # 4 folded behind him, heel high
       (22, -70),   # 5 swings through, knee forward
       (72, -12),   # 6 knee driven up, shin hanging
       (42, 22)]    # 7 reaches forward (in the air)
LIFT = [0, 0, 0, 16, 0, 0, 0, 16]   # frames 4 and 8 (0-based 3, 7): both feet off the ground
NEAR, FAR = (37, 104, 219), (232, 128, 32)
BODY = (120, 120, 120)

def pt(o, ang, ln):
    a = math.radians(ang)
    return (o[0] + ln * math.sin(a), o[1] + ln * math.cos(a))

def leg(hip, k):
    t, s = LEG[k % 8]
    knee = pt(hip, t, THIGH); ankle = pt(knee, s, SHIN)
    # the foot points forward, tilted with the shin a little
    toe = pt(ankle, 90 + min(0, s) * 0.3 + (max(0, s) * 0.6 if k % 8 == 0 else 0), FOOT)
    return knee, ankle, toe

def lowest(hip, k):
    _, ankle, toe = leg(hip, k)
    return max(ankle[1], toe[1])

def arm(sh, k):
    # opposite the leg on its side: forward when that leg is back
    sw = -38 * math.cos(2 * math.pi * k / 8)
    up = sw; fore = sw + 85
    el = pt(sh, up, UPPER); fist = pt(el, fore, FORE)
    return el, fist

img = Image.new('RGB', (W * N, H + 40), (255, 255, 255))
d = ImageDraw.Draw(img)
try:
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 26)
except Exception:
    font = ImageFont.load_default()
for f in range(N):
    nk, fk = f, f + 4
    x0 = f * W + W // 2 - 20
    hip0 = (x0, 0)
    stand = max(lowest(hip0, nk), lowest(hip0, fk))
    hip = (x0, GROUND - stand - LIFT[f])
    lean = 12
    sh = pt(hip, 180 - lean, TORSO)                  # up the torso, leaning forward
    head = pt(sh, 180 - lean, HEAD + 10)
    def draw_leg(k, col, w):
        knee, ankle, toe = leg(hip, k)
        d.line([hip, knee, ankle], fill=col, width=w, joint='curve')
        d.line([ankle, toe], fill=col, width=w + 2)
        for p in (knee, ankle):
            d.ellipse([p[0] - w / 2, p[1] - w / 2, p[0] + w / 2, p[1] + w / 2], fill=col)
    def draw_arm(k, col, w):
        el, fist = arm(sh, k)
        d.line([sh, el, fist], fill=col, width=w, joint='curve')
        d.ellipse([fist[0] - 9, fist[1] - 9, fist[0] + 9, fist[1] + 9], fill=col)
    # far limbs first (behind him), then his body, then the near limbs
    draw_arm(fk, FAR, 13)      # each arm opposite the leg on its side
    draw_leg(fk, FAR, 15)
    d.line([hip, sh], fill=BODY, width=30)
    d.ellipse([head[0] - HEAD, head[1] - HEAD, head[0] + HEAD, head[1] + HEAD], fill=BODY)
    d.polygon([(head[0] + HEAD - 2, head[1] - 4), (head[0] + HEAD + 10, head[1] + 2), (head[0] + HEAD - 2, head[1] + 8)], fill=BODY)  # nose: he faces right
    draw_leg(nk, NEAR, 17)
    draw_arm(nk, NEAR, 15)
    d.line([f * W + 20, GROUND, f * W + W - 20, GROUND], fill=(200, 200, 200), width=2)
    d.text((f * W + 14, 10), str(f + 1), fill=(0, 0, 0), font=font)
img.save(sys.argv[1] if len(sys.argv) > 1 else 'run-right-pose-guide.png')
