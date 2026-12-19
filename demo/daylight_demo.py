"""天光方案的 Blender 演示。假设户型（约 110 平方米三室两厅两卫），示意用，不是照度计算。

用法（Blender 5.x）：
  Blender -b -P daylight_demo.py -- save                       只建场景，存 daylight-demo.blend
  Blender -b -P daylight_demo.py -- still 14.5 out.png [dining] [nolamp]
  Blender -b -P daylight_demo.py -- anim  [步长分钟，默认 5]     渲染 frames/ 下的序列帧
  Blender -b -P daylight_demo.py -- video [帧率，默认 12]        把 frames/ 合成 mp4
"""
import bpy, sys, os, math
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['save']
MODE = argv[0]
H = 2.8          # 净高
T0, T1 = 6.0, 23.0
FONT = next((f for f in ['/System/Library/Fonts/Supplemental/Arial Unicode.ttf',
                         '/Library/Fonts/Arial Unicode.ttf',
                         '/System/Library/Fonts/STHeiti Medium.ttc'] if os.path.exists(f)), None)

# ---------- 光的规则（示意）----------
def smooth(a, b, x):
    x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x)

def sun_s(t):
    return max(0.0, math.sin(math.pi * (t - 6.25) / 12.0)) if 6.25 < t < 18.25 else 0.0

def cloud(t):   # 14:00 到 15:15 有一阵云
    return 1 - 0.75 * smooth(13.9, 14.2, t) * (1 - smooth(15.0, 15.3, t))

def weather(t):
    if t < 6.25: return '天亮前'
    if t >= 21.5: return '深夜'
    if t >= 18.25: return '晚上'
    if t >= 17.0: return '黄昏'
    return '多云' if cloud(t) < 0.6 else '晴'

FACTOR = {'win': 1.0, 'mid': 0.40, 'deep': 0.12, 'deepest': 0.04, 'north': 0.30, 'bath': 0.05}
TARGET = {'win': 1.0, 'mid': 0.50, 'deep': 1 / 3, 'deepest': 1 / 3, 'north': 0.40, 'bath': 0.25}

def levels(t, lamps=True):
    """每个带的灯输出 0..1、色温 K、低位灯输出。白天补比例：离窗越远补得越多；天黑后低、暖、少。"""
    E = sun_s(t) * cloud(t)
    day = {k: min(0.30, max(0.0, TARGET[k] * E - FACTOR[k] * E)) for k in FACTOR}
    for k in ('deep', 'deepest', 'bath'):
        day[k] = max(day[k], 0.05 * smooth(6.3, 7.0, t))      # 有人时深处的下限
    eve = {k: 0.09 for k in FACTOR}; eve['win'] = 0.06
    w_eve = smooth(17.0, 18.6, t) * (1 - smooth(21.3, 22.0, t))
    w_day = 1 - smooth(17.0, 18.6, t)
    out = {k: day[k] * w_day + eve[k] * w_eve for k in FACTOR}
    if not lamps:
        out = {k: 0.0 for k in FACTOR}
    s = sun_s(t)
    kelvin = 2200 + (5000 - 2200) * min(1, s * 1.6) if t < 17 else 2700 - 500 * smooth(21.0, 22.0, t)
    if 17 <= t < 18.6:
        kelvin = (2200 + 2800 * min(1, s * 1.6)) * (1 - smooth(17, 18.6, t)) + 2700 * smooth(17, 18.6, t)
    low = 0.6 * (smooth(21.3, 22.0, t) + (1 - smooth(6.0, 6.6, t)))
    return out, kelvin, low, E

# ---------- 建模 ----------
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

MATS = {}
def mat(name, color, rough=0.6, emit=None):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    if emit is not None:
        for n in list(nt.nodes): nt.nodes.remove(n)
        o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission')
        if emit == 'bb':
            bb = nt.nodes.new('ShaderNodeBlackbody'); bb.name = 'BB'
            nt.links.new(bb.outputs[0], e.inputs['Color'])
        else:
            e.inputs['Color'].default_value = (*color, 1)
        e.name = 'EM'; nt.links.new(e.outputs[0], o.inputs['Surface'])
    MATS[name] = m; return m

