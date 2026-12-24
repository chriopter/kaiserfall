#!/usr/bin/env python3
"""The material of every scenario: the colours of its metal and its slate, web/static/themes.css, worn as fine threads and
shades on a dark ground. Change a colour here and run it again: python3 tools/frames.py"""
import pathlib
SITE = pathlib.Path(__file__).resolve().parent.parent / 'web' / 'static'
# rails from outside in: [inset, width, colour]; plate: light, middle, dark; slate: above, middle, below; gold: the signs; ink: the pressed button's sign
LOOK = {
    'welt':         dict(rails=['#0c1018', '#efd08c', '#94703a', '#cfa561', '#0a0e16'], plate=['#f6dda2', '#b1863f', '#553b16'], slate=['#27425e', '#12233a', '#080f1b'], gold='#edc980'),
    'weltkrieg':    dict(rails=['#0d0f0f', '#c2c8c4', '#596163', '#8d9694', '#0b0d0d'], plate=['#cfd5d0', '#737c7c', '#2c3233'], slate=['#434a3c', '#262b23', '#11140f'], gold='#d9cfa4'),
    'mittelmeer':   dict(rails=['#140806', '#eec07c', '#8a5526', '#c98f4c', '#120605'], plate=['#f3cd92', '#a66c33', '#4f2b10'], slate=['#4a2740', '#281527', '#110810'], gold='#efc07c'),
    'mesopotamien': dict(rails=['#0c0a05', '#ffe19a', '#1f4f9c', '#e0b24e', '#0a0803'], plate=['#ffe9ae', '#d2a13c', '#6d4a10'], slate=['#1d4a68', '#0f2940', '#06121f'], gold='#f7cf78'),
    'kreuzzug':     dict(rails=['#0e0c0b', '#e6dcc2', '#8c2f2a', '#b7a27a', '#0b0908'], plate=['#ece2c8', '#9d8a62', '#3d3322'], slate=['#5a2a2c', '#30171a', '#13090b'], gold='#ecd39a'),
    'streitende':  dict(rails=['#0b0c0d', '#e2c98f', '#7d2f26', '#b8894a', '#080909'], plate=['#efdcae', '#a9803f', '#47300f'], slate=['#5a1f1a', '#33100d', '#140605'], gold='#ecd08a'),
    'alexander':   dict(rails=['#0d0b10', '#e9d6a6', '#6f5a8c', '#b59a5c', '#0a080d'], plate=['#f0e0b6', '#a88a4e', '#46351a'], slate=['#3a2f66', '#1f1a3c', '#0c0a18'], gold='#efd79a'),
    'hammurabi':   dict(rails=['#0f0a06', '#f2cf9a', '#8a4a2a', '#c98a52', '#0c0805'], plate=['#f5dab0', '#b5794a', '#5a2f18'], slate=['#1f5560', '#103038', '#07161a'], gold='#f3cf90'),
    'nordamerika':  dict(rails=['#120b05', '#b48a58', '#5f3d20', '#84592f', '#0e0803'], plate=['#8d918c', '#4d514f', '#1d201f'], slate=['#2f4a38', '#18291f', '#0a120d'], gold='#e3c48b'),
    'kadesch':      dict(rails=['#0e0b06', '#f2cf83', '#8a5a2c', '#cf9d4c', '#0b0805'], plate=['#f6dc9f', '#b6853c', '#4d3112'], slate=['#1f5560', '#103038', '#061418'], gold='#f3cf84'),
    'reichskrise':  dict(rails=['#120a0a', '#e9c98a', '#7a2f28', '#b98a4a', '#0d0707'], plate=['#ecd3a0', '#a5703a', '#431f16'], slate=['#5a2230', '#31121b', '#13060a'], gold='#efce8e'),
    'maurya':       dict(rails=['#120c06', '#f0c070', '#8c4a1f', '#c98a3c', '#0d0905'], plate=['#f4d191', '#b87432', '#4b2610'], slate=['#1f5a4a', '#103027', '#061410'], gold='#f2c673'),
    'heraclius':    dict(rails=['#0f0a14', '#e8c776', '#5b2f6e', '#b8923f', '#0a060e'], plate=['#ecd49a', '#a87a35', '#40240f'], slate=['#4a2560', '#27123a', '#0f0617'], gold='#efcb7c'),
    # the fictional ones: weathered iron over a moat, cold alloy, cooled lava, brass on deep water, silver under snow
    'burg':          dict(rails=['#0d0e10', '#c9c3b2', '#68665f', '#98948a', '#0a0b0d'], plate=['#d8d2c2', '#807b6f', '#34322d'], slate=['#3b4a63', '#202b3d', '#0c1119'], gold='#e2cfa0'),
    'weltraum':      dict(rails=['#05070c', '#c4dcec', '#4f6f8c', '#86a9c4', '#04060a'], plate=['#d9e8f2', '#6f8ea6', '#25323e'], slate=['#2b2a5c', '#171738', '#080817'], gold='#a9dcf2'),
    'unterwelt':     dict(rails=['#100705', '#f0a468', '#7c3a1c', '#b9632f', '#0c0504'], plate=['#f2b47e', '#8e4a26', '#3a1a0d'], slate=['#4f2219', '#2a120e', '#100706'], gold='#f6b678'),
    'piraten':       dict(rails=['#0b0d0c', '#e6c07a', '#7d5a2a', '#b98a45', '#080a0a'], plate=['#eecb8e', '#94703a', '#3d2a12'], slate=['#17525a', '#0c2f36', '#051418'], gold='#efcb86'),
    'kaiserstadt':   dict(rails=['#0f0c0a', '#e8c98a', '#8a6236', '#c0935a', '#0c0a08'], plate=['#eed6a4', '#9c7644', '#40291a'], slate=['#5a2f2a', '#331a19', '#160c0c'], gold='#f0d08e'),
    'erben':         dict(rails=['#0b0e0c', '#cfd0b6', '#6c7258', '#9a9d80', '#090b0a'], plate=['#dcdcc2', '#848766', '#33361f'], slate=['#35503a', '#1b2d20', '#0a120d'], gold='#e6d79c'),
    'sternenzitadelle': dict(rails=['#05070d', '#cfe0f2', '#5a6b8c', '#94a9c9', '#04060b'], plate=['#dfe9f6', '#7a8fb0', '#28334a'], slate=['#28406a', '#14223f', '#070d1b'], gold='#bfe0f8'),
    'haefen':        dict(rails=['#080d10', '#f0d49a', '#8d6d3e', '#c79d5e', '#070b0d'], plate=['#f4dcae', '#a37f4a', '#3f2c15'], slate=['#1c5068', '#0d2c3e', '#06131c'], gold='#f2d596'),
    'moor':          dict(rails=['#0a0d0a', '#b6bd92', '#565f43', '#828b66', '#080a08'], plate=['#c6cca2', '#6d7550', '#282d19'], slate=['#38473a', '#1c271f', '#0a100c'], gold='#d7d99a'),
    'sturmfels':     dict(rails=['#0c0d11', '#cdc6c4', '#6d6770', '#9b949c', '#0a0b0e'], plate=['#dcd4cf', '#857c80', '#35303a'], slate=['#474158', '#262337', '#0f0e17'], gold='#e4cda6'),
    'drachenwinter': dict(rails=['#0a0d12', '#dbe6ee', '#62788c', '#9db2c3', '#080b10'], plate=['#e6eef4', '#7f94a6', '#2c3945'], slate=['#3a5570', '#1f3247', '#0b131c'], gold='#d5e2ec'),
    # an atlas not written yet: verdigris and brass
    'zufall':        dict(rails=['#0a0e0c', '#d9d3a0', '#5f7a5a', '#9fae78', '#080b09'], plate=['#e6dfae', '#7f9468', '#2c3a26'], slate=['#27503f', '#143026', '#07140f'], gold='#e6dc9c'),
}


css = ['/* Generated by tools/frames.py: every scenario has its own material. <html data-theme="..."> (the game, its table), or one poster */']
for name, look in LOOK.items():
    r, p, s = look['rails'], look['plate'], look['slate']
    css.append('[data-theme=%s] { --bw-slate: linear-gradient(color-mix(in srgb,%s 34%%,#0a1119),color-mix(in srgb,%s 30%%,#070c12)); --m-edge: %s; --m-hi: %s; --m-mid: %s; --m-lo: %s; --m-dark: %s; --m-plate: %s; --s-hi: %s; --s-mid: %s; --s-low: %s; --sign: %s; }'
               % (name, s[0], s[1], r[0], r[1], r[3], r[2], p[2], p[1], s[0], s[1], s[2], look['gold']))
(SITE / 'themes.css').write_text('\n'.join(css) + '\n')
print('materials:', ', '.join(LOOK))
