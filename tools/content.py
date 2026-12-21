#!/usr/bin/env python3
"""content/ ─▶ the site's addresses: the links under web/static that lead into content/scenarios and content/bots.

Every scenario and every computer player lives in one folder of its own (content/scenarios/README.md, content/bots/README.md).
The site keeps the addresses it always had; each of them is a relative link into content/, made here and nowhere else:

  /story/<id>/                content/scenarios/<id>/film/            the film: words, direction, pictures, voice
  /maps/<id>.js               content/scenarios/<id>/map.js           the built map (tools/build_map.py, build_fiction.py, build_world.py)
  /maps/bild/<id>.webp        content/scenarios/<id>/board.webp       the board as it looks in the game (tools/map_pictures.sh), -klein too
  /maps/ground/<id>.webp      content/scenarios/<id>/ground.webp      the land under it (tools/build_ground.py), -nah and -fern too
  /lang/story-<id>.json       content/scenarios/<id>/lang.json        the scenario's words in English and Japanese
  /bots/<id>/                 content/bots/<id>/                      a computer player: bot.js (site/bots.js reads it), banter.json, his net
  /bots/banter/<id>.json      content/bots/<id>/banter.json           what he says while he plays (gfx/banter.js)
  /nets/<net>.net             content/bots/<id>/<net>.net             his current net, or content/bots/archive/<net>.net: an older one

A link goes up to the folder that holds web/ and content/ side by side: on the host the checkout, in a container the root
(web/static mounted at /site, content at /content; the server allows that root: server.py resolve).

  python3 tools/content.py            makes the links that are missing or wrong, removes those that lead nowhere any more
  python3 tools/content.py --check    changes nothing, exit 1 when a link is missing, wrong or left over
  python3 tools/content.py --stage D  a stage of files for tools/deploy_view.sh: what it holds under content/ at the address
                                      the site reads it from (the rest stays under content/)
  python3 tools/content.py --dest P…  for paths below web/static: where the file really lies (through its link), one a line
"""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, 'web', 'static')
CONTENT = os.path.join(ROOT, 'content')
SCENARIOS, BOTS = os.path.join(CONTENT, 'scenarios'), os.path.join(CONTENT, 'bots')
NET_RE = re.compile(r"\bnet: '([\w-]+)'")


def scenario_links(i):
    """[(address below web/static, file in the scenario's folder)] of one scenario"""
    out = [('story/' + i, 'film'), ('maps/%s.js' % i, 'map.js'), ('lang/story-%s.json' % i, 'lang.json'),
           ('maps/bild/%s.webp' % i, 'board.webp'), ('maps/bild/%s-klein.webp' % i, 'board-klein.webp')]
    out += [('maps/ground/%s%s.webp' % (i, part), 'ground%s.webp' % part) for part in ('', '-nah', '-fern')]
    return [(a, os.path.join(SCENARIOS, i, f)) for a, f in out]


def bot_net(who):
    """the name of a player's net as his bot.js says it"""
    m = NET_RE.search(open(os.path.join(BOTS, who, 'bot.js'), encoding='utf-8').read())
    return m and m.group(1)


def bots():
    return sorted(d for d in os.listdir(BOTS) if os.path.isfile(os.path.join(BOTS, d, 'bot.js')))


def wanted():
    """{address below web/static: the file or folder it leads to}, for everything there is"""
    out = {}
    for i in sorted(os.listdir(SCENARIOS)):
        if os.path.isdir(os.path.join(SCENARIOS, i)):
            out.update((a, f) for a, f in scenario_links(i) if os.path.exists(f))
    for who in bots():
        out['bots/' + who] = os.path.join(BOTS, who)
        out['bots/banter/%s.json' % who] = os.path.join(BOTS, who, 'banter.json')
        net = bot_net(who)
        out['nets/%s.net' % net] = os.path.join(BOTS, who, net + '.net')
    archive = os.path.join(BOTS, 'archive')
    for f in sorted(os.listdir(archive)) if os.path.isdir(archive) else []:
        if f.endswith('.net'):
            out['nets/' + f] = os.path.join(archive, f)       # an older net: the archive wins while it moves there
    return out


def target(address, real):
    return os.path.relpath(real, os.path.dirname(os.path.join(SITE, address)))


def ours(path):
    """a link of ours: it leads into content/"""
    return os.path.islink(path) and os.path.normpath(os.path.join(os.path.dirname(path), os.readlink(path))).startswith(CONTENT + os.sep)