def box(name, x0, y0, x1, y1, z0, z1, m, cam=True):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    o = bpy.context.object; o.name = name; o.scale = (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0))
    o.data.materials.append(m); o.visible_camera = cam; return o

def wall(axis, c, a, b, openings=(), th=0.2, name='墙'):
    """axis='x'：沿 x 方向的墙，位于 y=c；axis='y'：沿 y 方向，位于 x=c。openings: (起, 止, 底, 顶)"""
    m = mat('墙', (0.86, 0.84, 0.80), 0.9)
    def seg(u0, u1, z0, z1):
        if u1 - u0 < 1e-3 or z1 - z0 < 1e-3: return
        if axis == 'x': box(name, u0, c - th / 2, u1, c + th / 2, z0, z1, m)
        else: box(name, c - th / 2, u0, c + th / 2, u1, z0, z1, m)
    u = a
    for (o0, o1, z0, z1) in sorted(openings):
        seg(u, o0, 0, H); seg(o0, o1, 0, z0); seg(o0, o1, z1, H); u = o1
    seg(u, b, 0, H)

def table(name, x0, y0, x1, y1, h, m):
    box(name, x0, y0, x1, y1, h - 0.04, h, m)
    for (x, y) in ((x0 + .05, y0 + .05), (x1 - .05, y0 + .05), (x0 + .05, y1 - .05), (x1 - .05, y1 - .05)):
        box(name + '腿', x - .03, y - .03, x + .03, y + .03, 0, h - 0.04, m)

def plant(x, y, pot_h, r, top, m_pot, m_leaf):
    bpy.ops.mesh.primitive_cylinder_add(radius=r * 0.6, depth=pot_h, location=(x, y, pot_h / 2))
    bpy.context.object.data.materials.append(m_pot)
    if top > pot_h + r * 2:
        bpy.ops.mesh.primitive_cylinder_add(radius=0.03, depth=top - pot_h - r, location=(x, y, (top + pot_h - r) / 2))
        bpy.context.object.data.materials.append(m_pot)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r, location=(x, y, top - r * 0.8))
    bpy.context.object.data.materials.append(m_leaf)

STRIPS = {}
def strip(group, x0, y0, x1, y1, z=H - 0.06):
    m = mat('灯-' + group, (1, 1, 1), emit='bb')
    o = box('灯-' + group, x0, y0, x1, y1, z - 0.01, z, m); o.visible_shadow = False
    STRIPS.setdefault(group, m); return o

