# -*- coding: utf-8 -*-
# Bridge: pelės/klaviatūros valdymas senesniems Mac (macOS 10.13-12).
# Veikia su sistemos /usr/bin/python (2.7) ir jo Quartz (PyObjC) moduliu.
# Komandos iš stdin, po vieną eilutėje:
#   m X Y            pelės judesys (X,Y 0..1)
#   d BTN / u BTN    mygtukas žemyn/aukštyn (0=kairys,1=dešinys,2=vidurinis)
#   w DY DX          ratukas (eilutėmis, + = žemyn)
#   k CODE 1|0       klavišas (mac virtual keycode) žemyn/aukštyn
#   r                atleisti viską
#   s                atnaujinti ekrano dydį
import sys, time
import Quartz as Q

def bounds():
    b = Q.CGDisplayBounds(Q.CGMainDisplayID())
    return b.origin.x, b.origin.y, b.size.width, b.size.height

OX, OY, W, H = bounds()
pos = [OX + W / 2.0, OY + H / 2.0]
held = set()          # nuspausti pelės mygtukai
keys = set()          # nuspausti klavišai
flags = [0]
last = {'t': 0, 'b': -1, 'n': 0, 'p': (0, 0)}

MOD = {56: Q.kCGEventFlagMaskShift, 60: Q.kCGEventFlagMaskShift,
       59: Q.kCGEventFlagMaskControl, 62: Q.kCGEventFlagMaskControl,
       58: Q.kCGEventFlagMaskAlternate, 61: Q.kCGEventFlagMaskAlternate,
       55: Q.kCGEventFlagMaskCommand, 54: Q.kCGEventFlagMaskCommand}

DOWN = {0: Q.kCGEventLeftMouseDown, 1: Q.kCGEventRightMouseDown, 2: Q.kCGEventOtherMouseDown}
UP = {0: Q.kCGEventLeftMouseUp, 1: Q.kCGEventRightMouseUp, 2: Q.kCGEventOtherMouseUp}
DRAG = {0: Q.kCGEventLeftMouseDragged, 1: Q.kCGEventRightMouseDragged, 2: Q.kCGEventOtherMouseDragged}

def post(ev):
    if flags[0]:
        Q.CGEventSetFlags(ev, flags[0])
    Q.CGEventPost(Q.kCGHIDEventTap, ev)

def move(x, y):
    pos[0] = OX + max(0.0, min(0.9999, x)) * W
    pos[1] = OY + max(0.0, min(0.9999, y)) * H
    if held:
        b = min(held)
        t = DRAG[b]
    else:
        b, t = 0, Q.kCGEventMouseMoved
    post(Q.CGEventCreateMouseEvent(None, t, tuple(pos), b))

def button(b, down):
    if b not in DOWN:
        return
    ev = Q.CGEventCreateMouseEvent(None, (DOWN if down else UP)[b], tuple(pos), b)
    if down:
        now = time.time()
        p = (round(pos[0]), round(pos[1]))
        if last['b'] == b and now - last['t'] < 0.45 and abs(p[0] - last['p'][0]) < 5 and abs(p[1] - last['p'][1]) < 5:
            last['n'] += 1
        else:
            last['n'] = 1
        last.update(t=now, b=b, p=p)
        held.add(b)
    else:
        held.discard(b)
    Q.CGEventSetIntegerValueField(ev, Q.kCGMouseEventClickState, max(1, last['n']))
    post(ev)

def wheel(dy, dx):
    post(Q.CGEventCreateScrollWheelEvent(None, Q.kCGScrollEventUnitLine, 2, -dy, -dx))

def key(code, down):
    if code in MOD:
        if down:
            flags[0] |= MOD[code]
        else:
            # Atleisti tik jei nebelaiko kito to paties tipo klavišo
            other = [c for c in keys if c != code and MOD.get(c) == MOD[code]]
            if not other:
                flags[0] &= ~MOD[code]
    if down:
        keys.add(code)
    else:
        keys.discard(code)
    ev = Q.CGEventCreateKeyboardEvent(None, code, down)
    Q.CGEventSetFlags(ev, flags[0])
    Q.CGEventPost(Q.kCGHIDEventTap, ev)

def release():
    for c in list(keys):
        key(c, False)
    for b in list(held):
        button(b, False)
    flags[0] = 0

sys.stdout.write('ready\n')
sys.stdout.flush()
while True:
    line = sys.stdin.readline()
    if not line:
        release()
        break
    a = line.split()
    if not a:
        continue
    try:
        c = a[0]
        if c == 'm':
            move(float(a[1]), float(a[2]))
        elif c == 'd':
            button(int(a[1]), True)
        elif c == 'u':
            button(int(a[1]), False)
        elif c == 'w':
            wheel(int(a[1]), int(a[2]))
        elif c == 'k':
            key(int(a[1]), a[2] == '1')
        elif c == 'r':
            release()
        elif c == 's':
            OX, OY, W, H = bounds()
    except Exception as e:
        sys.stderr.write('err %s %s\n' % (line.strip(), e))
