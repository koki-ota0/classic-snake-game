export type Direction = "up" | "down" | "left" | "right";
export type Status = "idle" | "running" | "paused" | "gameover";
export type EndReason = "wall" | "self" | "win" | null;

export type Point = {
  x: number;
  y: number;
};

export type GameState = {
  snake: Point[];
  food: Point;
  direction: Direction;
  queuedDirections: Direction[];
  score: number;
  status: Status;
  wrapWalls: boolean;
  endReason: EndReason;
};

export type Action =
  | { type: "begin"; direction?: Direction }
  | { type: "toggleWrap" }
  | { type: "setDirection"; direction: Direction }
  | { type: "tick" }
  | { type: "togglePause" }
  | { type: "pause" };

export const ROWS = 20;
export const COLS = 20;
export const INITIAL_DIRECTION: Direction = "right";
export const INITIAL_DELAY = 170;
export const MIN_DELAY = 70;
export const DELAY_STEP = 7;

const MAX_QUEUED_DIRECTIONS = 2;

export function isOpposite(a: Direction, b: Direction) {
  return (
    (a === "up" && b === "down") ||
    (a === "down" && b === "up") ||
    (a === "left" && b === "right") ||
    (a === "right" && b === "left")
  );
}

export function step(point: Point, direction: Direction): Point {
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

export function pointKey(point: Point) {
  return `${point.x},${point.y}`;
}

export function createSnake(direction: Direction): Point[] {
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

export function randomFood(
  snake: Point[],
  random: () => number = Math.random,
): Point | null {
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

  return available[Math.floor(random() * available.length)];
}

export function createGame(
  direction: Direction = INITIAL_DIRECTION,
  random: () => number = Math.random,
): GameState {
  const snake = createSnake(direction);

  return {
    snake,
    food: randomFood(snake, random) ?? { x: 0, y: 0 },
    direction,
    queuedDirections: [],
    score: 0,
    status: "idle",
    wrapWalls: true,
    endReason: null,
  };
}

export function getDelay(score: number) {
  return Math.max(MIN_DELAY, INITIAL_DELAY - score * DELAY_STEP);
}

export function getStatusText(state: GameState) {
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

export function reducer(state: GameState, action: Action): GameState {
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
    case "setDirection": {
      if (state.status !== "running" && state.status !== "paused") {
        return state;
      }

      const lastDirection =
        state.queuedDirections[state.queuedDirections.length - 1] ?? state.direction;

      // Validate against the last queued direction, not just the current one.
      // This stops quick "up, left" input from reversing into the neck.
      if (
        lastDirection === action.direction ||
        isOpposite(lastDirection, action.direction) ||
        state.queuedDirections.length >= MAX_QUEUED_DIRECTIONS
      ) {
        return state;
      }

      return {
        ...state,
        queuedDirections: [...state.queuedDirections, action.direction],
      };
    }
    case "togglePause":
      if (state.status === "running") {
        return { ...state, status: "paused" };
      }

      if (state.status === "paused") {
        return { ...state, status: "running" };
      }

      return state;
    case "pause":
      return state.status === "running" ? { ...state, status: "paused" } : state;
    case "tick": {
      if (state.status !== "running") {
        return state;
      }

      // Apply at most one queued direction per tick. Applying several at once
      // would let the snake reverse into itself between two moves.
      let direction = state.direction;
      let queuedDirections = state.queuedDirections;

      if (queuedDirections.length > 0) {
        const [nextDirection, ...rest] = queuedDirections;
        queuedDirections = rest;

        if (!isOpposite(direction, nextDirection)) {
          direction = nextDirection;
        }
      }

      const head = state.snake[0];
      let nextHead = step(head, direction);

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
        return {
          ...state,
          direction,
          queuedDirections,
          status: "gameover",
          endReason: "wall",
        };
      }

      const willEat = nextHead.x === state.food.x && nextHead.y === state.food.y;
      const bodyToCheck = willEat ? state.snake : state.snake.slice(0, -1);

      if (bodyToCheck.some((segment) => segment.x === nextHead.x && segment.y === nextHead.y)) {
        return {
          ...state,
          direction,
          queuedDirections,
          status: "gameover",
          endReason: "self",
        };
      }

      const nextSnake = willEat
        ? [nextHead, ...state.snake]
        : [nextHead, ...state.snake.slice(0, -1)];

      const nextFood = willEat ? randomFood(nextSnake) : state.food;

      if (!nextFood) {
        return {
          ...state,
          snake: nextSnake,
          direction,
          queuedDirections,
          score: state.score + 1,
          status: "gameover",
          endReason: "win",
        };
      }

      return {
        ...state,
        snake: nextSnake,
        food: nextFood,
        direction,
        queuedDirections,
        score: willEat ? state.score + 1 : state.score,
      };
    }
    default:
      return state;
  }
}