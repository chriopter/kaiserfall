// still.js -- what does not move is drawn once. The ground with the country around it, the plants, forts and figures are most of a picture's work, and as long as
// the camera stands they are the same picture after picture: they lie in a layer, colour and depth, and over it only what moves is drawn (the sea, ships, clouds,
// fights, marks), hidden by hills and men as ever, because the layer's depth is there. Where a land changes, only its corner of the layer is drawn anew.
//
// The sea moves, but from afar by a pixel or three in a second: it has a sheet of its own over the layer, worked out anew some ten times a second.
//
//   begin() ─▶ the surface everything is drawn on: smoothed four times, as large as the canvas (the canvas itself has no smoothing of its own, so it takes no more room)
//     draw(null)                      the camera moves: all in one go, as without a layer; the layer is void
//     draw(split, dirty, sea)         the camera stands. split(part) shows the 'land' (what stands), the 'sea' or the 'rest' (what moves), split() everything
//                                     dirty: [x, y, w, h] of the canvas (its pixels, from below) to be drawn anew first, 'all' or null; sea: time for a new sea; null: there is none
//       land ─▶ colour + depth ──▶ with the sea over it ─▶ wet ──▶ laid on the surface with glow and shade, the rest over it
//   end() ─▶ onto the canvas
import * as THREE from '../vendor/three.module.min.js';
import { HOLDERS } from './ground.js?v=1';

export const LIGHT = `
  /** light of a colour: NeutralToneMapping backwards */
  vec3 light(vec3 c) {
    c = mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, vec3(lessThanEqual(c, vec3(0.04045))));
    float top = max(c.r, max(c.g, c.b));
    if (top > 0.76) { top = min(top, 0.995); float was = 0.0576 / (1.0 - top) + 0.52, g = 1.0 - 1.0 / (0.15 * (was - top) + 1.0); c = max((c - top * g) / (1.0 - g), 0.0) * was / top; }
    float low = min(c.r, min(c.g, c.b)); return (c + (low < 0.04 ? sqrt(low / 6.25) - low : 0.04)) / toneMappingExposure;
  }`;
// The layer laid on the surface again. The lands' glow and shade are not in it: its alpha says how much of a pixel is held land (0 = all of it, gfx/ground.js), and
// what glows or lies in the shade is reckoned here, in light as the ground would have done: the picture's colours back to light, shade times, glow plus, and again to colours
const SHEET = `
  uniform sampler2D uColour; uniform highp sampler2D uDepth; uniform vec4 uEmpty; uniform float uBare; uniform highp mat4 uBack, uFore; uniform highp vec3 uEye; uniform vec2 uOrg, uSize;
  ${HOLDERS}
  ${LIGHT}
  void main() {
    if (uEmpty.a > 0.5) { gl_FragColor = uEmpty; gl_FragDepth = 1.0; return; }
    ivec2 at = ivec2(gl_FragCoord.xy); vec4 c = texelFetch(uColour, at, 0); highp float deep = texelFetch(uDepth, at, 0).r; gl_FragDepth = deep;
    if (uBare > 0.5) { gl_FragColor = c; return; }
    highp vec4 p = uBack * vec4(vec3(gl_FragCoord.xy / vec2(textureSize(uColour, 0)), deep) * 2.0 - 1.0, 1.0); vec2 fuv = (p.xz / p.w - uOrg) / uSize;
    if (p.y / p.w < 0.0) {                                       // the sea lies over it: what sails is hidden below the water
      highp vec3 q = mix(uEye, p.xyz / p.w, uEye.y / (uEye.y - p.y / p.w)); highp vec4 s = uFore * vec4(q, 1.0); gl_FragDepth = min(deep, s.z / s.w * 0.5 + 0.5);
    }
    vec4 sh = textureLod(uShare, fuv, 0.0), gx = dFdx(sh), gy = dFdy(sh);
    gl_FragColor = vec4(c.rgb, 1.0); if (c.a > 0.99) return;
    float away; ivec2 id = holders(fuv, sh, gx, gy, away); float other = 0.5 - min(0.5, away);
    vec4 now = mix(texelFetch(uPal, ivec2(id.x, 1), 0), texelFetch(uPal, ivec2(id.y, 1), 0), other), always = mix(texelFetch(uPal, ivec2(id.x, 2), 0), texelFetch(uPal, ivec2(id.y, 2), 0), other);
    if (all(lessThan(abs(now - always), vec4(0.002)))) return;
    vec3 l = light(c.rgb); l = mix(l, max(l - always.rgb, 0.0) * now.a + now.rgb, 1.0 - c.a);
    gl_FragColor = linearToOutputTexel(vec4(toneMapping(l), 1.0));
  }`;

