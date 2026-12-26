"use client";
import { useEffect, useRef, useState } from "react";
import { settings as s } from "../config/experience";
export default function Page() {
  const [phase, set] = useState("checking"),
    [pin, type] = useState(""),
    [msg, say] = useState(""),
    [mute, toggle] = useState(false);
  const [explore, change] = useState(false);
  const controls = useRef<
    ReturnType<typeof import("./garden").garden> | undefined
  >(undefined);
  const canvas = useRef<HTMLCanvasElement>(null),
    audio = useRef<HTMLAudioElement>(null),
    frame = useRef<HTMLDivElement>(null),
    stop = useRef(() => {}),
    play = useRef(() => {});
  useEffect(() => {
    let alive = true;
    async function check() {
      const res = await fetch("/api/session").catch(() => null);
      if (!alive) return;
      if (res?.ok) {
        if (!canvas.current) set("loading");
      } else {
        stop.current();
        set(res?.status === 410 ? "blank" : "locked");
      }
    }
    check();
    const id = setInterval(check, 30000);
    return () => {
      alive = false;
      clearInterval(id);
      stop.current();
    };
  }, []);
  async function unlock(e: React.FormEvent) {
    e.preventDefault();
    say("Checking…");
    const res = await fetch("/api/unlock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    }).catch(() => null);
    if (res?.ok) {
      set("loading");
      say("");
    } else if (res?.status === 410) set("blank");
    else {
      say(
        res?.status === 401
          ? s.error
          : res?.status === 429
            ? "Try again in ten minutes."
            : "Unable to unlock. Check server settings.",
      );
      navigator.vibrate?.(35);
    }
    type("");
  }
  useEffect(() => {
    if (phase !== "loading") return;
    const el = canvas.current!,
      a = audio.current!,
      root = frame.current!;
    let active = true;
    async function init() {
      const [lib, words, music] = await Promise.all([
        import("./garden"),
        fetch("/api/messages").then((r) => r.json()),
        s.audioEnabled
          ? fetch("/api/audio", { headers: { Range: "bytes=0-1" } }).catch(
              () => null,
            )
          : null,
      ]);
      if (!active) return;
      const sound = !!music?.ok;
      if (sound) {
        a.src = "/api/audio";
        a.preload = "auto";
      }
      let g: ReturnType<typeof lib.garden> | undefined;
      try {
        controls.current = g = lib.garden(el, words, change);
      } catch {
        root.classList.add("fallback");
      }
      let id = 0,
        t = 0,
        last = 0,
        done = false,
        running = false;
      function draw(now: number) {
        if (!active) return;
        if (!document.hidden && running) {
          if (!done && t < s.animationDuration) {
            if (sound && !a.paused && !a.error)
              t = Math.max(0, a.currentTime - s.audioStartTime);
            else t += Math.max(0, now - last) / 1000;
          }
          const p = Math.min(60, (t * 60) / s.animationDuration);
          g?.render(p, now);
          root.style.setProperty(
            "--reveal",
            String(Math.max(0, Math.min(1, (p - 49) / 6))),
          );
          root.style.setProperty(
            "--pull",
            String(Math.max(0, Math.min(1, (p - 44) / 9))),
          );
          if (sound && !done)
            a.volume =
              s.volume *
              Math.max(
                0,
                Math.min(
                  1,
                  t / s.fadeInDuration,
                  (s.animationDuration - t) / s.fadeOutDuration,
                ),
              );
          root.style.setProperty(
            "--note",
            String(Math.max(0, Math.min(1, (p - 55) / 5))),
          );
          if (p >= 60 && !done) {
            done = true;
            a.pause();
            set("done");
          }
        }
        last = now;
        id = requestAnimationFrame(draw);
      }
      function visibility() {
        last = performance.now();
        if (document.hidden) a.pause();
        else if (sound && running && !done && !a.ended)
          a.play().catch(() => {});
      }
      document.addEventListener("visibilitychange", visibility);
      play.current = () => {
        cancelAnimationFrame(id);
        root.style.setProperty("--note", "0");
        root.style.setProperty("--reveal", "0");
        root.style.setProperty("--pull", "0");
        controls.current?.leave();
        t = matchMedia("(prefers-reduced-motion: reduce)").matches
          ? s.animationDuration
          : 0;
        last = performance.now();
        running = true;
        done = false;
        set("playing");
        if (sound) {
          a.currentTime = s.audioStartTime;
          a.volume = 0;
          a.play().catch(() => {});
        }
        id = requestAnimationFrame(draw);
      };
      stop.current = () => {
        active = false;
        cancelAnimationFrame(id);
        a.pause();
        g?.dispose();
        document.removeEventListener("visibilitychange", visibility);
      };
      set("ready");
    }
    init().catch(() => say("Could not load. Refresh to retry."));
  }, [phase]);
  if (phase === "blank" || phase === "checking") return null;
  return (
    <main
      ref={frame}
      className={
        (explore ? "exploring " : "") + (s.showPhotoOnMobile ? "" : "noMobile")
      }
    >
      <div className="dust" />
      {phase === "locked" ? (
        <form onSubmit={unlock}>
          <div className="ornament">✧</div>
          <h1>
            {s.projectName} <span>♡</span>
          </h1>
          <p>Hint: {s.hint}</p>
          <label>
            {[0, 1, 2, 3].map((i) => (
              <b key={i}>{pin.length > i ? "●" : "○"}</b>
            ))}
            <input
              type="password"
              aria-label="Four digit PIN"
              autoComplete="off"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => {
                type(e.target.value.replace(/\D/g, ""));
                say("");
              }}
            />
          </label>
          <button disabled={pin.length !== 4}>Unlock ♡</button>
          <p role="status">{msg}</p>
        </form>
      ) : (
        <>
          {!(explore && s.hidePhotoDuringExploration) && (
            <img className="portrait" src="/api/portrait" alt="" />
          )}
          <canvas ref={canvas} aria-label="Five lilies made of messages" />
          <div className="still">⚘ ⚘ ⚘</div>
          <audio ref={audio} muted={mute} />
          {phase === "loading" && <p>{msg || "One moment ♡"}</p>}
          {phase === "ready" && (
            <div className="intro">
              <h1>{s.projectName}</h1>
              <p>A little something for you.</p>
              <button className="begin" onClick={() => play.current()}>
                {s.button}
              </button>
            </div>
          )}
          {(phase === "playing" || phase === "done") &&
            audio.current?.getAttribute("src") && (
              <button
                className="mute"
                onClick={() => toggle(!mute)}
                aria-label={mute ? "Unmute" : "Mute"}
              >
                {mute ? "♩ ×" : "♫"}
              </button>
            )}
          {!explore && (
            <footer>
              {s.note.map((line) => (
                <div key={line}>{line}</div>
              ))}
              <em>{s.signature}</em>
            </footer>
          )}
          {phase === "done" && (
            <nav>
              {explore ? (
                <>
                  <button onClick={() => controls.current?.leave()}>
                    ← Return
                  </button>
                  <button onClick={() => controls.current?.reset()}>
                    Reset view
                  </button>
                </>
              ) : (
                <button onClick={() => controls.current?.enter()}>
                  Explore flowers
                </button>
              )}
              <button aria-label="Replay" onClick={() => play.current()}>
                ↻
              </button>
            </nav>
          )}
        </>
      )}
    </main>
  );
}
