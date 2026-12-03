import { beforeEach, describe, expect, it } from "vitest";
import { BEST_SCORE_STORAGE_KEY, readBestScore, writeBestScore } from "./storage";

describe("readBestScore", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns 0 when nothing is stored", () => {
    expect(readBestScore()).toBe(0);
  });

  it("returns a stored score", () => {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, "42");
    expect(readBestScore()).toBe(42);
  });

  it("returns 0 for corrupt values instead of NaN", () => {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, "not-a-number");
    expect(readBestScore()).toBe(0);
    expect(Number.isNaN(readBestScore())).toBe(false);
  });

  it("returns 0 for negative values", () => {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, "-5");
    expect(readBestScore()).toBe(0);
  });

  it("truncates fractional scores", () => {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, "12.9");
    expect(readBestScore()).toBe(12);
  });

  it("returns 0 when localStorage throws", () => {
    const original = window.localStorage.getItem;
    window.localStorage.getItem = () => {
      throw new Error("denied");
    };
    expect(readBestScore()).toBe(0);
    window.localStorage.getItem = original;
  });
});

describe("writeBestScore", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("persists a score", () => {
    writeBestScore(17);
    expect(window.localStorage.getItem(BEST_SCORE_STORAGE_KEY)).toBe("17");
  });

  it("does not throw when localStorage is unavailable", () => {
    const original = window.localStorage.setItem;
    window.localStorage.setItem = () => {
      throw new Error("quota exceeded");
    };
    expect(() => writeBestScore(1)).not.toThrow();
    window.localStorage.setItem = original;
  });
});