/** a surface to draw on in place of the canvas, smoothed four times: size(), bind() … blit(null) lays it on the canvas, from its lower left corner */
export class Smooth {
  constructor(renderer) {
    Object.assign(this, { renderer, gl: renderer.getContext(), w: 0, h: 0, on: false });
    renderer.domElement.addEventListener('webglcontextrestored', () => { this.w = this.h = 0; this.on = false; this.ms = this.rc = this.rd = null; });
  }
  /** true: it is another size now */
  size(w, h) {
    const { gl, renderer } = this; if (w === this.w && h === this.h) return false;
    this.w = w; this.h = h; this.ms ||= gl.createFramebuffer(); this.rc ||= gl.createRenderbuffer(); this.rd ||= gl.createRenderbuffer();
    const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), store = (r, format) => { gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, format, w, h); };
    store(this.rc, gl.RGBA8); store(this.rd, gl.DEPTH_COMPONENT24); gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.rc); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.rd);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null); return true;
  }
  /** three.js believes it draws on the canvas, so every shader is the one it knows; it only has to be told again after a shadow map (view.js) */
  bind() { if (this.on) this.renderer.state.bindFramebuffer(this.gl.FRAMEBUFFER, this.ms); }
  end() { this.blit(null, this.gl.COLOR_BUFFER_BIT); this.on = false; this.renderer.state.bindFramebuffer(this.gl.FRAMEBUFFER, null); }
  /** what was drawn, smoothed, into a texture or onto the canvas; the surface is then given up, so that no driver keeps or mixes what nobody reads any more */
  blit(to, what) {
    const { gl, w, h } = this; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, what, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  }
}

