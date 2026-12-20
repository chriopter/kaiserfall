# led_help.py -- beside a TEST server of led_view.cjs and led_two.mjs (HELP=http://127.0.0.1:8799), never a live one: changes a room in /data/bollwerk.db by hand (nearly won, strong armies, the spoils)
import http.server, sqlite3, json, urllib.parse, time
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def do_GET(self):
        q=dict(urllib.parse.parse_qsl(urllib.parse.urlparse(self.path).query)); db=sqlite3.connect('/data/bollwerk.db',timeout=20); out={}
        st=db.execute('SELECT state,n FROM referee WHERE room_id=?',(q['room'],)).fetchone(); b=bytearray(st[0]); n=b[20]
        if q['do']=='sieg':
            me=int(q['seat']); land=int(q['land']); foe=b[52+land]
            for t in range(n): b[52+t]=foe if t==land else me; b[52+n+4*t:52+n+4*t+4]=(1 if t==land else 60).to_bytes(4,'little')
            at=52+10*n
            for p in range(b[21]):
                b[at]=int(p in (me,foe)); at+=4+b[at+3]
            db.execute('UPDATE referee SET state=? WHERE room_id=?',(bytes(b),q['room'])); db.commit()
        if q['do']=='stark':
            for t in range(n):
                if b[52+t]==int(q['seat']): b[52+n+4*t:52+n+4*t+4]=int(q.get('n',30)).to_bytes(4,'little')
            db.execute('UPDATE referee SET state=? WHERE room_id=?',(bytes(b),q['room'])); db.commit()
        if q['do']=='beute':
            import sys; sys.path.insert(0,__import__("os").path.dirname(__import__("os").path.abspath(__file__))); import led_craft
            s,frm,to=led_craft.spoils(bytes(b),json.loads(q['adj']),int(q['seat']),(int(q['seat'])+1)%3,(int(q['seat'])+2)%3)
            db.execute('UPDATE referee SET state=? WHERE room_id=?',(s,q['room'])); db.commit(); out={'from':frm,'to':to}
        out={**out,'n':st[1],'cur':b[22],'phase':b[25],'who':db.execute('SELECT who,seat,kind FROM deeds WHERE room_id=? ORDER BY n DESC LIMIT 12',(q['room'],)).fetchall()}
        r=json.dumps(out).encode(); self.send_response(200); self.end_headers(); self.wfile.write(r)
http.server.ThreadingHTTPServer(('127.0.0.1',8799),H).serve_forever()
