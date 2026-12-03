import { useEffect, useMemo, useReducer } from "react";
import {
  COLS,
  ROWS,
  createGame,
  getDelay,
  getStatusText,
  pointKey,
  reducer,
  type Direction,
  type GameState,
} from "./game";
import { readBestScore, writeBestScore } from "./storage";

function App() {
  const [state, dispatch] = useReducer(
    reducer,
    undefined,
    () => createGame(),
  );
  const [bestScore, setBestScore] = useReducer(
    (_: number, next: number) => next,
    0,
    readBestScore,
  );

  const delay = getDelay(state.score);
  const speed = Math.round((1000 / delay) * 10) / 10;

  const snakeSet = useMemo(() => new Set(state.snake.map(pointKey)), [state.snake]);
  const foodKey = pointKey(state.food);

  useEffect(() => {
    if (state.status !== "running") {
      return;
    }

    const timer = window.setInterval(() => {
      dispatch({ type: "tick" });
    }, delay);

    return () => window.clearInterval(timer);
  }, [delay, state.status]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Held keys auto-repeat; ignoring repeats avoids pause flicker and
      // accidentally queuing the same direction over and over.
      if (event.repeat) {
        return;
      }

      const key = event.key.toLowerCase();
      const directionMap: Record<string, Direction> = {
        arrowup: "up",
        w: "up",
        arrowdown: "down",
        s: "down",
        arrowleft: "left",
        a: "left",
        arrowright: "right",
        d: "right",
      };

      if (key === " " || key === "spacebar") {
        event.preventDefault();

        if (state.status === "idle" || state.status === "gameover") {
          dispatch({ type: "begin", direction: state.direction });
        } else {
          dispatch({ type: "togglePause" });
        }

        return;
      }

      if (key === "r") {
        event.preventDefault();
        dispatch({ type: "begin", direction: state.direction });
        return;
      }

      const nextDirection = directionMap[key];

      if (!nextDirection) {
        return;
      }

      event.preventDefault();

      if (state.status === "idle" || state.status === "gameover") {
        dispatch({ type: "begin", direction: nextDirection });
        return;
      }

      if (state.status === "paused") {
        dispatch({ type: "togglePause" });
      }

      dispatch({ type: "setDirection", direction: nextDirection });
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [state.direction, state.status]);

  // Auto-pause when the tab is hidden so the snake does not die while the
  // player is away. requestAnimationFrame/interval throttling would
  // otherwise make the game unfair.
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        dispatch({ type: "pause" });
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  useEffect(() => {
    if (state.score === 0) {
      return;
    }

    const best = readBestScore();

    if (state.score > best) {
      writeBestScore(state.score);
      setBestScore(state.score);
    }
  }, [state.score]);

  const bestDisplayed = Math.max(bestScore, state.score);

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(34,197,94,0.18),_transparent_40%),linear-gradient(180deg,_#07111a_0%,_#02070d_100%)] text-slate-100">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-8 px-4 py-6 md:px-6 lg:flex-row lg:items-center lg:gap-10 lg:px-8">
        <section className="flex w-full max-w-xl flex-col gap-6 lg:max-w-md">
          <div className="space-y-3">
            <p className="text-sm font-medium uppercase tracking-[0.4em] text-emerald-300/80">Classic Snake</p>
            <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">Grid movement, growing tail, and fast reflexes.</h1>
            <p className="max-w-prose text-sm leading-6 text-slate-300 sm:text-base">
              Eat food, avoid your own body, and choose whether walls wrap or end the run.
              Speed ramps up as the snake gets longer.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => dispatch({ type: "begin", direction: state.direction })}
              className="rounded-full bg-emerald-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-300 focus:ring-offset-2 focus:ring-offset-slate-950"
            >
              {state.status === "running" ? "Restart" : "Start"}
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: "togglePause" })}
              className="rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-emerald-300 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={state.status === "idle" || state.status === "gameover"}
            >
              {state.status === "paused" ? "Resume" : "Pause"}
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: "toggleWrap" })}
              className="rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-emerald-300 focus:ring-offset-2 focus:ring-offset-slate-950"
              aria-pressed={state.wrapWalls}
            >
              {state.wrapWalls ? "Wrap walls: On" : "Wrap walls: Off"}
            </button>
          </div>

          <div className="grid gap-4 text-sm text-slate-300 sm:grid-cols-3">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Score</p>
              <p className="mt-1 text-2xl font-semibold text-white" aria-live="polite" aria-label={`Score: ${state.score}`}>
                {state.score}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Best</p>
              <p className="mt-1 text-2xl font-semibold text-white" aria-label={`Best score: ${bestDisplayed}`}>
                {bestDisplayed}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Speed</p>
              <p className="mt-1 text-2xl font-semibold text-white">{speed} ticks/sec</p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-sm leading-6 text-slate-300 backdrop-blur-sm">
            <p className="font-medium text-white">Controls</p>
            <p className="mt-1">Arrow keys or WASD to move. Space to pause or resume. R restarts.</p>
            <p className="mt-2 text-emerald-300" role="status" aria-live="polite">
              {getStatusText(state)}
            </p>
          </div>
        </section>

        <section className="flex w-full justify-center lg:justify-end">
          <div className="w-full max-w-[42rem]">
            <div className="mb-3 flex items-center justify-between text-xs uppercase tracking-[0.28em] text-slate-500">
              <span>Board</span>
              <span>{state.wrapWalls ? "Wrap mode" : "Solid walls"}</span>
            </div>

            <div className="relative aspect-square rounded-[2rem] border border-white/10 bg-slate-950/90 p-3 shadow-[0_30px_80px_rgba(0,0,0,0.45)]">
              <div
                className="grid h-full w-full gap-[1px] rounded-[1.35rem] bg-emerald-500/10 p-[1px]"
                style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}
                role="img"
                aria-label={getBoardLabel(state)}
              >
                {Array.from({ length: ROWS * COLS }, (_, index) => {
                  const x = index % COLS;
                  const y = Math.floor(index / COLS);
                  const key = `${x},${y}`;
                  const isHead = state.snake[0]?.x === x && state.snake[0]?.y === y;
                  const isSnake = snakeSet.has(key);
                  const isFood = foodKey === key;

                  let cellClass = "bg-slate-950";

                  if (isSnake) {
                    cellClass = isHead
                      ? "bg-emerald-300 shadow-[inset_0_0_0_1px_rgba(16,185,129,0.85)]"
                      : "bg-emerald-500/80";
                  } else if (isFood) {
                    cellClass = "bg-rose-400 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16)]";
                  }

                  return <div key={key} className={`aspect-square rounded-[3px] transition-colors duration-150 ${cellClass}`} />;
                })}
              </div>

              {state.status !== "running" ? (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[2rem] bg-slate-950/35 backdrop-blur-[1px]">
                  <div className="rounded-full border border-white/10 bg-slate-950/75 px-5 py-3 text-sm font-medium text-white shadow-lg">
                    {state.status === "paused" ? "Paused" : state.status === "gameover" ? "Run ended" : "Ready to play"}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function getBoardLabel(state: GameState) {
  const head = state.snake[0];
  const position = head ? `column ${head.x + 1}, row ${head.y + 1}` : "unknown";
  const wallMode = state.wrapWalls ? "wrap around" : "solid";
  return `Snake board with ${wallMode} walls. Snake length ${state.snake.length}, head at ${position}. Food at column ${state.food.x + 1}, row ${state.food.y + 1}.`;
}

export default App;