export class Still extends Smooth {
  constructor(renderer, scene) {
    super(renderer); Object.assign(this, { scene, valid: false, full: 0, parts: 0, seas: 0 });
    const raw = (t = new THREE.Texture()) => { const p = renderer.properties.get(t); p.__webglTexture = this.gl.createTexture(); p.__webglInit = true; return t; };      // filled by blits, three.js only reads them
    this.colour = raw(); this.depth = raw(); this.wet = raw();
    // the graphics card was away (sleep, a driver anew): nothing made before is there any more
    renderer.domElement.addEventListener('webglcontextrestored', () => { this.w = this.h = 0; this.valid = this.on = false; this.one = this.two = this.kept = null; for (const t of [this.colour, this.depth, this.wet]) raw(t); });
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthFunc: THREE.AlwaysDepth, fog: false, uniforms: { uBare: { value: 0 }, uBack: { value: new THREE.Matrix4() }, uFore: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uShare: { value: null }, uIds: { value: null }, uPal: { value: null }, uOrg: { value: null }, uSize: { value: null }, uFsize: { value: null }, uColour: { value: this.colour }, uDepth: { value: this.depth }, uEmpty: { value: new THREE.Vector4(0, 0, 0, 0) } },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: SHEET }));
    this.sheet.frustumCulled = false; this.sheet.renderOrder = -1000; this.sheet.visible = false; scene.add(this.sheet);
    this.alone = new THREE.Scene(); const all = this.sheet.clone(); all.visible = true; this.alone.add(all); this.empty = this.sheet.material.uniforms.uEmpty.value; this.paint = new THREE.Color();
  }
  /** the ground whose lands glow (gfx/terrain.js `paint`) */
  land(paint) { const u = this.sheet.material.uniforms; for (const k of ['uShare', 'uIds', 'uPal', 'uOrg', 'uSize', 'uFsize']) u[k].value = paint[k].value; this.valid = false; }
  _size() {
    const { gl, renderer } = this, { width: w, height: h } = renderer.domElement; if (!this.size(w, h)) return; this.valid = false; this.one ||= gl.createFramebuffer(); this.two ||= gl.createFramebuffer();
    const tex = (t, inside, format, type) => { this.renderer.state.bindTexture(gl.TEXTURE_2D, renderer.properties.get(t).__webglTexture); gl.texImage2D(gl.TEXTURE_2D, 0, inside, w, h, 0, format, type, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
    for (const [k, v] of [[gl.UNPACK_FLIP_Y_WEBGL, false], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false]]) gl.pixelStorei(k, v);
    for (const t of [this.colour, this.wet]) tex(t, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
    tex(this.depth, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.one); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, renderer.properties.get(this.colour).__webglTexture, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, renderer.properties.get(this.depth).__webglTexture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.two); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, renderer.properties.get(this.wet).__webglTexture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** the picture that was drawn, smoothed, into a texture instead of onto the canvas: the board on the soldier's table (gfx/table.js) */
  keep() {
    const { gl, renderer, w, h } = this; if (!this.kept) { const t = this.kept = new THREE.Texture(), p = renderer.properties.get(t); p.__webglTexture = gl.createTexture(); p.__webglInit = true; this.shelf = gl.createFramebuffer(); this.kw = 0; }
    if (this.kw !== w || this.kh !== h) { this.kw = w; this.kh = h; const t = renderer.properties.get(this.kept).__webglTexture; renderer.state.bindTexture(gl.TEXTURE_2D, t); for (const k of [gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL]) gl.pixelStorei(k, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shelf); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); }
    this.blit(this.shelf, gl.COLOR_BUFFER_BIT); this.on = false; renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return this.kept;
  }
  begin() { if (this.gl.isContextLost()) return; this._size(); this.on = true; this.bind(); }
  draw(camera, split = null, dirty = null, sea = true) {
    if (!this.on) return;
    const { renderer, scene, gl } = this;
    if (!split) { this.valid = false; return renderer.render(scene, camera); }
    if (!this.valid) dirty = 'all';
    const u = this.sheet.material.uniforms; u.uBack.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); u.uFore.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); u.uEye.value.setFromMatrixPosition(camera.matrixWorld);
    const once = () => { scene.matrixWorldAutoUpdate = false; scene.onBeforeRender = () => {}; };      // once a picture is enough for where everything stands
    const auto = scene.matrixWorldAutoUpdate, before = scene.onBeforeRender;
    try {
      if (dirty) {
        const [x, y, w, h] = dirty === 'all' ? [0, 0, this.w, this.h] : dirty, k = renderer.getPixelRatio(), part = dirty !== 'all';
        // a corner: the layer as it was, the corner empty and anew over it, and all of it back. The corner is painted empty, not cleared,
        // and copied with the rest: a driver was seen to lose everything round a corner that was cleared or copied by itself
        if (part) {
          u.uBare.value = 1; renderer.render(this.alone, camera); u.uBare.value = 0; renderer.autoClear = false; renderer.setScissor(x / k, y / k, w / k, h / k); renderer.setScissorTest(true);
          this.paint.copy(scene.background).convertLinearToSRGB(); this.empty.set(this.paint.r, this.paint.g, this.paint.b, 1); renderer.render(this.alone, camera); this.empty.w = 0;
        }
        split('land'); renderer.render(scene, camera); once(); if (part) { renderer.setScissorTest(false); renderer.autoClear = true; }
        this.blit(this.one, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        if (part) this.parts++; else this.full++;
        this.valid = true; gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms);
      }
      this.sheet.visible = true;
      if (sea !== null && (dirty || sea)) {
        split('sea'); u.uBare.value = 1; renderer.render(scene, camera); once(); u.uBare.value = 0; this.seas++;      // (its alpha goes on counting how much of the land still shows)
        this.blit(this.two, gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms);
      }
      split('rest'); if (sea !== null) u.uColour.value = this.wet; renderer.render(scene, camera);
    } finally { this.sheet.visible = false; u.uColour.value = this.colour; u.uBare.value = 0; renderer.autoClear = true; scene.matrixWorldAutoUpdate = auto; scene.onBeforeRender = before; split(); }
  }
}
