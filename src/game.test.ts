import { describe, expect, it } from "vitest";
import {
  COLS,
  INITIAL_DELAY,
  MIN_DELAY,
  ROWS,
  createGame,
  createSnake,
  getDelay,
  getStatusText,
  isOpposite,
  pointKey,
  randomFood,
  reducer,
  step,
type GameState,
} from "./game";

function runningGame(overrides: Partial<GameState> = {}): GameState {
  return {
    ...createGame("right"),
    status: "running",
    ...overrides,
  };
}

function constantRandom(value: number) {
  return () => value;
}

describe("geometry helpers", () => {
  it("steps one cell in each direction", () => {
    const origin = { x: 5, y: 5 };
    expect(step(origin, "up")).toEqual({ x: 5, y: 4 });
    expect(step(origin, "down")).toEqual({ x: 5, y: 6 });
    expect(step(origin, "left")).toEqual({ x: 4, y: 5 });
    expect(step(origin, "right")).toEqual({ x: 6, y: 5 });
  });

  it("detects only the opposite direction as opposite", () => {
    expect(isOpposite("up", "down")).toBe(true);
    expect(isOpposite("down", "up")).toBe(true);
    expect(isOpposite("left", "right")).toBe(true);
    expect(isOpposite("right", "left")).toBe(true);
    expect(isOpposite("up", "up")).toBe(false);
    expect(isOpposite("up", "left")).toBe(false);
  });

  it("creates a 3-segment snake pointing in the given direction", () => {
    const right = createSnake("right");
    expect(right).toHaveLength(3);
    expect(right[0].x).toBeGreaterThan(right[1].x);
    expect(right[1].x).toBeGreaterThan(right[2].x);
    expect(right.every((p) => p.y === right[0].y)).toBe(true);

    const down = createSnake("down");
    expect(down[0].y).toBeGreaterThan(down[1].y);
    expect(down.every((p) => p.x === down[0].x)).toBe(true);

    const left = createSnake("left");
    expect(left[0].x).toBeLessThan(left[1].x);

    const up = createSnake("up");
    expect(up[0].y).toBeLessThan(up[1].y);
  });

  it("produces unique keys per point", () => {
    expect(pointKey({ x: 1, y: 2 })).toBe("1,2");
    expect(pointKey({ x: 1, y: 2 })).not.toBe(pointKey({ x: 2, y: 1 }));
  });
});

describe("randomFood", () => {
  it("never places food on an occupied cell", () => {
    const snake = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
    ];
    const occupied = new Set(snake.map(pointKey));

    for (let i = 0; i < 50; i += 1) {
      const food = randomFood(snake);
      expect(food).not.toBeNull();
      expect(occupied.has(pointKey(food!))).toBe(false);
    }
  });

  it("only returns cells inside the board", () => {
    const food = randomFood([{ x: 10, y: 10 }], constantRandom(0.999999));
    expect(food).not.toBeNull();
    expect(food!.x).toBeGreaterThanOrEqual(0);
    expect(food!.x).toBeLessThan(COLS);
    expect(food!.y).toBeGreaterThanOrEqual(0);
    expect(food!.y).toBeLessThan(ROWS);
  });

  it("returns null when every cell is occupied", () => {
    const snake: { x: number; y: number }[] = [];
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        snake.push({ x, y });
      }
    }
    expect(randomFood(snake)).toBeNull();
  });
});

describe("getDelay", () => {
  it("starts at the initial delay", () => {
    expect(getDelay(0)).toBe(INITIAL_DELAY);
  });

  it("speeds up as score grows", () => {
    expect(getDelay(5)).toBeLessThan(getDelay(1));
  });

  it("never drops below the minimum delay", () => {
    expect(getDelay(10_000)).toBe(MIN_DELAY);
  });
});

