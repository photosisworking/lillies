import { settings as s } from "../config/experience";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { gsap } from "gsap";
const { sin, cos, PI, random: r } = Math;
const vertex = `
attribute vec3 bud,scatter,tint;
attribute vec4 meta;
uniform float clock,scale,turn;
varying vec3 col;
varying float opacity;
#ifdef LABEL
attribute float phrase;
varying vec2 tex;
#endif
void main(){
 float joinTime=smoothstep(meta.x,meta.x+(meta.w>9.?0.8:2.8),clock);
 float open=smoothstep(meta.y,meta.y+6.,clock)*meta.z;
 vec3 p=mix(bud,position,open);
 p.y+=sin(open*3.14159)*.17*min(1.,length(position-bud));
 p.x+=.04*sin(turn+meta.y)*smoothstep(-2.,1.,p.y);
 p=mix(scatter,p,joinTime);
 p.x+=sin(turn+meta.w+joinTime*5.)*(1.-joinTime)*.55;
 vec4 v=modelViewMatrix*vec4(p,1.);
 col=tint;
 opacity=smoothstep(1.,7.,clock+meta.w*.28)*(.3+.7*joinTime);
 if(meta.w<0.)opacity*=open;
 if(meta.w>9.){
 v=modelViewMatrix*vec4(position+vec3(.04*sin(turn+meta.y)*smoothstep(-2.,1.,position.y),0.,0.),1.);
 opacity=smoothstep(meta.x,meta.x+.7,clock);
 }
 
 #ifdef LABEL
 tex=(vec2(mod(phrase,4.),52.-floor(phrase/4.))+uv)/vec2(4.,53.);
 v.xy+=(uv-.5)*vec2(1.,phrase>=208.?.115:.078)*mix(1.85,.31,joinTime);
 opacity*=mix(1.12,1.,smoothstep(-3.,-1.,v.z));
 #else
 gl_PointSize=clamp(scale*(1.1+min(6.,abs(meta.w))*.12)/max(.5,-v.z),1.,12.);
 opacity*=mix(.8,.34,smoothstep(-3.,-1.,v.z));
 #endif
 gl_Position=projectionMatrix*v;
}`;
const fragment = `
varying vec3 col; varying float opacity;
#ifdef LABEL
uniform sampler2D atlas;varying vec2 tex;
#endif
void main(){
#ifdef LABEL
float a=texture2D(atlas,tex).a;
#else
float a=1.-smoothstep(.08,.5,length(gl_PointCoord-.5));
#endif
gl_FragColor=vec4(col,opacity*a);
#include <colorspace_fragment>
}`;
export function garden(
  canvas: HTMLCanvasElement,
  words: string[],
  change: (v: boolean) => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(44, 1, 0.01, 80);
  const control = new OrbitControls(camera, canvas);
  control.enabled = false;
  control.enableDamping = true;
  control.enablePan = true;
  control.minDistance = 0.17;
  control.maxDistance = 50;
  control.zoomToCursor = true;
  const sheet = document.createElement("canvas");
  sheet.width = 2048;
  sheet.height = 2120;
  const ctx = sheet.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.font = "29px Georgia";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  words.forEach((w, i) => {
    const x = 256 + (i % 4) * 512,
      y = 20 + 40 * Math.floor(i / 4);
    ctx.font = i < 208 ? "28px Georgia" : "18px Georgia";
    if (i < 208) ctx.fillText(w, x, y, 504);
    else {
      const split = w.lastIndexOf(" ", Math.ceil(w.length / 2));
      ctx.fillText(w.slice(0, split), x, y - 9, 504);
      ctx.fillText(w.slice(split + 1), x, y + 9, 504);
    }
  });
  const atlas = new T.CanvasTexture(sheet);
  const uniforms = {
    clock: { value: 0 },
    scale: { value: 10 },
    turn: { value: 0 },
    atlas: { value: atlas },
  };
  const sets = [0, 1].map(() => ({
    position: [] as number[],
    scatter: [] as number[],
    bud: [] as number[],
    tint: [] as number[],
    meta: [] as number[],
    phrase: [] as number[],
  }));
  const small = Math.min(innerWidth, innerHeight) < 700;
  const centres: T.Vector3[] = [];
  const V = T.Vector3;
  let count = 0;
  for (const [
    i,
    [x, y, z, dx, dy, dz, size, onset, amount],
  ] of s.flowers.entries()) {
    const centre = new V(x, y, z),
      axis = new V(dx, dy, dz).normalize();
    centres.push(centre);
    const q = new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), axis);
    function local(a: number, b: number, d: number) {
      return new V(a, b, d).multiplyScalar(size).applyQuaternion(q).add(centre);
    }
    function point(
      pos: T.Vector3,
      bud: T.Vector3,
      color: string,
      time: number,
      kind = 0,
      delay = 0,
    ) {
      const o = sets[++count % s.textStride === 0 ? 1 : 0];
      o.position.push(...pos.toArray());
      o.bud.push(...bud.toArray());
      o.scatter.push(r() * 15 - 7.5, r() * 14 - 7, r() * 10 - 5);
      o.tint.push(...new T.Color(color).toArray());
      o.meta.push(
        time * 2,
        (onset + delay) * 2,
        amount,
        kind === 1 ? 10 + r() : kind === 2 ? -1 - r() : r() * 7,
      );
      o.phrase.push(
        i < 3
          ? Math.floor(r() * 200)
          : i === 3
            ? 200 + Math.floor(r() * 8)
            : 208 + Math.floor(r() * 4),
      );
    }
    const n = s.particleDensity * (small ? 1 : 1.52);
    const stem = new T.CatmullRomCurve3([
      new V(0.06 * (i - 2), -3.1, 0.07 * sin(i)),
      new V(x * 0.24, -2.12, z * 0.28),
      new V(x * 0.72, -1.01, z * 0.83),
      centre.clone().addScaledVector(axis, -0.38),
      centre,
    ]);
    const ring = stem.computeFrenetFrames(120, false);
    for (let j = 0; j < n * 1900; j++) {
      const u = r(),
        a = r() * 2 * PI,
        k = Math.round(u * 120),
        w = 0.033 + 0.07 * u ** 22;
      const p = stem
        .getPointAt(u)
        .addScaledVector(ring.normals[k], w * cos(a))
        .addScaledVector(ring.binormals[k], w * sin(a));
      point(
        p,
        p,
        cos(a) > 0.35 ? "#a3ebb9" : "#438b68",
        4.5 + u * 4 + 0.05 * i,
        1,
      );
    }
    for (let k = 0; k < 2; k++) {
      const t = 0.2 + 0.19 * k + 0.018 * i,
        start = stem.getPointAt(t),
        a = 2.4 * i + PI * k;
      for (let j = 0; j < 880 * n; j++) {
        let u = r(),
          v = 2 * r() - 1,
          w = sin(PI * u),
          lat = v * 0.19 * w,
          L = 1.55 * u;
        const p = start
          .clone()
          .add(
            new V(
              L * cos(a) - lat * sin(a),
              0.97 * u + 0.4 * w + lat * (u - 0.5) + 0.06 * v * v * w,
              L * sin(a) + lat * cos(a),
            ),
          );
        point(
          p,
          p,
          Math.abs(v) < 0.07 ? "#c7ffce" : v > 0 ? "#4b9875" : "#7ec297",
          6.6 + 1.5 * k + 2.4 * u,
          1,
        );
      }
    }
    for (let k = 0; k < 6; k++) {
      const a = (k * PI) / 3 + 0.22 + i * 0.71;
      const radial = (R: number, H: number, W: number) =>
        local(R * cos(a) - W * sin(a), H, R * sin(a) + W * cos(a));
      for (let j = 0; j < 1650 * n; j++) {
        const u = r(),
          v = j % 15 ? 2 * r() - 1 : j % 30 ? 1 : -1,
          edge = Math.abs(v),
          w = sin(PI * u) ** 0.82;
        const R = 0.04 + 1.49 * u - 0.19 * sin(PI * u * 2),
          W = v * w * (k % 2 ? 0.43 : 0.52);
        const side = j % 2 ? 1 : -1,
          h =
            0.82 * sin(u * 2.82) -
            0.14 * u ** 7 +
            0.18 * v * v * w +
            0.04 * sin(20 * u + k) * v ** 4 +
            0.027 * w * side +
            0.08 * (k % 2) * u;
        const b = radial(
          0.045 + 0.37 * w + 0.015 * side * w,
          1.54 * u,
          W * 0.51,
        );
        const col =
          edge > 0.85 || u > 0.93
            ? "#fff0f6"
            : edge < 0.045
              ? "#ffc3ce"
              : edge < 0.39
                ? "#ff407c"
                : edge < 0.64
                  ? "#ff76a7"
                  : "#ffbcd6";
        point(
          radial(R, h, W),
          b,
          col,
          8.45 + u * 1.65 + 0.42 * i + 0.24 * r(),
          0,
          0.37 * (k % 2) + 0.12 * r(),
        );
      }
      for (let j = 0; j < 156 * n; j++) {
        const tip = j > 115 * n,
          u = tip ? 1 : r();
        point(
          radial(
            0.36 * u * u + 0.02 * r(),
            1.04 * u + 0.04 * r(),
            (r() - 0.5) * (tip ? 0.17 : 0.018),
          ),
          radial(0.04 * u, 0.96 * u, 0),
          tip ? "#ffa83c" : "#fff8bd",
          10,
          2,
        );
      }
    }
    for (let j = 0; j < 280; j++) {
      const u = r(),
        a = r() * 2 * PI,
        w = u > 0.94 ? 0.059 : 0.02;
      const p = local(w * cos(a), 1.21 * u, w * sin(a));
      point(p, p, "#fff0b0", 10, 2);
    }
  }
  sets.forEach((data, index) => {
    const geo = new T.BufferGeometry();
    for (const [key, arr] of Object.entries(data)) {
      if (!index && key === "phrase") continue;
      const values = index ? arr.flatMap((n) => [n, n, n, n]) : arr;
      let array = values;
      if (index && key !== "phrase") {
        const n = key === "meta" ? 4 : 3;
        array = [];
        for (let j = 0; j < arr.length; j += n)
          for (let l = 0; l < 4; l++) array.push(...arr.slice(j, j + n));
      }
      geo.setAttribute(
        key,
        new T.Float32BufferAttribute(
          array,
          key === "meta" ? 4 : key === "phrase" ? 1 : 3,
        ),
      );
    }
    if (index) {
      const ids: number[] = [],
        uv: number[] = [];
      data.phrase.forEach((_, i) => {
        let j = i * 4;
        ids.push(j, j + 1, j + 2, j, j + 2, j + 3);
        uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      });
      geo.setIndex(ids);
      geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    }
    const mat = new T.ShaderMaterial({
      uniforms,
      vertexShader: vertex,
      fragmentShader: fragment,
      defines: index ? { LABEL: 1 } : {},
      transparent: true,
      depthWrite: false,
    });
    const obj = index ? new T.Mesh(geo, mat) : new T.Points(geo, mat);
    obj.frustumCulled = false;
    scene.add(obj);
  });
  let slow = 0,
    explore = false,
    finished = false,
    last = 0,
    prevTap = 0,
    down = 0,
    px = 0,
    py = 0;
  let travel: gsap.core.Tween | undefined;
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.65 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    uniforms.scale.value = h * renderer.getPixelRatio() * 0.024;
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const fit = () => Math.max(9.4, 8.32 / camera.aspect);
  function move(to: T.Vector3, eye: T.Vector3) {
    travel?.kill();
    const from = control.target.clone(),
      old = camera.position.clone(),
      step = { t: 0 };
    travel = gsap.to(step, {
      t: 1,
      duration: 0.55,
      ease: "power2.out",
      onUpdate() {
        control.target.lerpVectors(from, to, step.t);
        camera.position.lerpVectors(old, eye, step.t);
        control.update();
      },
    });
  }
  function enter() {
    if (!finished) return;
    travel?.kill();
    if (!explore) {
      explore = true;
      change(true);
      control.enabled = true;
      control.target.set(0, 0, 0);
      camera.position.set(0, 0, fit());
      control.update();
    }
  }
  function reset() {
    enter();
    move(new V(), new V(0, 0, fit()));
  }
  function leave() {
    travel?.kill();
    explore = false;
    control.enabled = false;
    change(false);
  }
  function focus(x: number, y: number) {
    const ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        (x * 2) / canvas.clientWidth - 1,
        1 - (y * 2) / canvas.clientHeight,
      ),
      camera,
    );
    const hits = centres
      .filter((p) => ray.ray.distanceToPoint(p) < 1.28)
      .sort(
        (a, b) => a.distanceTo(camera.position) - b.distanceTo(camera.position),
      );
    if (!hits.length) return reset();
    const target = hits[0],
      direction = camera.position.clone().sub(control.target).normalize();
    move(
      target,
      target
        .clone()
        .addScaledVector(direction, Math.max(3.8, 3.15 / camera.aspect)),
    );
  }
  let pointers = 0,
    multi = false;
  canvas.onpointerdown = (e) => {
    if (!finished) return;
    enter();
    multi = ++pointers > 1;
    down = performance.now();
    px = e.clientX;
    py = e.clientY;
  };
  canvas.onpointerup = (e) => {
    pointers = Math.max(0, pointers - 1);
    if (
      !finished ||
      multi ||
      performance.now() - down > 350 ||
      Math.hypot(px - e.clientX, py - e.clientY) > 10
    )
      return;
    const now = performance.now();
    if (now - prevTap < 360) {
      focus(px, py);
      prevTap = 0;
    } else prevTap = now;
  };
  canvas.onpointercancel = () => {
    pointers = 0;
    multi = true;
  };
  canvas.addEventListener("wheel", enter, { capture: true });
  canvas.oncontextmenu = (e) => e.preventDefault();
  const key = (e: KeyboardEvent) => {
    if (e.key === "Escape") leave();
  };
  window.addEventListener("keydown", key);
  return {
    reset,
    leave,
    enter,
    render(t: number, now: number) {
      finished = t >= 60;
      if (!finished && explore) leave();
      if (!explore) {
        const reveal = gsap.parseEase("sine.inOut")(
          Math.min(1, Math.max(0, (t - 44) / 10)),
        );
        const wide = camera.aspect >= 1,
          hasPhoto = s.showPhotoOnMobile || !small;
        const distance = Math.max(
          fit(),
          (wide ? 10.4 : hasPhoto ? 18.2 : 11) * reveal,
        );
        const target = new V(
          wide && hasPhoto ? -0.16 * distance * camera.aspect * reveal : 0,
          (wide ? -0.06 : hasPhoto ? 0.045 : -0.065) * distance * reveal,
          0,
        );
        camera.position
          .copy(target)
          .add(new V(0.86 * sin(t * 0.12) * (1 - reveal), 0.32, distance));
        camera.lookAt(target);
        control.target.copy(target);
      } else {
        control.target.clampLength(0, 4);
        control.update();
      }
      uniforms.clock.value = t;
      uniforms.turn.value = now * 0.00068;
      if (now - last > 16) {
        if (now - last > 43 && now - last < 250) slow++;
        else slow = Math.max(0, slow - 1);
        if (slow > 35 && renderer.getPixelRatio() > 1) {
          renderer.setPixelRatio(Math.max(1, renderer.getPixelRatio() - 0.25));
          uniforms.scale.value =
            canvas.clientHeight * renderer.getPixelRatio() * 0.024;
          slow = 0;
        }
        renderer.render(scene, camera);
        last = now;
      }
    },
    dispose() {
      travel?.kill();
      observer.disconnect();
      window.removeEventListener("keydown", key);
      canvas.removeEventListener("wheel", enter, true);
      control.dispose();
      atlas.dispose();
      scene.children.forEach((o) => {
        if (o instanceof T.Mesh || o instanceof T.Points) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      renderer.dispose();
    },
  };
}
