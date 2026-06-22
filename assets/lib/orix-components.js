/* =========================================================================
   Proxel premium components (pass 2)
   Vanilla, zero-runtime ports of catalog components, recolored to the Proxel
   warm kit (design/brands/proxel.md). Each WebGL piece carries a static
   fallback for reduced-motion / no-WebGL / low-power.

   Ported here:
     - WarpGradient   <- catalog 002 Animated Gradient (Paper Design "Warp")
     - LiquidMetal    <- catalog 014 Liquid Metal Logo (paper.design chrome)
     - LiquidImage    <- catalog 025 Liquid Image (Gustav Salomonsson)
   GLSL + render math are extracted VERBATIM from the catalog component.tsx
   files; only the React wrapper is stripped and replaced with plain DOM.
   ========================================================================= */
(function (global) {
  "use strict";

  /* ---- capability + preference gates (shared) ---- */
  var PREFERS_REDUCED = false;
  try {
    PREFERS_REDUCED = window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (e) { PREFERS_REDUCED = false; }

  var _webgl2 = null, _webgl1 = null;
  function hasWebGL2() {
    if (_webgl2 !== null) return _webgl2;
    try {
      var c = document.createElement("canvas");
      _webgl2 = !!(c.getContext && c.getContext("webgl2"));
    } catch (e) { _webgl2 = false; }
    return _webgl2;
  }
  function hasWebGL1() {
    if (_webgl1 !== null) return _webgl1;
    try {
      var c = document.createElement("canvas");
      _webgl1 = !!(c.getContext && (c.getContext("webgl") || c.getContext("experimental-webgl")));
    } catch (e) { _webgl1 = false; }
    return _webgl1;
  }
  // crude low-power gate: <= 4 logical cores + small RAM hints
  function lowPower() {
    var cores = navigator.hardwareConcurrency || 8;
    var mem = navigator.deviceMemory || 8;
    return cores <= 2 || mem <= 2;
  }

  /* =======================================================================
     #002 WARP GRADIENT  (Paper Design "Warp" WebGL2 shader)
     GLSL + ShaderMount verbatim from catalog animated-gradient/component.tsx.
     ===================================================================== */
  var WARP_VERT = "#version 300 es\n" +
    "layout(location = 0) in vec4 a_position;\n" +
    "void main() { gl_Position = a_position; }\n";

  var WARP_FRAG = "#version 300 es\n" +
    "precision highp float;\n" +
    "uniform float u_time;\n" +
    "uniform float u_pixelRatio;\n" +
    "uniform vec2 u_resolution;\n" +
    "uniform float u_scale;\n" +
    "uniform float u_rotation;\n" +
    "uniform vec4 u_color1;\n" +
    "uniform vec4 u_color2;\n" +
    "uniform vec4 u_color3;\n" +
    "uniform float u_proportion;\n" +
    "uniform float u_softness;\n" +
    "uniform float u_shape;\n" +
    "uniform float u_shapeScale;\n" +
    "uniform float u_distortion;\n" +
    "uniform float u_swirl;\n" +
    "uniform float u_swirlIterations;\n" +
    "out vec4 fragColor;\n" +
    "#define TWO_PI 6.28318530718\n" +
    "#define PI 3.14159265358979323846\n" +
    "vec2 rotate(vec2 uv, float th) { return mat2(cos(th), sin(th), -sin(th), cos(th)) * uv; }\n" +
    "float random(vec2 st) { return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123); }\n" +
    "float noise(vec2 st) {\n" +
    "  vec2 i = floor(st); vec2 f = fract(st);\n" +
    "  float a = random(i); float b = random(i + vec2(1.0, 0.0));\n" +
    "  float c = random(i + vec2(0.0, 1.0)); float d = random(i + vec2(1.0, 1.0));\n" +
    "  vec2 u = f * f * (3.0 - 2.0 * f);\n" +
    "  float x1 = mix(a, b, u.x); float x2 = mix(c, d, u.x);\n" +
    "  return mix(x1, x2, u.y);\n" +
    "}\n" +
    "vec4 blend_colors(vec4 c1, vec4 c2, vec4 c3, float mixer, float edgesWidth, float edge_blur) {\n" +
    "    vec3 color1 = c1.rgb * c1.a; vec3 color2 = c2.rgb * c2.a; vec3 color3 = c3.rgb * c3.a;\n" +
    "    float r1 = smoothstep(.0 + .35 * edgesWidth, .7 - .35 * edgesWidth + .5 * edge_blur, mixer);\n" +
    "    float r2 = smoothstep(.3 + .35 * edgesWidth, 1. - .35 * edgesWidth + edge_blur, mixer);\n" +
    "    vec3 blended_color_2 = mix(color1, color2, r1);\n" +
    "    float blended_opacity_2 = mix(c1.a, c2.a, r1);\n" +
    "    vec3 c = mix(blended_color_2, color3, r2);\n" +
    "    float o = mix(blended_opacity_2, c3.a, r2);\n" +
    "    return vec4(c, o);\n" +
    "}\n" +
    "void main() {\n" +
    "    vec2 uv = gl_FragCoord.xy / u_resolution.xy;\n" +
    "    float t = .5 * u_time;\n" +
    "    float noise_scale = .0005 + .006 * u_scale;\n" +
    "    uv -= .5; uv *= (noise_scale * u_resolution);\n" +
    "    uv = rotate(uv, u_rotation * .5 * PI);\n" +
    "    uv /= u_pixelRatio; uv += .5;\n" +
    "    float n1 = noise(uv * 1. + t); float n2 = noise(uv * 2. - t);\n" +
    "    float angle = n1 * TWO_PI;\n" +
    "    uv.x += 4. * u_distortion * n2 * cos(angle);\n" +
    "    uv.y += 4. * u_distortion * n2 * sin(angle);\n" +
    "    float iterations_number = ceil(clamp(u_swirlIterations, 1., 30.));\n" +
    "    for (float i = 1.; i <= iterations_number; i++) {\n" +
    "        uv.x += clamp(u_swirl, 0., 2.) / i * cos(t + i * 1.5 * uv.y);\n" +
    "        uv.y += clamp(u_swirl, 0., 2.) / i * cos(t + i * 1. * uv.x);\n" +
    "    }\n" +
    "    float proportion = clamp(u_proportion, 0., 1.);\n" +
    "    float shape = 0.; float mixer = 0.;\n" +
    "    if (u_shape < .5) {\n" +
    "      vec2 checks_shape_uv = uv * (.5 + 3.5 * u_shapeScale);\n" +
    "      shape = .5 + .5 * sin(checks_shape_uv.x) * cos(checks_shape_uv.y);\n" +
    "      mixer = shape + .48 * sign(proportion - .5) * pow(abs(proportion - .5), .5);\n" +
    "    } else if (u_shape < 1.5) {\n" +
    "      vec2 stripes_shape_uv = uv * (.25 + 3. * u_shapeScale);\n" +
    "      float f = fract(stripes_shape_uv.y);\n" +
    "      shape = smoothstep(.0, .55, f) * smoothstep(1., .45, f);\n" +
    "      mixer = shape + .48 * sign(proportion - .5) * pow(abs(proportion - .5), .5);\n" +
    "    } else {\n" +
    "      float sh = 1. - uv.y; sh -= .5; sh /= (noise_scale * u_resolution.y); sh += .5;\n" +
    "      float shape_scaling = .2 * (1. - u_shapeScale);\n" +
    "      shape = smoothstep(.45 - shape_scaling, .55 + shape_scaling, sh + .3 * (proportion - .5));\n" +
    "      mixer = shape;\n" +
    "    }\n" +
    "    vec4 color_mix = blend_colors(u_color1, u_color2, u_color3, mixer, 1. - clamp(u_softness, 0., 1.), .01 + .01 * u_scale);\n" +
    "    fragColor = vec4(color_mix.rgb, color_mix.a);\n" +
    "}\n";

  function hexToRgba(hex) {
    hex = hex.replace(/^#/, "");
    if (hex.length === 3) hex = hex.split("").map(function (c) { return c + c; }).join("");
    if (hex.length === 6) hex = hex + "ff";
    return [parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255,
            parseInt(hex.slice(4, 6), 16) / 255, parseInt(hex.slice(6, 8), 16) / 255];
  }
  function clampn(n, lo, hi) { return Math.min(Math.max(n, lo), hi); }
  function colorToVec4(s) {
    var c = hexToRgba(s);
    return [clampn(c[0], 0, 1), clampn(c[1], 0, 1), clampn(c[2], 0, 1), clampn(c[3], 0, 1)];
  }
  // cubicBezier(0.65,0,0.88,0.77), verbatim solver from the catalog port
  function bezier(p1x, p1y, p2x, p2y) {
    var cx = 3 * p1x, bx = 3 * (p2x - p1x) - cx, ax = 1 - cx - bx;
    var cy = 3 * p1y, by = 3 * (p2y - p1y) - cy, ay = 1 - cy - by;
    var fx = function (t) { return ((ax * t + bx) * t + cx) * t; };
    var fy = function (t) { return ((ay * t + by) * t + cy) * t; };
    var dfx = function (t) { return (3 * ax * t + 2 * bx) * t + cx; };
    return function (x) {
      var t = x;
      for (var i = 0; i < 8; i++) { var e = fx(t) - x; if (Math.abs(e) < 1e-4) break; var d = dfx(t); if (Math.abs(d) < 1e-6) break; t -= e / d; }
      return fy(t);
    };
  }
  var warpSpeedEase = bezier(0.65, 0, 0.88, 0.77);

  function warpShader(gl, type, src) {
    var sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.error("warp shader: " + gl.getShaderInfoLog(sh)); gl.deleteShader(sh); return null; }
    return sh;
  }
  function warpProgram(gl, vs, fs) {
    var v = warpShader(gl, gl.VERTEX_SHADER, vs), f = warpShader(gl, gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return null;
    var p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error("warp link: " + gl.getProgramInfoLog(p)); return null; }
    gl.deleteShader(v); gl.deleteShader(f); return p;
  }

  // PROXEL WARM preset, tuned to the kit (oxblood / peach / cream).
  // Mist-style edge blend, warm palette, slow drift. Params copied from the
  // CUSTOM_DEFAULT + Mist family in the catalog and recolored.
  var WARP_WARM = {
    color1: "#2b110e", // deep espresso/oxblood ground (kit espresso->ink range)
    color2: "#ff8e3e", // kit accent peach
    color3: "#f3e9e3", // kit surface-cream
    rotation: 12, proportion: 38, scale: 0.5, distortion: 5, swirl: 62,
    swirlIterations: 6, softness: 100, offset: -120, shape: "Edge", shapeSize: 46
  };
  var WARP_SHAPES = { Checks: 0, Stripes: 1, Edge: 2 };

  function WarpGradient(canvas, opts) {
    opts = opts || {};
    this.canvas = canvas;
    this.disposed = false;
    this.rafId = null;
    this.lastFrameTime = 0;
    this.resolutionChanged = true;
    var p = WARP_WARM;
    // seed = offset*10*(1000/120), verbatim from catalog
    this.totalTime = p.offset * 10 * (1000 / 120);
    // default speed 25, eased x5, verbatim
    this.speed = warpSpeedEase((opts.speed != null ? opts.speed : 25) / 100) * 5;
    var gl = canvas.getContext("webgl2");
    if (!gl) throw new Error("WebGL2 not supported");
    this.gl = gl;
    var program = warpProgram(gl, WARP_VERT, WARP_FRAG);
    if (!program) throw new Error("warp program failed");
    this.program = program;
    var loc = gl.getAttribLocation(program, "a_position");
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    // uniform map, warp param->uniform math verbatim
    this.uniforms = {
      u_scale: p.scale,
      u_rotation: (p.rotation * Math.PI) / 180,
      u_color1: colorToVec4(p.color1), u_color2: colorToVec4(p.color2), u_color3: colorToVec4(p.color3),
      u_proportion: p.proportion / 100,
      u_distortion: p.distortion / 50,
      u_swirl: p.swirl / 100,
      u_swirlIterations: p.swirl === 0 ? 0 : p.swirlIterations,
      u_softness: p.softness / 100,
      u_shapeScale: p.shapeSize / 100,
      u_shape: WARP_SHAPES[p.shape]
    };
    this.locs = {
      u_time: gl.getUniformLocation(program, "u_time"),
      u_pixelRatio: gl.getUniformLocation(program, "u_pixelRatio"),
      u_resolution: gl.getUniformLocation(program, "u_resolution")
    };
    for (var k in this.uniforms) this.locs[k] = gl.getUniformLocation(program, k);
    this._writeUniforms();
    var self = this;
    this.ro = new ResizeObserver(function () { self.resize(); });
    this.ro.observe(canvas);
    this.resize();
    this._render = this._render.bind(this);
    if (this.speed !== 0) { this.lastFrameTime = performance.now(); this.rafId = requestAnimationFrame(this._render); }
  }
  WarpGradient.prototype._writeUniforms = function () {
    var gl = this.gl; gl.useProgram(this.program);
    for (var k in this.uniforms) {
      var l = this.locs[k]; if (!l) continue;
      var v = this.uniforms[k];
      if (Array.isArray(v)) { if (v.length === 4) gl.uniform4fv(l, v); }
      else gl.uniform1f(l, v);
    }
  };
  WarpGradient.prototype.resize = function () {
    var pr = Math.min(window.devicePixelRatio || 1, 2); // cap DPR for the full-bleed ground
    var w = Math.max(1, Math.floor(this.canvas.clientWidth * pr));
    var h = Math.max(1, Math.floor(this.canvas.clientHeight * pr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w; this.canvas.height = h;
      this.resolutionChanged = true; this.pr = pr;
      this.gl.viewport(0, 0, w, h);
      this._draw(performance.now());
    }
  };
  WarpGradient.prototype._draw = function (now) {
    var gl = this.gl;
    gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(this.program);
    gl.uniform1f(this.locs.u_time, this.totalTime * 1e-3);
    if (this.resolutionChanged) {
      gl.uniform2f(this.locs.u_resolution, this.canvas.width, this.canvas.height);
      gl.uniform1f(this.locs.u_pixelRatio, this.pr || (Math.min(window.devicePixelRatio || 1, 2)));
      this.resolutionChanged = false;
    }
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  };
  WarpGradient.prototype._render = function (now) {
    if (this.disposed || !this.program) return;
    var dt = now - this.lastFrameTime; this.lastFrameTime = now;
    if (this.speed !== 0) this.totalTime += dt * this.speed;
    this._draw(now);
    if (this.speed !== 0) this.rafId = requestAnimationFrame(this._render);
    else this.rafId = null;
  };
  WarpGradient.prototype.setSpeed = function (s) {
    this.speed = s;
    if (this.rafId === null && s !== 0) { this.lastFrameTime = performance.now(); this.rafId = requestAnimationFrame(this._render); }
    if (this.rafId !== null && s === 0) { cancelAnimationFrame(this.rafId); this.rafId = null; }
  };
  WarpGradient.prototype.dispose = function () {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.gl && this.program) this.gl.deleteProgram(this.program);
    if (this.ro) this.ro.disconnect();
  };

  /* =======================================================================
     #014 LIQUID METAL LOGO  (paper.design chrome WebGL2)
     GLSL verbatim from catalog liquid-metal-logo/component.tsx.
     color2 recolored toward the kit oxblood so the chrome reads warm.
     ===================================================================== */
  var LM_FRAG = "#version 300 es\n" +
    "#ifdef GL_ES\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n" +
    "in vec2 vUv;\nout vec4 fragColor;\n" +
    "uniform sampler2D u_image_texture;\n" +
    "uniform float u_time;\nuniform float u_ratio;\nuniform float u_img_ratio;\n" +
    "uniform float u_patternScale;\nuniform float u_refraction;\nuniform float u_edge;\n" +
    "uniform float u_patternBlur;\nuniform float u_liquid;\n" +
    "uniform vec3 u_metalLo;\n" +  // recolor hook: dark band tint (kit-warm)
    "#define TWO_PI 6.28318530718\n#define PI 3.14159265358979323846\n" +
    "vec3 mod289(vec3 x) { return x - floor(x * (1. / 289.)) * 289.; }\n" +
    "vec2 mod289(vec2 x) { return x - floor(x * (1. / 289.)) * 289.; }\n" +
    "vec3 permute(vec3 x) { return mod289(((x*34.)+1.)*x); }\n" +
    "float snoise(vec2 v) {\n" +
    "    const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);\n" +
    "    vec2 i = floor(v + dot(v, C.yy));\n    vec2 x0 = v - i + dot(i, C.xx);\n    vec2 i1;\n" +
    "    i1 = (x0.x > x0.y) ? vec2(1., 0.) : vec2(0., 1.);\n    vec4 x12 = x0.xyxy + C.xxzz;\n    x12.xy -= i1;\n    i = mod289(i);\n" +
    "    vec3 p = permute(permute(i.y + vec3(0., i1.y, 1.)) + i.x + vec3(0., i1.x, 1.));\n" +
    "    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.);\n    m = m*m;\n    m = m*m;\n" +
    "    vec3 x = 2. * fract(p * C.www) - 1.;\n    vec3 h = abs(x) - 0.5;\n    vec3 ox = floor(x + 0.5);\n    vec3 a0 = x - ox;\n" +
    "    m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);\n    vec3 g;\n" +
    "    g.x = a0.x * x0.x + h.x * x0.y;\n    g.yz = a0.yz * x12.xz + h.yz * x12.yw;\n    return 130. * dot(m, g);\n}\n" +
    "vec2 get_img_uv() {\n    vec2 img_uv = vUv;\n    img_uv -= .5;\n" +
    "    if (u_ratio > u_img_ratio) { img_uv.x = img_uv.x * u_ratio / u_img_ratio; }\n" +
    "    else { img_uv.y = img_uv.y * u_img_ratio / u_ratio; }\n" +
    "    float scale_factor = 1.;\n    img_uv *= scale_factor;\n    img_uv += .5;\n    img_uv.y = 1. - img_uv.y;\n    return img_uv;\n}\n" +
    "vec2 rotate(vec2 uv, float th) { return mat2(cos(th), sin(th), -sin(th), cos(th)) * uv; }\n" +
    "float get_color_channel(float c1, float c2, float stripe_p, vec3 w, float extra_blur, float b) {\n" +
    "    float ch = c2;\n    float border = 0.;\n    float blur = u_patternBlur + extra_blur;\n" +
    "    ch = mix(ch, c1, smoothstep(.0, blur, stripe_p));\n    border = w[0];\n    ch = mix(ch, c2, smoothstep(border - blur, border + blur, stripe_p));\n" +
    "    b = smoothstep(.2, .8, b);\n    border = w[0] + .4 * (1. - b) * w[1];\n    ch = mix(ch, c1, smoothstep(border - blur, border + blur, stripe_p));\n" +
    "    border = w[0] + .5 * (1. - b) * w[1];\n    ch = mix(ch, c2, smoothstep(border - blur, border + blur, stripe_p));\n" +
    "    border = w[0] + w[1];\n    ch = mix(ch, c1, smoothstep(border - blur, border + blur, stripe_p));\n" +
    "    float gradient_t = (stripe_p - w[0] - w[1]) / w[2];\n    float gradient = mix(c1, c2, smoothstep(0., 1., gradient_t));\n" +
    "    ch = mix(ch, gradient, smoothstep(border - blur, border + blur, stripe_p));\n    return ch;\n}\n" +
    "float get_img_frame_alpha(vec2 uv, float img_frame_width) {\n" +
    "    float img_frame_alpha = smoothstep(0., img_frame_width, uv.x) * smoothstep(1., 1. - img_frame_width, uv.x);\n" +
    "    img_frame_alpha *= smoothstep(0., img_frame_width, uv.y) * smoothstep(1., 1. - img_frame_width, uv.y);\n    return img_frame_alpha;\n}\n" +
    "void main() {\n    vec2 uv = vUv;\n    uv.y = 1. - uv.y;\n    uv.x *= u_ratio;\n    float diagonal = uv.x - uv.y;\n" +
    "    float t = .001 * mod(u_time, 10000.0);\n    vec2 img_uv = get_img_uv();\n    vec4 img = texture(u_image_texture, img_uv);\n" +
    "    vec3 color = vec3(0.);\n    float opacity = 1.;\n" +
    "    vec3 color1 = vec3(.98, 0.98, 1.);\n" +
    // verbatim dark band, then tinted warm by u_metalLo so the chrome reads on-brand
    "    vec3 color2 = u_metalLo + vec3(0., 0., .1 * smoothstep(.7, 1.3, uv.x + uv.y));\n" +
    "    float edge = img.r;\n    vec2 grad_uv = uv;\n    grad_uv -= .5;\n" +
    "    float dist = length(grad_uv + vec2(0., .2 * diagonal));\n    grad_uv = rotate(grad_uv, (.25 - .2 * diagonal) * PI);\n" +
    "    float bulge = pow(1.8 * dist, 1.2);\n    bulge = 1. - bulge;\n    bulge *= pow(uv.y, .3);\n" +
    "    float cycle_width = u_patternScale;\n    float thin_strip_1_ratio = .12 / cycle_width * (1. - .4 * bulge);\n" +
    "    float thin_strip_2_ratio = .07 / cycle_width * (1. + .4 * bulge);\n    float wide_strip_ratio = (1. - thin_strip_1_ratio - thin_strip_2_ratio);\n" +
    "    float thin_strip_1_width = cycle_width * thin_strip_1_ratio;\n    float thin_strip_2_width = cycle_width * thin_strip_2_ratio;\n" +
    "    opacity = 1. - smoothstep(.9 - .5 * u_edge, 1. - .5 * u_edge, edge);\n    opacity *= get_img_frame_alpha(img_uv, 0.01);\n" +
    "    float noise = snoise(uv - t);\n    edge += (1. - edge) * u_liquid * noise;\n" +
    "    float refr = 0.;\n    refr += (1. - bulge);\n    refr = clamp(refr, 0., 1.);\n" +
    "    float dir = grad_uv.x;\n    dir += diagonal;\n    dir -= 2. * noise * diagonal * (smoothstep(0., 1., edge) * smoothstep(1., 0., edge));\n" +
    "    bulge *= clamp(pow(uv.y, .1), .3, 1.);\n    dir *= (.1 + (1.1 - edge) * bulge);\n    dir *= smoothstep(1., .7, edge);\n" +
    "    dir += .18 * (smoothstep(.1, .2, uv.y) * smoothstep(.4, .2, uv.y));\n    dir += .03 * (smoothstep(.1, .2, 1. - uv.y) * smoothstep(.4, .2, 1. - uv.y));\n" +
    "    dir *= (.5 + .5 * pow(uv.y, 2.));\n    dir *= cycle_width;\n    dir -= t;\n" +
    "    float refr_r = refr;\n    refr_r += .03 * bulge * noise;\n    float refr_b = 1.3 * refr;\n" +
    "    refr_r += 5. * (smoothstep(-.1, .2, uv.y) * smoothstep(.5, .1, uv.y)) * (smoothstep(.4, .6, bulge) * smoothstep(1., .4, bulge));\n    refr_r -= diagonal;\n" +
    "    refr_b += (smoothstep(0., .4, uv.y) * smoothstep(.8, .1, uv.y)) * (smoothstep(.4, .6, bulge) * smoothstep(.8, .4, bulge));\n    refr_b -= .2 * edge;\n" +
    "    refr_r *= u_refraction;\n    refr_b *= u_refraction;\n" +
    "    vec3 w = vec3(thin_strip_1_width, thin_strip_2_width, wide_strip_ratio);\n    w[1] -= .02 * smoothstep(.0, 1., edge + bulge);\n" +
    "    float stripe_r = mod(dir + refr_r, 1.);\n    float r = get_color_channel(color1.r, color2.r, stripe_r, w, 0.02 + .03 * u_refraction * bulge, bulge);\n" +
    "    float stripe_g = mod(dir, 1.);\n    float g = get_color_channel(color1.g, color2.g, stripe_g, w, 0.01 / (1. - diagonal), bulge);\n" +
    "    float stripe_b = mod(dir - refr_b, 1.);\n    float b = get_color_channel(color1.b, color2.b, stripe_b, w, .01, bulge);\n" +
    "    color = vec3(r, g, b);\n    color *= opacity;\n    fragColor = vec4(color, opacity);\n}\n";

  var LM_VERT = "#version 300 es\nprecision mediump float;\n" +
    "in vec2 a_position;\nout vec2 vUv;\nvoid main() {\n    vUv = .5 * (a_position + 1.);\n    gl_Position = vec4(a_position, 0.0, 1.0);\n}";

  // kit oxblood metal-low tint (so dark chrome bands read warm, not pure black)
  var LM_METAL_LO = [0.16, 0.075, 0.06]; // ~ #2a130f, kit espresso/ink range

  function lmShader(gl, src, type) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error("liquid-metal shader: " + gl.getShaderInfoLog(s)); gl.deleteShader(s); return null; }
    return s;
  }
  function lmProgram(gl, vs, fs) {
    var v = lmShader(gl, vs, gl.VERTEX_SHADER), f = lmShader(gl, fs, gl.FRAGMENT_SHADER);
    if (!v || !f) return null;
    var p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error("liquid-metal link: " + gl.getProgramInfoLog(p)); return null; }
    gl.deleteShader(v); gl.deleteShader(f); return p;
  }

  // Laplace distance-map preprocessing, verbatim from the catalog port.
  // Capped to MAX_SIZE for the small wordmark instances so the 300-iter solve
  // stays cheap (the wordmark canvas is ~280px wide, not 1000).
  function processImageToDistanceMap(file, maxSize) {
    var canvas = document.createElement("canvas");
    var ctx = canvas.getContext("2d");
    var MAX_SIZE = maxSize || 600, MIN_SIZE = Math.min(360, MAX_SIZE);
    return new Promise(function (resolve, reject) {
      if (!ctx) { reject(new Error("No 2d context")); return; }
      var img = new Image();
      img.onload = function () {
        if (file.type === "image/svg+xml") { img.width = MAX_SIZE; img.height = Math.round(MAX_SIZE / 3); }
        var width = img.naturalWidth || img.width, height = img.naturalHeight || img.height;
        if (width > MAX_SIZE || height > MAX_SIZE || width < MIN_SIZE) {
          if (width >= height) {
            if (width > MAX_SIZE) { height = Math.round(height * MAX_SIZE / width); width = MAX_SIZE; }
            else if (width < MIN_SIZE) { height = Math.round(height * MIN_SIZE / width); width = MIN_SIZE; }
          } else {
            if (height > MAX_SIZE) { width = Math.round(width * MAX_SIZE / height); height = MAX_SIZE; }
          }
        }
        canvas.width = width; canvas.height = height;
        var shapeCanvas = document.createElement("canvas");
        shapeCanvas.width = width; shapeCanvas.height = height;
        var shapeCtx = shapeCanvas.getContext("2d");
        shapeCtx.drawImage(img, 0, 0, width, height);
        var data = shapeCtx.getImageData(0, 0, width, height).data;
        var shapeMask = new Array(width * height);
        for (var y = 0; y < height; y++) for (var x = 0; x < width; x++) {
          var i4 = (y * width + x) * 4;
          var r = data[i4], g = data[i4 + 1], b = data[i4 + 2], a = data[i4 + 3];
          shapeMask[y * width + x] = !((r === 255 && g === 255 && b === 255 && a === 255) || a === 0);
        }
        function inside(x, y) { if (x < 0 || x >= width || y < 0 || y >= height) return false; return shapeMask[y * width + x]; }
        var boundaryMask = new Array(width * height);
        for (var y2 = 0; y2 < height; y2++) for (var x2 = 0; x2 < width; x2++) {
          var idx = y2 * width + x2;
          if (!shapeMask[idx]) { boundaryMask[idx] = false; continue; }
          var isB = false;
          for (var ny = y2 - 1; ny <= y2 + 1 && !isB; ny++) for (var nx = x2 - 1; nx <= x2 + 1 && !isB; nx++) { if (!inside(nx, ny)) isB = true; }
          boundaryMask[idx] = isB;
        }
        var u = new Float32Array(width * height), newU = new Float32Array(width * height);
        var C = 0.01, ITER = 300;
        function getU(x, y, arr) { if (x < 0 || x >= width || y < 0 || y >= height) return 0; if (!shapeMask[y * width + x]) return 0; return arr[y * width + x]; }
        for (var it = 0; it < ITER; it++) {
          for (var yy = 0; yy < height; yy++) for (var xx = 0; xx < width; xx++) {
            var id = yy * width + xx;
            if (!shapeMask[id] || boundaryMask[id]) { newU[id] = 0; continue; }
            var sumN = getU(xx + 1, yy, u) + getU(xx - 1, yy, u) + getU(xx, yy + 1, u) + getU(xx, yy - 1, u);
            newU[id] = (C + sumN) / 4;
          }
          for (var k = 0; k < width * height; k++) u[k] = newU[k];
        }
        var maxVal = 0; for (var m = 0; m < width * height; m++) if (u[m] > maxVal) maxVal = u[m];
        var alpha = 2, out = ctx.createImageData(width, height);
        for (var yo = 0; yo < height; yo++) for (var xo = 0; xo < width; xo++) {
          var ido = yo * width + xo, px = ido * 4;
          if (!shapeMask[ido]) { out.data[px] = 255; out.data[px + 1] = 255; out.data[px + 2] = 255; out.data[px + 3] = 255; }
          else { var raw = u[ido] / (maxVal || 1); var gray = 255 * (1 - Math.pow(raw, alpha)); out.data[px] = gray; out.data[px + 1] = gray; out.data[px + 2] = gray; out.data[px + 3] = 255; }
        }
        resolve(out);
      };
      img.onerror = function () { reject(new Error("img load failed")); };
      img.src = URL.createObjectURL(file);
    });
  }

  // LiquidMetal(canvas, { svg, size, speed, dispersion, edge, patternBlur, liquify, patternScale })
  function LiquidMetal(canvas, opts) {
    opts = opts || {};
    this.canvas = canvas;
    this.disposed = false;
    this.rafId = null;
    this.total = 0;
    this.last = 0;
    this.visible = true;
    this.speed = opts.speed != null ? opts.speed : 0.3;
    var self = this;
    var size = opts.size || 300;
    var gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: false });
    if (!gl) throw new Error("WebGL2 not supported");
    this.gl = gl;
    var program = lmProgram(gl, LM_VERT, LM_FRAG);
    if (!program) throw new Error("liquid-metal program failed");
    this.program = program;
    var uni = {};
    var count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < count; i++) { var info = gl.getActiveUniform(program, i); if (info) { var l = gl.getUniformLocation(program, info.name); if (l) uni[info.name] = l; } }
    this.uni = uni;
    var verts = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    var vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.useProgram(program);
    var pl = gl.getAttribLocation(program, "a_position"); gl.enableVertexAttribArray(pl); gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    // params
    gl.uniform1f(uni.u_patternScale, opts.patternScale != null ? opts.patternScale : 2);
    gl.uniform1f(uni.u_refraction, opts.dispersion != null ? opts.dispersion : 0.015);
    gl.uniform1f(uni.u_edge, opts.edge != null ? opts.edge : 0.4);
    gl.uniform1f(uni.u_patternBlur, opts.patternBlur != null ? opts.patternBlur : 0.005);
    gl.uniform1f(uni.u_liquid, opts.liquify != null ? opts.liquify : 0.1);
    if (uni.u_metalLo) gl.uniform3fv(uni.u_metalLo, opts.metalLo || LM_METAL_LO);
    this._render = this._render.bind(this);
    // build the wordmark SVG file then process to a distance field
    var svg = opts.svg;
    var blob = new Blob([svg], { type: "image/svg+xml" });
    var file = new File([blob], "logo.svg", { type: "image/svg+xml" });
    processImageToDistanceMap(file, opts.maxSize || 600).then(function (imageData) {
      if (self.disposed) return;
      self._uploadTexture(imageData, size);
      self.last = performance.now();
      self.rafId = requestAnimationFrame(self._render);
      if (typeof opts.onReady === "function") opts.onReady();
    })["catch"](function (e) { console.error("LiquidMetal process", e); if (typeof opts.onError === "function") opts.onError(e); });
    // pause offscreen
    this.io = new IntersectionObserver(function (es) {
      var was = self.visible; self.visible = es[0].isIntersecting;
      if (self.visible && !was && self.rafId === null) { self.last = performance.now(); self.rafId = requestAnimationFrame(self._render); }
    }, { threshold: 0.05 });
    this.io.observe(canvas);
  }
  LiquidMetal.prototype._uploadTexture = function (imageData, size) {
    var gl = this.gl, uni = this.uni;
    var imgRatio = imageData.width / imageData.height;
    var pr = Math.min(window.devicePixelRatio || 1, 2);
    // Size the backing store to the wordmark aspect ratio at a fixed height,
    // not the (possibly unlaid-out) DOM box. This keeps the chrome wordmark
    // undistorted and matched to the texture's own ratio (u_ratio == u_img_ratio).
    var baseH = Math.round(220 * pr);
    var sh = Math.max(1, baseH);
    var sw = Math.max(1, Math.round(baseH * imgRatio));
    this.canvas.width = sw; this.canvas.height = sh;
    gl.viewport(0, 0, sw, sh);
    gl.uniform1f(uni.u_ratio, sw / sh);
    gl.uniform1f(uni.u_img_ratio, imgRatio);
    var tex = gl.createTexture(); this.tex = tex;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, imageData.width, imageData.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, imageData.data);
    gl.uniform1i(uni.u_image_texture, 0);
    this._sized = true;
  };
  LiquidMetal.prototype._render = function (now) {
    if (this.disposed || !this.program || !this._sized) return;
    var gl = this.gl;
    var dt = now - this.last; this.last = now;
    this.total = (this.total + dt * this.speed) % 10000;
    gl.uniform1f(this.uni.u_time, this.total);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (this.visible) this.rafId = requestAnimationFrame(this._render);
    else this.rafId = null;
  };
  LiquidMetal.prototype.dispose = function () {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.io) this.io.disconnect();
    if (this.gl) { if (this.tex) this.gl.deleteTexture(this.tex); if (this.program) this.gl.deleteProgram(this.program); }
  };

  /* =======================================================================
     #025 LIQUID IMAGE  (Gustav Salomonsson, WebGL1)
     GLSL + render loop verbatim from catalog liquid-image/component.tsx.
     ===================================================================== */
  var LI_VS = "attribute vec2 a_position;\nvarying vec2 v_uv;\nvoid main() {\n    v_uv = a_position * 0.5 + 0.5;\n    gl_Position = vec4(a_position, 0, 1);\n}\n";
  var LI_FS = "precision highp float;\nvarying vec2 v_uv;\nuniform sampler2D u_image;\nuniform vec2 u_mouse;\nuniform float u_time;\n" +
    "uniform float u_strength;\nuniform float u_speed;\nuniform vec2 u_resolution;\n#define MAX_WAKE 16\nuniform int u_wakeCount;\nuniform vec3 u_wake[MAX_WAKE];\nuniform float u_maskRadius;\n" +
    "void main() {\n    vec2 uv = v_uv;\n    float total = 0.0;\n" +
    "    for (int i = 0; i < MAX_WAKE; ++i) {\n        if (i >= u_wakeCount) break;\n        vec2 w = u_wake[i].xy;\n        float t = u_time - u_wake[i].z;\n        float dist = distance(uv, w);\n" +
    "        float amp = exp(-dist * 16.0) * exp(-t * 1.2);\n        float ripple = sin(32.0 * dist - t * 8.0 * u_speed) * 0.04;\n        uv += normalize(uv - w) * ripple * u_strength * amp * 2.0;\n    }\n" +
    "    if (u_mouse.x >= 0.0 && u_mouse.x <= 1.0 && u_mouse.y >= 0.0 && u_mouse.y <= 1.0) {\n        float dist = distance(uv, u_mouse);\n        float ripple = sin(32.0 * dist - u_time * 8.0 * u_speed) * 0.04;\n        float effect = exp(-dist * 12.0);\n        uv += normalize(uv - u_mouse) * ripple * u_strength * effect * 2.0;\n    }\n" +
    "    uv = clamp(uv, 0.0, 1.0);\n    vec4 color = texture2D(u_image, uv);\n    float gray = dot(color.rgb, vec3(0.299, 0.587, 0.114));\n    vec3 grayColor = vec3(gray);\n    float mask = 0.0;\n    float maskRadius = u_maskRadius;\n" +
    "    if (u_mouse.x >= 0.0 && u_mouse.x <= 1.0 && u_mouse.y >= 0.0 && u_mouse.y <= 1.0 && maskRadius > 0.0) {\n        float d = distance(uv, u_mouse);\n        mask = max(mask, smoothstep(maskRadius, maskRadius * 0.8, d));\n    }\n" +
    "    for (int i = 0; i < MAX_WAKE; ++i) {\n        if (i >= u_wakeCount) break;\n        vec2 w = u_wake[i].xy;\n        float d = distance(uv, w);\n        mask = max(mask, smoothstep(maskRadius, maskRadius * 0.8, d));\n    }\n" +
    "    vec3 finalColor = mix(grayColor, color.rgb, mask);\n    gl_FragColor = vec4(finalColor, color.a);\n}\n";

  function liEaseInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function liShader(gl, type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error("liquid-image shader:", gl.getShaderInfoLog(s)); gl.deleteShader(s); return null; } return s; }
  function liProgram(gl, vs, fs) { var v = liShader(gl, gl.VERTEX_SHADER, vs), f = liShader(gl, gl.FRAGMENT_SHADER, fs); if (!v || !f) return null; var p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error("liquid-image link:", gl.getProgramInfoLog(p)); return null; } gl.deleteShader(v); gl.deleteShader(f); return p; }

  // LiquidImage(wrapper, { src, strength, speed, fit }) — wrapper holds the canvas; sizes to wrapper box.
  function LiquidImage(wrapper, opts) {
    opts = opts || {};
    var self = this;
    this.disposed = false;
    this.strength = opts.strength != null ? opts.strength : 0.16;
    this.speed = opts.speed != null ? opts.speed : 0.18;
    this.fit = opts.fit || "cover";
    this.wrapper = wrapper;
    var canvas = document.createElement("canvas");
    canvas.style.cssText = "width:100%;height:100%;display:block;position:absolute;inset:0;";
    canvas.setAttribute("aria-hidden", "true");
    wrapper.appendChild(canvas);
    this.canvas = canvas;

    this.mouse = { x: -10, y: -10, active: false };
    this.hovered = false;
    this.wake = [];
    this.maskRadius = 0;
    this.visible = true;
    this.size = { w: 1, h: 1 };
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    var gl = canvas.getContext("webgl");
    if (!gl) throw new Error("WebGL not supported");
    this.gl = gl;
    var program = liProgram(gl, LI_VS, LI_FS);
    if (!program) throw new Error("liquid-image program failed");
    this.program = program;
    gl.useProgram(program);
    var pos = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pos);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(program, "a_position"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {
      time: gl.getUniformLocation(program, "u_time"), mouse: gl.getUniformLocation(program, "u_mouse"),
      strength: gl.getUniformLocation(program, "u_strength"), speed: gl.getUniformLocation(program, "u_speed"),
      resolution: gl.getUniformLocation(program, "u_resolution"), wake: gl.getUniformLocation(program, "u_wake"),
      wakeCount: gl.getUniformLocation(program, "u_wakeCount"), maskRadius: gl.getUniformLocation(program, "u_maskRadius")
    };
    var tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(gl.getUniformLocation(program, "u_image"), 0);
    this.tex = tex;
    this.off = document.createElement("canvas");
    this.startTime = Date.now();
    this.loaded = false;

    // measure
    this._measure();
    this.ro = new ResizeObserver(function () { self._measure(); });
    this.ro.observe(wrapper);

    // events
    this._onMove = function (e) {
      var rect = canvas.getBoundingClientRect();
      var cx, cy;
      if (e.touches && e.touches.length) { cx = e.touches[0].clientX; cy = e.touches[0].clientY; }
      else { cx = e.clientX; cy = e.clientY; }
      var x = (cx - rect.left) / rect.width, y = (cy - rect.top) / rect.height;
      x = Math.max(0, Math.min(1, x)); y = Math.max(0, Math.min(1, y));
      self.mouse = { x: x, y: y, active: true }; self.hovered = true;
      var now = Date.now();
      self.wake = self.wake.filter(function (w) { return now - w.t < 1200; }).concat([{ x: x, y: y, t: now }]).slice(-8);
    };
    this._onLeave = function () { self.mouse.active = false; self.hovered = false; };
    wrapper.addEventListener("mousemove", this._onMove);
    wrapper.addEventListener("mouseleave", this._onLeave);
    wrapper.addEventListener("touchmove", this._onMove, { passive: true });
    wrapper.addEventListener("touchend", this._onLeave);

    // mask anim
    this._lastHovered = false; this._maskStart = null; this._maskFrom = 0; this._maskTo = 0;
    this._maskAnim = this._maskAnim.bind(this);
    this._maskRaf = requestAnimationFrame(this._maskAnim);

    this.io = new IntersectionObserver(function (es) { self.visible = es[0].isIntersecting; }, { threshold: 0.1 });
    this.io.observe(canvas);

    // load media
    var img = new Image(); img.crossOrigin = "anonymous";
    img.onload = function () { self.loaded = true; self._render(); };
    img.onerror = function () { self.loaded = true; self._render(); };
    img.src = opts.src;
    this.img = img;
    this._render = this._render.bind(this);
  }
  LiquidImage.prototype._measure = function () {
    var dpr = Math.min(window.devicePixelRatio || 1, 2); this.dpr = dpr;
    var rect = this.wrapper.getBoundingClientRect();
    this.size = { w: Math.max(1, Math.round(rect.width * dpr)), h: Math.max(1, Math.round(rect.height * dpr)) };
  };
  LiquidImage.prototype._maskAnim = function (ts) {
    var hovered = this.hovered;
    if (hovered !== this._lastHovered) { this._lastHovered = hovered; this._maskStart = ts; this._maskFrom = this.maskRadius; this._maskTo = hovered ? 1.5 : 0; }
    if (this._maskStart === null) this._maskStart = ts;
    var elapsed = Math.min((ts - this._maskStart) / 650, 1);
    this.maskRadius = this._maskFrom + (this._maskTo - this._maskFrom) * liEaseInOutCubic(elapsed);
    if (!this.disposed) this._maskRaf = requestAnimationFrame(this._maskAnim);
  };
  LiquidImage.prototype._updateTexture = function () {
    var gl = this.gl, off = this.off;
    var w = this.size.w, h = this.size.h;
    if (off.width !== w || off.height !== h) { off.width = w; off.height = h; }
    var ctx = off.getContext("2d"); if (!ctx) return;
    var iw = this.img.naturalWidth, ih = this.img.naturalHeight; if (!iw || !ih) return;
    var sx, sy, sw, sh, scale;
    if (this.fit === "fill") { sx = 0; sy = 0; sw = w; sh = h; }
    else if (this.fit === "contain") { scale = Math.min(w / iw, h / ih); sw = iw * scale; sh = ih * scale; sx = (w - sw) / 2; sy = (h - sh) / 2; }
    else { scale = Math.max(w / iw, h / ih); sw = iw * scale; sh = ih * scale; sx = (w - sw) / 2; sy = (h - sh) / 2; }
    ctx.clearRect(0, 0, w, h); ctx.drawImage(this.img, sx, sy, sw, sh);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, off);
  };
  LiquidImage.prototype._render = function () {
    if (this.disposed || !this.loaded) return;
    var gl = this.gl, c = this.canvas;
    var w = this.size.w, h = this.size.h;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    if (!this.visible) { this.rafId = requestAnimationFrame(this._render); return; }
    this._updateTexture();
    gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT);
    var now = (Date.now() - this.startTime) / 1000;
    gl.uniform1f(this.u.time, now);
    var mx = this.mouse.active ? Math.max(0, Math.min(1, this.mouse.x)) : -10;
    var my = this.mouse.active ? Math.max(0, Math.min(1, this.mouse.y)) : -10;
    if (my !== -10) my = 1 - my;
    gl.uniform2f(this.u.mouse, mx, my);
    gl.uniform1f(this.u.strength, this.strength * 2.5);
    gl.uniform1f(this.u.speed, this.speed);
    gl.uniform2f(this.u.resolution, w, h);
    var wakeArr = this.wake.slice(-8);
    var wakeData = new Float32Array(16 * 3); var count = 0;
    for (var i = 0; i < wakeArr.length; i++) { var wv = wakeArr[i]; wakeData[i * 3] = wv.x; wakeData[i * 3 + 1] = 1 - wv.y; wakeData[i * 3 + 2] = (wv.t - this.startTime) / 1000; count++; }
    gl.uniform1i(this.u.wakeCount, count);
    gl.uniform3fv(this.u.wake, wakeData);
    gl.uniform1f(this.u.maskRadius, this.maskRadius);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.rafId = requestAnimationFrame(this._render);
  };
  LiquidImage.prototype.dispose = function () {
    this.disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this._maskRaf) cancelAnimationFrame(this._maskRaf);
    if (this.ro) this.ro.disconnect();
    if (this.io) this.io.disconnect();
    this.wrapper.removeEventListener("mousemove", this._onMove);
    this.wrapper.removeEventListener("mouseleave", this._onLeave);
    this.wrapper.removeEventListener("touchmove", this._onMove);
    this.wrapper.removeEventListener("touchend", this._onLeave);
    if (this.gl) { if (this.tex) this.gl.deleteTexture(this.tex); if (this.program) this.gl.deleteProgram(this.program); }
  };

  /* ---- public surface ---- */
  global.ProxelComponents = {
    prefersReduced: PREFERS_REDUCED,
    hasWebGL2: hasWebGL2,
    hasWebGL1: hasWebGL1,
    lowPower: lowPower,
    WarpGradient: WarpGradient,
    LiquidMetal: LiquidMetal,
    LiquidImage: LiquidImage,
    LM_METAL_LO: LM_METAL_LO
  };
})(window);
