import { useEffect, useMemo, useReducer } from "react";

type Direction = "up" | "down" | "left" | "right";
type Status = "idle" | "running" | "paused" | "gameover";
type EndReason = "wall" | "self" | "win" | null;

type Point = {
  x: number;
  y: number;
};

type GameState = {
  snake: Point[];
  food: Point;
  direction: Direction;
  score: number;
  status: Status;
  wrapWalls: boolean;
  endReason: EndReason;
};

type Action =
  | { type: "begin"; direction?: Direction }
  | { type: "toggleWrap" }
  | { type: "setDirection"; direction: Direction }
  | { type: "tick" }
  | { type: "togglePause" };

const ROWS = 20;
const COLS = 20;
const INITIAL_DIRECTION: Direction = "right";
const INITIAL_DELAY = 170;
const MIN_DELAY = 70;
const DELAY_STEP = 7;

function isOpposite(a: Direction, b: Direction) {
  return (
    (a === "up" && b === "down") ||
    (a === "down" && b === "up") ||
    (a === "left" && b === "right") ||
    (a === "right" && b === "left")
  );
}

function step(point: Point, direction: Direction) {
  switch (direction) {
    case "up":
      return { x: point.x, y: point.y - 1 };
    case "down":
      return { x: point.x, y: point.y + 1 };
    case "left":
      return { x: point.x - 1, y: point.y };
    case "right":
      return { x: point.x + 1, y: point.y };
  }
}

function pointKey(point: Point) {
  return `${point.x},${point.y}`;
}

function createSnake(direction: Direction) {
  const head = { x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) };

  switch (direction) {
    case "up":
      return [head, { x: head.x, y: head.y + 1 }, { x: head.x, y: head.y + 2 }];
    case "down":
      return [head, { x: head.x, y: head.y - 1 }, { x: head.x, y: head.y - 2 }];
    case "left":
      return [head, { x: head.x + 1, y: head.y }, { x: head.x + 2, y: head.y }];
    case "right":
      return [head, { x: head.x - 1, y: head.y }, { x: head.x - 2, y: head.y }];
  }
}

function randomFood(snake: Point[]) {
  const occupied = new Set(snake.map(pointKey));
  const available: Point[] = [];

  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const cell = { x, y };
      if (!occupied.has(pointKey(cell))) {
        available.push(cell);
      }
    }
  }

  if (available.length === 0) {
    return null;
  }

  return available[Math.floor(Math.random() * available.length)];
}

function readBestScore() {
  try {
    const stored = window.localStorage.getItem("snake-best-score");
    return stored ? Number(stored) : 0;
  } catch {
    return 0;
  }
}

function writeBestScore(score: number) {
  try {
    window.localStorage.setItem("snake-best-score", String(score));
  } catch {
    // Ignore storage failures and keep the game playable.
  }
}

function createGame(direction: Direction = INITIAL_DIRECTION): GameState {
  const snake = createSnake(direction);

  return {
    snake,
    food: randomFood(snake) ?? { x: 0, y: 0 },
    direction,
    score: 0,
    status: "idle",
    wrapWalls: true,
    endReason: null,
  };
}

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "begin": {
      const nextDirection = action.direction ?? INITIAL_DIRECTION;
      const next = createGame(nextDirection);

      return {
        ...next,
        wrapWalls: state.wrapWalls,
        status: "running",
      };
    }
    case "toggleWrap":
      return {
        ...state,
        wrapWalls: !state.wrapWalls,
      };
    case "setDirection":
      if (isOpposite(state.direction, action.direction)) {
        return state;
      }

      return {
        ...state,
        direction: action.direction,
      };
    case "togglePause":
      if (state.status === "running") {
        return { ...state, status: "paused" };
      }

      if (state.status === "paused") {
        return { ...state, status: "running" };
      }

      return state;
    case "tick": {
      if (state.status !== "running") {
        return state;
      }

      const head = state.snake[0];
      let nextHead = step(head, state.direction);

      if (state.wrapWalls) {
        nextHead = {
          x: (nextHead.x + COLS) % COLS,
          y: (nextHead.y + ROWS) % ROWS,
        };
      } else if (
        nextHead.x < 0 ||
        nextHead.x >= COLS ||
        nextHead.y < 0 ||
        nextHead.y >= ROWS
      ) {
        return { ...state, status: "gameover", endReason: "wall" };
      }

      const willEat = nextHead.x === state.food.x && nextHead.y === state.food.y;
      const bodyToCheck = willEat ? state.snake : state.snake.slice(0, -1);

      if (bodyToCheck.some((segment) => segment.x === nextHead.x && segment.y === nextHead.y)) {
        return { ...state, status: "gameover", endReason: "self" };
      }

      const nextSnake = willEat
        ? [nextHead, ...state.snake]
        : [nextHead, ...state.snake.slice(0, -1)];

      const nextFood = willEat ? randomFood(nextSnake) : state.food;

      if (!nextFood) {
        return {
          ...state,
          snake: nextSnake,
          score: state.score + 1,
          status: "gameover",
          endReason: "win",
        };
      }

      return {
        ...state,
        snake: nextSnake,
        food: nextFood,
        score: willEat ? state.score + 1 : state.score,
      };
    }
    default:
      return state;
  }
}

function getDelay(score: number) {
  return Math.max(MIN_DELAY, INITIAL_DELAY - score * DELAY_STEP);
}

function getStatusText(state: GameState) {
  if (state.status === "idle") {
    return "Press Start or any arrow key to begin.";
  }

  if (state.status === "paused") {
    return "Paused. Press Space to resume.";
  }

  if (state.status === "gameover") {
    switch (state.endReason) {
      case "wall":
        return "Game over. You hit the wall.";
      case "self":
        return "Game over. You bit your tail.";
      case "win":
        return "You filled the board. Nice run.";
      default:
        return "Game over.";
    }
  }

  return "Collect food and keep the snake alive.";
}

function App() {
  const [state, dispatch] = useReducer(reducer, undefined, () => createGame());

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

  useEffect(() => {
    if (state.score === 0) {
      return;
    }

    const best = readBestScore();

    if (state.score > best) {
      writeBestScore(state.score);
    }
  }, [state.score]);

  const bestScore = useMemo(() => {
    return readBestScore();
  }, []);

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
            >
              {state.wrapWalls ? "Wrap walls: On" : "Wrap walls: Off"}
            </button>
          </div>

          <div className="grid gap-4 text-sm text-slate-300 sm:grid-cols-3">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Score</p>
              <p className="mt-1 text-2xl font-semibold text-white">{state.score}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Best</p>
              <p className="mt-1 text-2xl font-semibold text-white">{Math.max(bestScore, state.score)}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Speed</p>
              <p className="mt-1 text-2xl font-semibold text-white">{speed} ticks/sec</p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-sm leading-6 text-slate-300 backdrop-blur-sm">
            <p className="font-medium text-white">Controls</p>
            <p className="mt-1">Arrow keys or WASD to move. Space to pause or resume. R restarts.</p>
            <p className="mt-2 text-emerald-300">{getStatusText(state)}</p>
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

export default App;