def build():
    wood = mat('木地板', (0.55, 0.42, 0.30), 0.5); stone = mat('石', (0.62, 0.60, 0.56), 0.6)
    tile = mat('砖', (0.72, 0.72, 0.70), 0.4); oak = mat('橡木', (0.62, 0.48, 0.33), 0.5)
    fabric = mat('织物', (0.60, 0.58, 0.54), 0.95); white = mat('白', (0.92, 0.91, 0.88), 0.7)
    dark = mat('深色', (0.08, 0.08, 0.09), 0.3); leaf = mat('叶', (0.13, 0.30, 0.12), 0.7)
    pot = mat('盆', (0.45, 0.36, 0.30), 0.8); ground = mat('地', (0.30, 0.31, 0.30), 1.0)
    # 地面、楼板、吊顶（吊顶对相机不可见，但挡光）
    box('室外地面', -40, -40, 50, 50, -0.3, -0.05, ground)
    box('楼板', -0.1, -0.1, 10.1, 9.1, -0.05, 0.0, wood)
    box('阳台地', 3.2, -1.5, 7.0, 0.1, -0.05, 0.005, stone)
    box('主卫地', 0.1, 4.2, 3.0, 5.8, 0, 0.006, tile); box('公卫地', 7.2, 4.2, 9.9, 5.8, 0, 0.006, tile)
    box('厨房地', 7.2, 6.0, 9.9, 8.9, 0, 0.006, tile)
    box('吊顶', -0.1, -0.1, 10.1, 9.1, H, H + 0.1, white, cam=False)
    box('阳台顶', 3.0, -1.7, 7.2, 0.0, H, H + 0.1, white, cam=False)
    # 外墙
    wall('x', 0.0, 0, 3.1, [(0.7, 2.5, 0.45, 2.4)]); wall('x', 0.0, 3.1, 7.1, [(3.3, 6.9, 0, 2.4)])
    wall('x', 0.0, 7.1, 10, [(7.6, 9.5, 0.45, 2.4)])
    wall('y', 3.1, -1.6, 0); wall('y', 7.1, -1.6, 0); wall('x', -1.6, 3.1, 7.1, [(3.3, 6.9, 0.9, 2.6)])
    wall('x', 9.0, 0, 3.1, [(0.8, 2.3, 0.9, 2.4)]); wall('x', 9.0, 3.1, 7.1)
    wall('x', 9.0, 7.1, 10, [(7.8, 9.3, 1.1, 2.4)])
    wall('y', 0.0, 0, 9); wall('y', 10.0, 0, 4.1, [(1.5, 3.0, 0.9, 2.4)])
    wall('y', 10.0, 4.1, 5.9, [(4.6, 5.4, 1.4, 2.2)]); wall('y', 10.0, 5.9, 9)
    # 内墙
    wall('y', 3.1, 0, 4.1, [(3.1, 4.0, 0, 2.1)], th=0.12); wall('y', 3.1, 4.1, 5.9, th=0.12)
    wall('y', 3.1, 5.9, 9, [(6.2, 7.1, 0, 2.1)], th=0.12)
    wall('y', 7.1, 0, 4.1, [(3.1, 4.0, 0, 2.1)], th=0.12); wall('y', 7.1, 4.1, 5.9, [(4.5, 5.3, 0, 2.1)], th=0.12)
    wall('y', 7.1, 5.9, 9, [(6.3, 7.9, 0, 2.2)], th=0.12)
    wall('x', 4.1, 0, 3.1, [(2.1, 2.9, 0, 2.1)], th=0.12); wall('x', 4.1, 7.1, 10, th=0.12)
    wall('x', 5.9, 0, 3.1, th=0.12); wall('x', 5.9, 7.1, 10, th=0.12)
    box('入户门', 5.8, 8.88, 6.8, 8.92, 0, 2.1, oak)
    # 客厅
    box('电视柜', 3.2, 0.6, 3.6, 3.4, 0, 0.38, oak); box('电视', 3.2, 1.2, 3.24, 2.8, 0.7, 1.6, dark)
    box('沙发', 6.05, 0.8, 7.0, 3.2, 0, 0.42, fabric); box('沙发背', 6.75, 0.8, 7.0, 3.2, 0.42, 0.82, fabric)
    box('地毯', 4.2, 0.9, 5.9, 3.1, 0, 0.012, white); table('茶几', 4.7, 1.5, 5.4, 2.5, 0.36, oak)
    # 餐厅、玄关
    table('餐桌', 4.65, 4.8, 5.5, 6.4, 0.75, oak); box('餐边柜', 3.2, 4.6, 3.58, 6.4, 0, 0.9, oak)
    for y in (5.1, 5.6, 6.1):
        for x in (4.25, 5.55):
            box('椅', x, y - .2, x + .38, y + .2, 0, 0.45, fabric)
    box('玄关柜', 3.2, 8.5, 5.4, 8.9, 0.25, 2.5, oak); box('换鞋凳', 3.2, 7.4, 3.6, 8.4, 0, 0.42, oak)
    # 主卧
    box('床', 0.1, 1.0, 2.1, 2.8, 0, 0.42, fabric); box('被', 0.5, 1.02, 2.12, 2.78, 0.42, 0.5, white)
    box('床头', 0.1, 1.0, 0.18, 2.8, 0.42, 1.0, oak); box('衣柜', 0.1, 3.42, 2.4, 4.0, 0, 2.4, oak)
    box('主卧窗座', 0.7, 0.1, 2.5, 0.5, 0, 0.45, oak)
    # 儿童房
    box('童床', 8.0, 2.3, 9.9, 3.3, 0, 0.4, fabric); box('童被', 8.0, 2.32, 9.5, 3.28, 0.4, 0.47, white)
    table('童桌', 7.2, 0.6, 7.8, 1.8, 0.72, oak); box('儿童窗座', 7.6, 0.1, 9.5, 0.5, 0, 0.45, oak)
    # 多功能房
    table('书桌', 0.8, 8.25, 2.3, 8.88, 0.74, oak); box('榻', 0.1, 6.1, 0.95, 8.0, 0, 0.47, fabric)
    # 厨卫
    box('橱柜北', 7.2, 8.35, 9.9, 8.9, 0, 0.9, white); box('橱柜东', 9.35, 6.0, 9.9, 8.35, 0, 0.9, white)
    box('冰箱', 8.5, 6.0, 9.2, 6.65, 0, 1.8, stone)
    box('主卫台', 1.6, 5.3, 2.9, 5.8, 0, 0.85, white); box('公卫台', 7.25, 4.2, 8.4, 4.7, 0, 0.85, white)
    box('洗烘', 9.2, 4.2, 9.85, 4.85, 0, 1.7, white)
    # 阳台：木座、植物、反光搁板
    box('阳台木座', 5.35, -1.45, 6.9, -0.9, 0, 0.42, oak)
    plant(3.75, -0.95, 0.45, 0.42, 1.85, pot, leaf); plant(4.35, -1.2, 0.35, 0.28, 0.95, pot, leaf)
    plant(3.6, -0.45, 0.3, 0.22, 0.75, pot, leaf)
    box('反光搁板', 3.3, -1.5, 6.9, -1.15, 2.03, 2.06, white)
    # 环境光灯带，按离窗远近分带
    for (x) in (3.34, 6.86):
        strip('win', x - .04, 0.25, x + .04, 1.5); strip('mid', x - .04, 1.6, x + .04, 4.0)
        strip('deep', x - .04, 4.1, x + .04, 7.1)
    strip('deep', 4.9, 4.6, 5.0, 6.6); strip('deepest', 3.5, 8.25, 5.7, 8.33); strip('deepest', 6.0, 7.5, 6.08, 8.6)
    strip('win', 0.3, 0.6, 2.9, 0.68); strip('mid', 0.3, 3.2, 2.9, 3.28); strip('mid', 0.24, 1.0, 0.32, 2.9)
    strip('win', 7.4, 0.6, 9.8, 0.68); strip('mid', 7.4, 3.6, 9.8, 3.68)
    strip('north', 0.3, 7.4, 2.9, 7.48); strip('north', 7.4, 7.4, 9.2, 7.48)
    strip('bath', 0.4, 4.95, 2.8, 5.03); strip('bath', 7.4, 4.95, 9.7, 5.03)
    # 低位灯：起夜的路
    for a in ((3.22, 4.6, 3.26, 6.4), (0.5, 0.98, 2.1, 1.0), (0.5, 2.8, 2.1, 2.82), (3.22, 7.4, 3.26, 8.4),
              (7.3, 4.3, 7.34, 4.9), (0.2, 4.2, 2.0, 4.24), (0.96, 6.1, 0.98, 8.0)):
        strip('low', *a, z=0.12)