def links(check):
    want, wrong = wanted(), []
    for address, real in want.items():
        path, to = os.path.join(SITE, address), target(address, real)
        if os.path.islink(path) and os.readlink(path) == to:
            continue
        if os.path.lexists(path) and not os.path.islink(path):
            sys.exit('content: %s is a file of its own, not a link (move it into content/ first)' % path)
        wrong.append('link ' + address + ' -> ' + to)
        if not check:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            tmp = path + '.content-link'
            if os.path.lexists(tmp):
                os.remove(tmp)
            os.symlink(to, tmp)
            os.replace(tmp, path)                              # at once: never a moment without it
    for folder in ('story', 'maps', 'maps/bild', 'maps/ground', 'lang', 'bots', 'bots/banter', 'nets'):
        d = os.path.join(SITE, folder)
        for f in sorted(os.listdir(d)) if os.path.isdir(d) else []:
            address = folder + '/' + f
            if address not in want and ours(os.path.join(SITE, address)):
                wrong.append('left over ' + address)
                if not check:
                    os.remove(os.path.join(SITE, address))
    return wrong


def address_of(rel):
    """a file below content/ (content/scenarios/napoleon/film/film.json) ─▶ its address below web/static (story/napoleon/film.json), or None"""
    m = re.match(r'content/scenarios/([a-z0-9]+)/(.+)$', rel)
    if m:
        i, rest = m.groups()
        if rest.startswith('film/'):
            return 'story/%s/%s' % (i, rest[5:])
        return next((a for a, f in scenario_links(i) if os.path.basename(f) == rest), None)
    m = re.match(r'content/bots/([a-z0-9]+)/(.+)$', rel)
    if m:
        who, rest = m.groups()
        if rest.endswith('.net') and '/' not in rest:
            return 'nets/' + rest
        if who == 'archive':
            return None
        return 'bots/banter/%s.json' % who if rest == 'banter.json' else 'bots/%s/%s' % (who, rest)
    return None


def dest(address):
    """where a file of this address below web/static is written: through its link, or into the folder of its scenario or player
    when the link is not there yet (a new one), else below web/static"""
    full = os.path.join(SITE, address)
    if os.path.islink(full):
        return os.path.realpath(full)
    parent = os.path.realpath(os.path.dirname(full))
    if parent.startswith(CONTENT + os.sep):
        return os.path.join(parent, os.path.basename(full))
    m = re.match(r'(story|bots)/([a-z0-9]+)/(.+)$', address)
    if m and m.group(2) != 'banter':
        base = os.path.join(SCENARIOS if m.group(1) == 'story' else BOTS, m.group(2))
        if os.path.isdir(base):
            return os.path.join(base, 'film' if m.group(1) == 'story' else '', m.group(3))
    for i in sorted(os.listdir(SCENARIOS)):
        for a, f in scenario_links(i):
            if a == address and os.path.isdir(os.path.join(SCENARIOS, i)):
                return f
    m = re.match(r'bots/banter/([a-z0-9]+)\.json$', address)
    if m and os.path.isdir(os.path.join(BOTS, m.group(1))):
        return os.path.join(BOTS, m.group(1), 'banter.json')
    return full


def stage(d):
    """content/<…> in a stage ─▶ moved to its address in the stage, where the checks look for it; prints `address<TAB>content/<…>` for each,
    so that tools/deploy_view.sh puts it into content/ (also for a scenario or a player whose links are not there yet)"""
    for folder, _, files in os.walk(os.path.join(d, 'content')):
        for f in sorted(files):
            rel = os.path.relpath(os.path.join(folder, f), d)
            address = address_of(rel)
            if address:
                os.makedirs(os.path.dirname(os.path.join(d, address)), exist_ok=True)
                os.replace(os.path.join(d, rel), os.path.join(d, address))
                print(address + '\t' + rel)
    for folder, dirs, files in os.walk(os.path.join(d, 'content'), topdown=False):
        if not os.listdir(folder):
            os.rmdir(folder)


if __name__ == '__main__':
    if '--stage' in sys.argv:
        stage(sys.argv[sys.argv.index('--stage') + 1])
    elif '--dest' in sys.argv:
        for p in sys.argv[sys.argv.index('--dest') + 1:]:
            print(dest(p))
    else:
        check = '--check' in sys.argv
        wrong = links(check)
        for w in wrong:
            print('content:', w)
        sys.exit(1 if check and wrong else 0)
