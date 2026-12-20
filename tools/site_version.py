#!/usr/bin/env python3
"""site_version.py -- writes data/version.json: the git revision the running site was deployed from (the container
cannot see .git). Run at every deploy; the System page shows it.   python3 tools/site_version.py"""
import json
import os
import subprocess
import time

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


def git(*args):
    return subprocess.run(['git', '-C', ROOT] + list(args), capture_output=True, text=True).stdout.strip()


out = {'rev': git('rev-parse', '--short', 'HEAD'), 'dirty': len([ln for ln in git('status', '--porcelain').split('\n') if ln.strip()]), 'time': int(time.time())}
path = os.path.join(ROOT, 'data', 'version.json')
with open(path + '.tmp', 'w') as f:
    json.dump(out, f)
os.chmod(path + '.tmp', 0o644)
os.replace(path + '.tmp', path)
print('data/version.json: %s, %d uncommitted path(s)' % (out['rev'], out['dirty']))