def lighting_rig():
    sc = bpy.context.scene
    w = bpy.data.worlds.new('天'); w.use_nodes = True; sc.world = w
    sun_d = bpy.data.lights.new('太阳', 'SUN'); sun_d.angle = math.radians(1.5)
    sun = bpy.data.objects.new('太阳', sun_d); sc.collection.objects.link(sun)
    return w, sun

def apply_time(t, w, sun, frame=None, lamps=True):
    lv, K, low, E = levels(t, lamps)
    s = sun_s(t); c = cloud(t)
    az = math.pi * (t - 6.25) / 12.0            # 0 东，pi/2 南，pi 西
    el = math.radians(3 + 55 * s)
    d = Vector((math.cos(az) * math.cos(el), -math.sin(az) * math.cos(el), math.sin(el)))   # 指向太阳
    sun.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    direct = (c - 0.25) / 0.75
    sun.data.energy = 7.0 * (s ** 0.6) * max(0.02, direct) if s > 0 else 0.0
    warm = 1 - min(1, s * 2.2)
    sun.data.color = (1.0, 0.95 - 0.35 * warm, 0.88 - 0.6 * warm)
    bg = w.node_tree.nodes['Background']
    dayc = Vector((0.55, 0.70, 1.0)) * (1 - warm * 0.5) + Vector((1.0, 0.55, 0.35)) * warm * 0.5
    night = Vector((0.02, 0.03, 0.06))
    k = min(1, s * 3)
    col = dayc * k + night * (1 - k)
    bg.inputs['Color'].default_value = (*col, 1)
    bg.inputs['Strength'].default_value = (0.9 * (0.25 + 0.75 * s) * (0.55 + 0.45 * c)) * k + 0.25 * (1 - k)
    vals = dict(lv); vals['low'] = low
    for g, m in STRIPS.items():
        em = m.node_tree.nodes['EM']; bb = m.node_tree.nodes['BB']
        em.inputs['Strength'].default_value = (60.0 if g == 'low' else 110.0) * vals[g] * (0.12 if g == 'low' else 1)
        bb.inputs['Temperature'].default_value = (2200 if g == 'low' else K) * 0.75 + 1900   # 画面白平衡偏暖，显示用
        if frame is not None:
            em.inputs['Strength'].keyframe_insert('default_value', frame=frame)
            bb.inputs['Temperature'].keyframe_insert('default_value', frame=frame)
    if frame is not None:
        sun.keyframe_insert('rotation_euler', frame=frame); sun.data.keyframe_insert('energy', frame=frame)
        sun.data.keyframe_insert('color', frame=frame)
        bg.inputs['Color'].keyframe_insert('default_value', frame=frame)
        bg.inputs['Strength'].keyframe_insert('default_value', frame=frame)
    return lv, K, low

