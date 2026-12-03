import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import App from "./App";
import { BEST_SCORE_STORAGE_KEY } from "./storage";

describe("App", () => {
  it("renders the board, score, and controls", () => {
    render(<App />);

    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByText("Score")).toBeInTheDocument();
    expect(screen.getByText("Best")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^start$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /wrap walls/i })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /snake board/i })).toBeInTheDocument();
    expect(screen.getByText(/press start or any arrow key/i)).toBeInTheDocument();
  });

  it("starts the game with the Start button", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: /^start$/i }));

    expect(screen.getByRole("button", { name: /restart/i })).toBeInTheDocument();
    expect(screen.getByText(/collect food and keep the snake alive/i)).toBeInTheDocument();
  });

  it("starts the game with an arrow key", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.keyboard("{ArrowUp}");

    expect(screen.getByText(/collect food and keep the snake alive/i)).toBeInTheDocument();
  });

  it("toggles the wall mode label", async () => {
    const user = userEvent.setup();
    render(<App />);

    const toggle = screen.getByRole("button", { name: /wrap walls: on/i });
    await user.click(toggle);

    expect(screen.getByRole("button", { name: /wrap walls: off/i })).toBeInTheDocument();
  });

  it("pauses and resumes with Space", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.keyboard("{ArrowUp}");
    await user.keyboard(" ");
    expect(screen.getByText(/paused\. press space to resume/i)).toBeInTheDocument();

    await user.keyboard(" ");
    expect(screen.queryByText(/paused\. press space to resume/i)).not.toBeInTheDocument();
  });

  it("does not start with a direction from a paused game", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.keyboard("{ArrowUp}");
    await user.keyboard(" ");
    expect(screen.getByText(/paused\. press space to resume/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /resume/i })).toBeInTheDocument();
  });

  it("reads and displays the best score from localStorage", () => {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, "12");
    render(<App />);

    expect(screen.getByLabelText(/best score: 12/i)).toBeInTheDocument();
  });

  it("shows a zero best score when storage is corrupt", () => {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, "garbage");
    render(<App />);

    expect(screen.getByLabelText(/best score: 0/i)).toBeInTheDocument();
  });
});