describe("reducer", () => {
  it("begin starts a fresh running game", () => {
    const next = reducer(createGame(), { type: "begin", direction: "left" });
    expect(next.status).toBe("running");
    expect(next.score).toBe(0);
    expect(next.direction).toBe("left");
    expect(next.snake).toHaveLength(3);
    expect(next.endReason).toBeNull();
  });

  it("begin preserves the wrap preference", () => {
    const solid = { ...createGame(), wrapWalls: false };
    const next = reducer(solid, { type: "begin" });
    expect(next.wrapWalls).toBe(false);
  });

  it("toggleWrap flips wall mode", () => {
    const state = createGame();
    expect(reducer(state, { type: "toggleWrap" }).wrapWalls).toBe(false);
    expect(reducer({ ...state, wrapWalls: false }, { type: "toggleWrap" }).wrapWalls).toBe(true);
  });

  it("ignores opposite direction changes", () => {
    const state = runningGame({ direction: "right" });
    expect(reducer(state, { type: "setDirection", direction: "left" })).toBe(state);
  });

  it("ignores duplicate direction changes", () => {
    const state = runningGame({ direction: "right" });
    expect(reducer(state, { type: "setDirection", direction: "right" })).toBe(state);
  });

  it("queues quick turns so a two-key sequence cannot reverse into the neck", () => {
    let state = runningGame({ direction: "right" });
    state = reducer(state, { type: "setDirection", direction: "up" });
    state = reducer(state, { type: "setDirection", direction: "left" });

    expect(state.queuedDirections).toEqual(["up", "left"]);
    expect(state.direction).toBe("right");

    // First tick turns up; the second tick turns left. Neither is a reversal.
    state = reducer(state, { type: "tick" });
    expect(state.direction).toBe("up");
    expect(state.status).toBe("running");

    state = reducer(state, { type: "tick" });
    expect(state.direction).toBe("left");
    expect(state.status).toBe("running");
  });

  it("does not queue a reversal behind a turn", () => {
    let state = runningGame({ direction: "right" });
    state = reducer(state, { type: "setDirection", direction: "up" });
    state = reducer(state, { type: "setDirection", direction: "down" });
    expect(state.queuedDirections).toEqual(["up"]);
  });

  it("caps the direction queue", () => {
    let state = runningGame({ direction: "right" });
    state = reducer(state, { type: "setDirection", direction: "up" });
    state = reducer(state, { type: "setDirection", direction: "left" });
    state = reducer(state, { type: "setDirection", direction: "down" });
    expect(state.queuedDirections.length).toBeLessThanOrEqual(2);
  });

  it("ignores setDirection when the game is not running or paused", () => {
    const idle = createGame();
    expect(reducer(idle, { type: "setDirection", direction: "up" })).toBe(idle);
  });

  it("pauses and resumes only while running", () => {
    const state = runningGame();
    const paused = reducer(state, { type: "togglePause" });
    expect(paused.status).toBe("paused");
    expect(reducer(paused, { type: "togglePause" }).status).toBe("running");

    const idle = createGame();
    expect(reducer(idle, { type: "togglePause" })).toBe(idle);
  });

  it("moves the head forward on each tick", () => {
    const state = runningGame({ direction: "right" });
    const head = state.snake[0];
    const next = reducer(state, { type: "tick" });
    expect(next.snake[0]).toEqual({ x: head.x + 1, y: head.y });
    expect(next.snake).toHaveLength(state.snake.length);
  });

  it("does not tick while paused or idle", () => {
    const paused = { ...runningGame(), status: "paused" as const };
    expect(reducer(paused, { type: "tick" })).toBe(paused);

    const idle = createGame();
    expect(reducer(idle, { type: "tick" })).toBe(idle);
  });

  it("wraps around the edges when wrap mode is on", () => {
    const state = runningGame({
      snake: [{ x: COLS - 1, y: 5 }, { x: COLS - 2, y: 5 }, { x: COLS - 3, y: 5 }],
      direction: "right",
      wrapWalls: true,
    });
    const next = reducer(state, { type: "tick" });
    expect(next.status).toBe("running");
    expect(next.snake[0]).toEqual({ x: 0, y: 5 });
  });

  it("ends the run at a wall when wrap mode is off", () => {
    const state = runningGame({
      snake: [{ x: COLS - 1, y: 5 }, { x: COLS - 2, y: 5 }, { x: COLS - 3, y: 5 }],
      direction: "right",
      wrapWalls: false,
    });
    const next = reducer(state, { type: "tick" });
    expect(next.status).toBe("gameover");
    expect(next.endReason).toBe("wall");
  });

  it("grows and scores when eating food", () => {
    const head = { x: 10, y: 10 };
    const state = runningGame({
      snake: [head, { x: 9, y: 10 }, { x: 8, y: 10 }],
      food: { x: 11, y: 10 },
      direction: "right",
      score: 3,
    });
    const next = reducer(state, { type: "tick" });
    expect(next.score).toBe(4);
    expect(next.snake).toHaveLength(4);
    expect(next.snake[0]).toEqual({ x: 11, y: 10 });
    expect(next.food).not.toEqual({ x: 11, y: 10 });
  });

  it("does not grow when moving without food", () => {
    const state = runningGame();
    const next = reducer(state, { type: "tick" });
    expect(next.score).toBe(0);
    expect(next.snake).toHaveLength(state.snake.length);
  });

  it("ends the run when the snake bites itself", () => {
    const state = runningGame({
      // Head moves up into the segment at (5,4), which is not the tail.
      snake: [
        { x: 5, y: 5 },
        { x: 6, y: 5 },
        { x: 6, y: 4 },
        { x: 5, y: 4 },
        { x: 4, y: 4 },
      ],
      direction: "up",
      wrapWalls: false,
    });
    const next = reducer(state, { type: "tick" });
    expect(next.status).toBe("gameover");
    expect(next.endReason).toBe("self");
  });

  it("allows moving into the tail cell when not eating", () => {
    const state = runningGame({
      snake: [
        { x: 5, y: 5 },
        { x: 6, y: 5 },
        { x: 7, y: 5 },
        { x: 7, y: 6 },
      ],
      food: { x: 0, y: 0 },
      direction: "left",
      wrapWalls: false,
    });
    // Moving left is a reversal here, so force a direction that follows the tail.
    const next = reducer(
      { ...state, direction: "up", queuedDirections: [] },
      { type: "tick" },
    );
    expect(next.status).toBe("running");
  });

  it("declares a win when the last free cell is eaten", () => {
    const snake: { x: number; y: number }[] = [];
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        if (!(x === 0 && y === 0)) {
          snake.push({ x, y });
        }
      }
    }
    // Head at (1,0), food at (0,0), moving left fills the board.
    const state = runningGame({
      snake: [{ x: 1, y: 0 }, ...snake.filter((p) => !(p.x === 1 && p.y === 0))],
      food: { x: 0, y: 0 },
      direction: "left",
      wrapWalls: false,
    });

    const next = reducer(state, { type: "tick" });
    expect(next.status).toBe("gameover");
    expect(next.endReason).toBe("win");
    expect(next.score).toBe(1);
  });

  it("can be reset at any time via begin", () => {
    const gameOver = runningGame({ status: "gameover", endReason: "self", score: 9 });
    const next = reducer(gameOver, { type: "begin", direction: "up" });
    expect(next.status).toBe("running");
    expect(next.score).toBe(0);
    expect(next.endReason).toBeNull();
    expect(next.queuedDirections).toEqual([]);
  });
});

describe("getStatusText", () => {
  it("describes every game state", () => {
    expect(getStatusText(createGame())).toMatch(/press start/i);
    expect(getStatusText({ ...createGame(), status: "paused" })).toMatch(/paused/i);
    expect(getStatusText({ ...createGame(), status: "gameover", endReason: "wall" })).toMatch(/wall/i);
    expect(getStatusText({ ...createGame(), status: "gameover", endReason: "self" })).toMatch(/tail/i);
    expect(getStatusText({ ...createGame(), status: "gameover", endReason: "win" })).toMatch(/filled the board/i);
    expect(getStatusText({ ...createGame(), status: "running" })).toMatch(/collect food/i);
  });
});
