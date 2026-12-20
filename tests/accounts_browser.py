#!/usr/bin/env python3
"""accounts_browser.py -- the accounts in a real browser: Chromium with a virtual authenticator (CDP WebAuthn)

   a server in the site image (docker, capped, on 127.0.0.1:18145, a temporary database, RP ID localhost)
   headless Chromium (playwright) ─▶ http://localhost:18145
     1. a guest makes a room (its join code in localStorage, as the game keeps it)
     2. the header's "Anmelden" ─▶ the window ─▶ register with a name: navigator.credentials.create() really runs
        ─▶ logged in (the Secure session cookie on http://localhost), the guest's room now belongs to the account
     3. the profile page: the own account; "Weiteren Passkey hinzufügen" with the same authenticator is refused by the
        browser (excludeCredentials), with a second authenticator it works
     4. log out, log in again with nothing typed (passkey autofill, then the plain request), log out everywhere
   Screenshots go to the folder given as the first argument (default: a temporary one, printed).

   A browser run on the shared host goes through the job runner:
     cd /home/socom/bot && HEAVY_LANE=render HEAVY_QUICK=1 .venv/bin/python harness/host/host_watchdog.py run \
        .venv/bin/python /home/bollwerk/game/tests/accounts_browser.py <folder>
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request

ROOT = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
PORT = 18145
BASE = 'http://localhost:%d' % PORT
NAME = 'bollwerk-acct-browser'
checks = 0


def ok(cond, what):
    global checks
    checks += 1
    print(('ok      ' if cond else 'FAILED  ') + what, flush=True)
    if not cond:
        raise AssertionError(what)


def main():
    shots = sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp(prefix='bollwerk-acct-shots-')
    os.makedirs(shots, exist_ok=True)
    data = tempfile.mkdtemp(prefix='bollwerk-acct-data-')
    os.chmod(data, 0o777)
    subprocess.run(['docker', 'rm', '-f', NAME], capture_output=True)
    run = subprocess.run(['docker', 'run', '-d', '--rm', '--name', NAME, '--cpus=1', '--cpu-shares=128', '--memory=300m', '--cgroup-parent=socom-heavy.slice',
                          '-p', '127.0.0.1:%d:8788' % PORT, '-v', ROOT + '/server:/srv/server:ro', '-v', ROOT + '/web/static:/site:ro', '-v', data + ':/data',
                          '-e', 'PYTHONDONTWRITEBYTECODE=1', '-e', 'BOLLWERK_STATIC=/site', '-e', 'BOLLWERK_DATA=/data', '-e', 'BOLLWERK_PORT=8788',
                          '-e', 'BOLLWERK_ACCOUNTS=on', '-e', 'BOLLWERK_REFEREE=off', '-e', 'BOLLWERK_RP_ID=localhost', '-e', 'BOLLWERK_ORIGIN=' + BASE, 'bollwerk-web:1', 'python', '/srv/server/server.py'], capture_output=True, text=True)
    if run.returncode:
        raise SystemExit('the server container did not start: ' + run.stderr)
    try:
        for _ in range(100):
            try:
                urllib.request.urlopen(BASE + '/api/pulse', timeout=2).read()
                break
            except OSError:
                time.sleep(0.2)
        else:
            raise SystemExit('the server does not answer')
        browser_run(shots)
        print('accounts_browser: all %d checks passed; screenshots in %s' % (checks, shots))
    finally:
        log = subprocess.run(['docker', 'logs', '--tail', '40', NAME], capture_output=True, text=True)
        subprocess.run(['docker', 'stop', '-t', '2', NAME], capture_output=True)
        shutil.rmtree(data, ignore_errors=True)
        if 'Traceback' in log.stdout + log.stderr:
            print(log.stdout + log.stderr)
            raise SystemExit('the server logged an error')


def browser_run(shots):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            ctx = browser.new_context(viewport={'width': 1280, 'height': 900}, locale='de-DE')
            page = ctx.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            cdp = ctx.new_cdp_session(page)
            cdp.send('WebAuthn.enable')
            opts = {'protocol': 'ctap2', 'transport': 'internal', 'hasResidentKey': True, 'hasUserVerification': True, 'isUserVerified': True, 'automaticPresenceSimulation': True}
            first = cdp.send('WebAuthn.addVirtualAuthenticator', {'options': opts})['authenticatorId']

            # 1. a guest's room, kept the way the game keeps it
            page.goto(BASE + '/rank/')
            rid = page.evaluate('''async () => {
                const r = await fetch('/api/rooms', {method: 'POST', headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({map: 'welt', name: 'Gastname', seats: [{kind: 'human'}, {kind: 'builtin'}]})});
                const d = await r.json();
                localStorage.setItem('bollwerk.rooms', JSON.stringify({[d.room.id]: {code: d.you.code, seat: d.you.seat, name: 'Gastname', auto: false, t: Date.now()}}));
                return d.room.id; }''')
            ok(isinstance(rid, str) and len(rid) >= 6, 'a guest made a room; its code is in this browser')

            # 2. register from the header
            page.reload()
            button = page.locator('#site-account button.acct-button')
            button.wait_for(timeout=15000)
            ok(button.inner_text() == 'Anmelden', 'the header shows "Anmelden"')
            button.click()
            dialog = page.locator('dialog.acct-dialog')
            dialog.wait_for()
            ok('Konto anlegen' in dialog.inner_text() and 'keine E-Mail' in dialog.inner_text() and 'kommt niemand mehr hinein' in dialog.inner_text() and 'Das Spiel dieses Browsers' in dialog.inner_text(),
               'the window: registration, no e-mail, the recovery warning, the game that will be linked')
            page.screenshot(path=os.path.join(shots, '1-register.png'))
            dialog.locator('input').fill('Ada Lovelace')
            dialog.locator('button[type=submit]').click()
            page.locator('dialog.acct-dialog h2', has_text='Angemeldet als').wait_for(timeout=20000)
            text = dialog.inner_text()
            ok('Angemeldet als Ada Lovelace' in text and 'Ein Spiel dieses Browsers gehört jetzt zu deinem Konto.' in text, 'registered with a real navigator.credentials.create(); the guest\'s room was linked')
            page.screenshot(path=os.path.join(shots, '2-registered.png'))
            creds = cdp.send('WebAuthn.getCredentials', {'authenticatorId': first})['credentials']
            ok(len(creds) == 1 and creds[0]['isResidentCredential'] and creds[0]['rpId'] == 'localhost', 'the authenticator holds one discoverable credential for the RP ID')
            dialog.locator('button.primary').click()
            page.locator('#site-account button.acct-button', has_text='Ada Lovelace').wait_for()
            ok(button.inner_text() == 'Ada Lovelace', 'the header shows the name')
            cookies = [c for c in ctx.cookies() if c['name'] == 'bollwerk_session']
            ok(len(cookies) == 1 and cookies[0]['httpOnly'] and cookies[0]['secure'] and cookies[0]['sameSite'] == 'Lax' and cookies[0]['path'] == '/', 'the session cookie is kept: HttpOnly, Secure, SameSite=Lax')
            ok(page.evaluate("document.cookie.indexOf('bollwerk_session')") == -1, 'scripts cannot read it')
            me = page.evaluate("fetch('/api/account/me').then(r => r.json())")
            seat = page.evaluate("fetch('/api/rooms/%s').then(r => r.json())" % rid)['seats'][0]
            ok(me['user']['name'] == 'Ada Lovelace' and seat['profile'] == me['user']['id'] and seat['name'] == 'Ada Lovelace', 'the seat carries the profile and the account\'s name')
            pid = me['user']['id']

            # 3. the profile page, a second passkey
            page.goto(BASE + '/profil/')
            page.wait_for_selector('#konto .pf-item')
            ok(page.url.endswith('/profil/Ada%20Lovelace') and page.locator('h1').inner_text().startswith('Ada Lovelace') and 'Mein Konto' in page.locator('#konto').inner_text(), 'the own profile with the account section')
            ok(page.locator('#konto .pf-list').first.locator('.pf-item').count() == 1 and page.locator('#konto .pf-list').first.locator('button').first.is_disabled(), 'one passkey; the last one cannot be removed')
            add = page.get_by_role('button', name='Weiteren Passkey hinzufügen')
            add.click()
            page.locator('#konto .msg', has_text='schon eingetragen').wait_for(timeout=15000)
            ok(True, 'the same authenticator again: the browser refuses (excludeCredentials)')
            cdp.send('WebAuthn.removeVirtualAuthenticator', {'authenticatorId': first})
            second = cdp.send('WebAuthn.addVirtualAuthenticator', {'options': opts})['authenticatorId']
            page.get_by_role('button', name='Weiteren Passkey hinzufügen').click()
            page.locator('#konto .pf-list').first.locator('.pf-item').nth(1).wait_for(timeout=15000)
            ok(len(cdp.send('WebAuthn.getCredentials', {'authenticatorId': second})['credentials']) == 1, 'a second authenticator: the passkey is added')
            page.screenshot(path=os.path.join(shots, '3-profile.png'), full_page=True)
            page.goto(BASE + '/profil/?konten=1')
            page.wait_for_selector('.pf-tiles')
            ok('Konten' in page.locator('h1').inner_text() and 'webauthn' in page.locator('main').inner_text(), 'System › Konten')
            page.screenshot(path=os.path.join(shots, '4-konten.png'), full_page=True)

            # 4. log out, log in with nothing typed, log out everywhere
            page.goto(BASE + '/rank/')
            button.wait_for()
            page.locator('#site-account button.acct-button', has_text='Ada Lovelace').wait_for()
            link = page.locator('main a.profile', has_text='Ada Lovelace')
            ok(link.count() == 0 or link.first.get_attribute('href').endswith('/profil/Ada%20Lovelace'), 'rank: the name leads to the profile (once a game is finished)')
            button.click()
            page.locator('.acct-menu .acct-item', has_text='Abmelden').first.click()
            page.locator('#site-account button.acct-button', has_text='Anmelden').wait_for()
            ok(not [c for c in ctx.cookies() if c['name'] == 'bollwerk_session'], 'logged out: the cookie is gone')
            # the window opens on "Neu registrieren" with passkey autofill waiting in the name field (conditional mediation):
            # the virtual authenticator answers it at once, so the browser logs in with nothing typed and nothing chosen
            button.click()
            page.locator('dialog.acct-dialog h2', has_text='Angemeldet als').wait_for(timeout=20000)
            ok('Angemeldet als Ada Lovelace' in dialog.inner_text(), 'logged in again through passkey autofill: navigator.credentials.get() with mediation "conditional" and an empty allowCredentials')
            page.screenshot(path=os.path.join(shots, '5-login.png'))
            dialog.locator('button.primary').click()
            button.click()
            page.locator('.acct-menu .acct-item', has_text='Auf allen Geräten abmelden').click()
            page.locator('#site-account button.acct-button', has_text='Anmelden').wait_for()
            ok(page.evaluate("fetch('/api/account/me').then(r => r.json())")['user'] is None, '"auf allen Geräten abmelden"')
            name = page.evaluate("window.bollwerkAccount.login().then(d => d.user.name)")
            ok(name == 'Ada Lovelace' and page.evaluate("fetch('/api/account/me').then(r => r.json())")['user']['id'] == pid, 'the plain login (the button "Mit Passkey anmelden" calls this): get() without mediation')
            ok(not errors, 'no script error on any page: ' + json.dumps(errors)[:300])
        finally:
            browser.close()


if __name__ == '__main__':
    main()