def cameras():
    sc = bpy.context.scene
    def cam(name, loc, target, lens):
        cd = bpy.data.cameras.new(name); cd.lens = lens
        o = bpy.data.objects.new(name, cd); sc.collection.objects.link(o); o.location = loc
        o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
    top = cam('俯瞰', (2.6, -10.0, 15.5), (4.9, 3.0, 0.6), 34)
    din = cam('餐厅向南', (5.1, 8.3, 1.45), (5.1, -1.0, 1.15), 17)
    return top, din

HUD = {}
def hud(cam):
    em = mat('字', (1, 1, 1), emit='plain'); em.node_tree.nodes['EM'].inputs['Strength'].default_value = 1.6
    def text(key, body, x, y, size):
        cu = bpy.data.curves.new(key, 'FONT'); cu.body = body; cu.size = size
        if FONT:
            try: cu.font = bpy.data.fonts.load(FONT)
            except Exception: pass
        o = bpy.data.objects.new('字-' + key, cu); bpy.context.scene.collection.objects.link(o)
        o.parent = cam; o.location = (x, y, -10); o.data.materials.append(em)
        o.visible_shadow = False; o.visible_diffuse = False; o.visible_glossy = False; HUD[key] = cu
    text('title', '天光：室内的光跟着窗外的天走（假设户型，示意）', -4.95, 2.55, 0.23)
    text('time', '', -4.95, -2.15, 0.46); text('bars', '', -4.95, -2.55, 0.2)
    text('rooms', '南 ↓   阳台 · 客厅（窗带、中带）· 餐厅（深带）· 玄关（最深带）', 0.6, -2.55, 0.17)

def set_hud(t, lv, K, low):
    if not HUD: return
    h = int(t); m = int(round((t - h) * 60));
    if m == 60: h, m = h + 1, 0
    HUD['time'].body = f'{h:02d}:{m:02d}  {weather(t)}'
    pc = lambda v: f'{round(v / 0.30 * 100):d}%'
    HUD['bars'].body = (f'灯的输出  窗带 {pc(lv["win"])}   中带 {pc(lv["mid"])}   深带 {pc(lv["deep"])}   '
                        f'玄关 {pc(lv["deepest"])}   色温 {round(K / 50) * 50:d} K' + ('   低位引路灯 开' if low > 0.3 else ''))

