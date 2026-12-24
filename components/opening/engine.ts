import { FRAGMENT, VERTEX } from "./shader";

type Rect = { x: number; y: number; w: number; h: number };
export type Scene = {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  /** Um bloco por capítulo, com a pose que ele pede. */
  chapters: { el: HTMLElement; text: HTMLElement; pose: number }[];
  /** Áreas do HTML que a cena respeita: dimensões, soma, letra e capa. */
  regions: { rows: HTMLElement; sum: HTMLElement; sheet: HTMLElement; cover: HTMLElement };
};
export type Mix = { a: number[]; b: number[]; weight: number };

const SEG = 420;
const FILAMENTS = 21;
const LINKS = 130;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

function program(gl: WebGL2RenderingContext) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.bindAttribLocation(p, 0, "a_v");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const why = gl.getAttachedShaders(p)?.map((s) => gl.getShaderInfoLog(s)).join("\n") || gl.getProgramInfoLog(p);
    throw new Error(`Cena não compilou: ${why}`);
  }
  return p;
}

/** Desenha a cena e a mantém no passo da rolagem. Devolve os controles, ou null sem WebGL 2. */
export function createScene({ stage, canvas, chapters, regions }: Scene, mix: Mix, { still, onSlow }: { still: boolean; onSlow?: () => void }) {
  const ctx = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false });
  if (!ctx) return null;
  const gl = ctx;
  let u: Record<string, WebGLUniformLocation | null> = {};
  const U = (n: string) => (n in u ? u[n] : (u[n] = gl.getUniformLocation(prog, n)));
  let prog: WebGLProgram;
  const setup = () => {
    u = {};
    prog = program(gl);
    gl.useProgram(prog);
    const strip = new Float32Array((SEG + 1) * 4);
    for (let i = 0; i <= SEG; i++) strip.set([i / SEG, -1, i / SEG, 1], i * 4);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, strip, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
  };
  setup();

  let W = 1, H = 1, dpr = 1, limit = 2;
  let rect: Record<keyof typeof regions, Rect>;
  // mola das amplitudes: ao trocar um gênero, as cordas parecem beliscadas
  let calm = false;
  const goal = new Float32Array(20), now = new Float32Array(20), speed = new Float32Array(20);
  let weightGoal = mix.weight, weight = mix.weight;
  let phase = 0, spin = 0.5, at = -1, intro = still ? 1 : 0;
  let quiet = still, seen = true, raf = 0, last = 0, drawn = 0, slow = 0, count = 0, dead = false;

  const aim = (m: Mix) => {
    for (let i = 0; i < 10; i++) {
      goal[i] = m.a[i] / 100;
      goal[i + 10] = m.b[i] / 100;
    }
    weightGoal = m.weight;
  };
  aim(mix);

  function measure() {
    const s = stage.getBoundingClientRect();
    W = s.width;
    H = s.height;
    dpr = Math.min(devicePixelRatio || 1, limit);
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const of = (el: HTMLElement): Rect => {
      const r = el.getBoundingClientRect();
      return { x: r.left - s.left - W / 2, y: r.top - s.top - H / 2, w: r.width, h: r.height };
    };
    rect = { rows: of(regions.rows), sum: of(regions.sum), sheet: of(regions.sheet), cover: of(regions.cover) };
  }

  /** Posição contínua entre os capítulos: 1,5 é o meio da passagem do segundo para o terceiro. */
  function target() {
    let s = 0;
    for (let i = 0; i < chapters.length; i++) {
      const r = chapters[i].el.getBoundingClientRect();
      if (r.top > 0) break;
      const leave = chapters[i].text.offsetHeight; // a tela do capítulo
      s = i + (i < chapters.length - 1 ? clamp((leave - r.bottom) / leave) : 0);
    }
    return s;
  }

  type Box = [number, number, number, number];
  const box = (i: number): Box => {
    const t = chapters[i]?.text.firstElementChild;
    if (!t) return [0, 0, 0, 0];
    const s = stage.getBoundingClientRect(), r = t.getBoundingClientRect();
    return [r.left - s.left - W / 2 + r.width / 2, r.top - s.top - H / 2 + r.height / 2, r.width / 2, r.height / 2];
  };

  function draw() {
    const i = Math.min(Math.floor(at), chapters.length - 1);
    const next = Math.min(i + 1, chapters.length - 1);
    // a forma muda no miolo da passagem; nas pontas ela descansa
    const k = clamp((at - i - 0.06) / 0.88);
    const from = chapters[i].pose, to = chapters[next].pose;
    const near = (p: number) => (from === p ? 1 - clamp(k * 3.2) : 0) + (to === p && next !== i ? clamp(k * 3.2 - 2.2) : 0);
    stage.style.setProperty("--dimensoes", near(1).toFixed(3));
    stage.style.setProperty("--letra", near(3).toFixed(3));
    const gone = chapters.map((_, n) => clamp(Math.abs(at - n) * 2.6 - 0.14));
    chapters.forEach((c, n) => c.text.style.setProperty("--fora", gone[n].toFixed(3)));

    const wide = W >= 1024 || W > H * 1.3;
    const R = wide ? H * 0.205 : H * 0.15;
    const L = wide ? Math.max(W * 1.9, H * 2.6) : H * 1.75;
    const yaw = wide ? 0.62 : 0.5, tilt = wide ? -0.2 : -0.5;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const cover = from === 4 && next === i ? 1 : to === 4 ? clamp(k * 2.2 - 1.2) : from === 4 ? 1 - clamp(k * 2) : 0;
    if (cover > 0) {
      // fundo da capa: o mesmo da paleta Ultravioleta do estúdio
      const c = rect.cover, g = (1 - cover) * 0.12 * c.w;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(Math.round((c.x + W / 2 + g) * dpr), Math.round((H / 2 - c.y - c.h + g) * dpr), Math.round((c.w - 2 * g) * dpr), Math.round((c.h - 2 * g) * dpr));
      gl.clearColor(0.102 * cover, 0.043 * cover, 0.239 * cover, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.SCISSOR_TEST);
    }

    gl.uniform1i(U("u_from"), from);
    gl.uniform1i(U("u_to"), to);
    gl.uniform1f(U("u_k"), next === i ? 0 : k);
    gl.uniform1f(U("u_seg"), SEG);
    gl.uniform1f(U("u_phase"), phase);
    gl.uniform1f(U("u_spin"), spin + at * 1.1);
    gl.uniform1f(U("u_wa"), weight / 100);
    gl.uniform1f(U("u_D"), H * 1.7);
    gl.uniform1f(U("u_R"), R);
    gl.uniform1f(U("u_L"), L);
    gl.uniform1f(U("u_turns"), L / (R * (wide ? 4.5 : 4.3)));
    gl.uniform1f(U("u_px"), 1 / dpr);
    gl.uniform1f(U("u_intro"), intro);
    gl.uniform1f(U("u_clip"), cover);
    gl.uniform1f(U("u_top"), wide ? 18 : 62);
    gl.uniform2f(U("u_half"), W / 2, H / 2);
    gl.uniform2f(U("u_hc"), wide ? W * 0.14 : 0, wide ? -H * 0.15 : -H * 0.2);
    gl.uniformMatrix3fv(U("u_rot"), false, [ct * cy, st * cy, sy, -st, ct, 0, -ct * sy, -st * sy, cy]);
    gl.uniform1fv(U("u_a"), now.subarray(0, 10));
    gl.uniform1fv(U("u_b"), now.subarray(10, 20));
    for (const [n, r] of [["u_rows", rect.rows], ["u_sum", rect.sum], ["u_sheet", rect.sheet], ["u_cover", rect.cover]] as const) gl.uniform4f(U(n), r.x, r.y, r.w, r.h);
    // as linhas só se apagam atrás do texto enquanto há texto para ler
    gl.uniform2f(U("u_hush"), 1 - gone[i], 1 - gone[next]);
    gl.uniform4f(U("u_box0"), ...box(i));
    gl.uniform4f(U("u_box1"), ...(next === i ? ([0, 0, 0, 0] as Box) : box(next)));

    if (from === 0) {
      gl.uniform1i(U("u_kind"), 1);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, LINKS);
    }
    gl.uniform1i(U("u_kind"), 0);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, FILAMENTS);
  }

  function step(t: number) {
    raf = 0;
    if (dead) return;
    // em repouso o movimento é lento: 30 quadros por segundo bastam e poupam bateria
    if (!quiet && calm && t - drawn < 30 && Math.abs(target() - at) < 0.0005) return wake();
    drawn = t;
    const dt = last ? Math.min((t - last) / 1000, 0.05) : 0.016;
    // aparelho lento: menos pixels antes de menos quadros
    if (calm) slow = count = 0;
    else if (last && !quiet) {
      slow += t - last;
      if (++count === 45) {
        if (slow / count > 26 && dpr > 1) {
          limit = Math.max(1, dpr - 0.5);
          measure();
        } else if (slow / count > 70) onSlow?.(); // sem placa de vídeo: quadros parados, um por capítulo
        slow = count = 0;
      }
    }
    last = t;
    const goalAt = target();
    if (quiet) {
      at = Math.round(goalAt);
      now.set(goal);
      weight = weightGoal;
      intro = 1;
    } else {
      at = at < 0 ? goalAt : at + (goalAt - at) * (1 - Math.exp(-dt * 11));
      if (Math.abs(goalAt - at) < 0.0004) at = goalAt;
      for (let i = 0; i < 20; i++) {
        speed[i] += ((goal[i] - now[i]) * 70 - speed[i] * 6.5) * dt;
        now[i] += speed[i] * dt;
      }
      weight += (weightGoal - weight) * (1 - Math.exp(-dt * 14));
      intro += (1 - intro) * (1 - Math.exp(-dt * 3.4));
      calm = at === goalAt && intro > 0.99 && Math.abs(weightGoal - weight) < 0.05 && now.every((v, i) => Math.abs(goal[i] - v) < 0.002);
      phase += dt * 0.9;
      spin += dt * 0.07;
    }
    draw();
    if (!quiet && seen) wake();
  }
  const wake = () => {
    if (!raf && !dead && seen) raf = requestAnimationFrame(step);
  };

  const onScroll = () => quiet && wake();
  const onSize = () => {
    measure();
    wake();
  };
  const size = new ResizeObserver(onSize);
  size.observe(stage);
  const eye = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    last = 0;
    if (seen) wake();
    else if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  });
  eye.observe(stage);
  const lost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(raf);
    raf = 0;
    seen = false;
  };
  const back = () => {
    setup();
    seen = true;
    last = 0;
    wake();
  };
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", back);
  addEventListener("scroll", onScroll, { passive: true });
  measure();
  wake();

  return {
    mix(m: Mix) {
      aim(m);
      calm = false;
      wake();
    },
    /** Sem movimento próprio: a cena só muda quando a pessoa rola ou mexe nos controles. */
    still(v: boolean) {
      quiet = v;
      last = 0;
      wake();
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      size.disconnect();
      eye.disconnect();
      removeEventListener("scroll", onScroll);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", back);
    },
  };
}
