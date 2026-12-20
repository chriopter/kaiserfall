// gpu.js -- how long the graphics card works on a picture, where the browser tells it (EXT_disjoint_timer_query_webgl2); ms stays 0 where it does not.
//
//   begin() ─ the scene is drawn ─ end()      one picture in EVERY is timed; its answer comes some frames later (poll), nothing waits for it
const EVERY = 6;
export class GpuClock {
  constructor(gl) { this.gl = gl; this.reset(); }
  /** also when the graphics card comes back: what was asked of it before is gone */
  reset() { this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.ms = 0; this.n = 0; this.query = null; this.open = false; }
  begin() {
    if (!this.ext) return; this.poll();
    if (this.query || ++this.n % EVERY) return;
    this.query = this.gl.createQuery(); this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.query); this.open = true;
  }
  end() { if (this.open) { this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.open = false; } }
  poll() {
    const { gl, query } = this; if (!query || !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return;
    const ns = gl.getParameter(this.ext.GPU_DISJOINT_EXT) ? 0 : gl.getQueryParameter(query, gl.QUERY_RESULT);
    if (ns > 0) this.ms = this.ms ? this.ms * 0.6 + ns / 1e6 * 0.4 : ns / 1e6;
    gl.deleteQuery(query); this.query = null;
  }
}