def render_setup(samples=32):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'
    try:
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
        for d in p.devices: d.use = True
        sc.cycles.device = 'GPU'
    except Exception as e: print('GPU 不可用，用 CPU：', e)
    sc.cycles.samples = samples; sc.cycles.use_adaptive_sampling = True; sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 4
    sc.render.resolution_x, sc.render.resolution_y = 1280, 720
    sc.view_settings.exposure = -0.9
    try: sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception: pass
    sc.cycles.adaptive_threshold = 0.04

def set_image_output(path):
    r = bpy.context.scene.render
    try: r.image_settings.media_type = 'IMAGE'
    except Exception: pass
    r.image_settings.file_format = 'PNG'; r.filepath = path

def frame_of(t, step): return int(round((t - T0) * 60 / step)) + 1

def main():
    if MODE == 'video':
        fps = int(argv[1]) if len(argv) > 1 else 12
        reset(); sc = bpy.context.scene
        files = sorted(f for f in os.listdir(os.path.join(HERE, 'frames')) if f.endswith('.png'))
        se = sc.sequence_editor_create(); coll = se.strips if hasattr(se, 'strips') else se.sequences
        st = coll.new_image('f', os.path.join(HERE, 'frames', files[0]), 1, 1)
        for f in files[1:]: st.elements.append(f)
        st.frame_final_duration = len(files)
        sc.frame_start, sc.frame_end = 1, len(files); sc.render.fps = fps
        sc.render.resolution_x, sc.render.resolution_y = 1280, 720
        try: sc.render.image_settings.media_type = 'VIDEO'
        except Exception: pass
        sc.render.image_settings.file_format = 'FFMPEG'
        sc.render.ffmpeg.format = 'MPEG4'; sc.render.ffmpeg.codec = 'H264'
        sc.render.ffmpeg.constant_rate_factor = 'HIGH'
        sc.view_settings.view_transform = 'Standard'
        sc.render.filepath = os.path.join(HERE, 'daylight-demo.mp4')
        bpy.ops.render.render(animation=True); return

    reset(); sc = bpy.context.scene
    build(); w, sun = lighting_rig(); top, din = cameras(); hud(top); render_setup()
    step = float(argv[1]) if MODE == 'anim' and len(argv) > 1 else 5.0
    n = frame_of(T1, step); sc.frame_start, sc.frame_end = 1, n; sc.render.fps = 12; sc.camera = top
    times = [T0 + (f - 1) * step / 60 for f in range(1, n + 1)]
    for f, t in enumerate(times, 1): apply_time(t, w, sun, frame=f)

    if MODE == 'save':
        apply_time(14.5, w, sun); set_hud(14.5, *levels(14.5)[:3])
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'daylight-demo.blend')); return
    if MODE == 'still':
        t = float(argv[1]); out = argv[2]; opts = argv[3:]
        lamps = 'nolamp' not in opts
        for fc in list(bpy.data.actions): bpy.data.actions.remove(fc)
        lv, K, low = apply_time(t, w, sun, lamps=lamps)
        if 'dining' in opts:
            sc.camera = din; bpy.data.objects['吊顶'].visible_camera = True
            for o in bpy.data.objects:
                if o.name.startswith('字-'): o.hide_render = True
        else:
            set_hud(t, lv, K, low)
            if not lamps: HUD['bars'].body = '对照：同一时刻，不补光'
        set_image_output(os.path.join(HERE, out)); bpy.ops.render.render(write_still=True); return
    if MODE == 'anim':
        os.makedirs(os.path.join(HERE, 'frames'), exist_ok=True)
        for f, t in enumerate(times, 1):
            p = os.path.join(HERE, 'frames', f'{f:04d}.png')
            if os.path.exists(p): continue
            sc.frame_set(f); lv, K, low, _ = levels(t); set_hud(t, lv, K, low)
            set_image_output(p); bpy.ops.render.render(write_still=True)

main()
