import {strict as assert} from "node:assert";
import {describe, it} from "node:test";
import {
  buildLibrarySearchIndex,
  normalizeLibrarySearch,
} from "./librarySearchIndex";

describe("library search index", () => {
  it("normalizes accents and uppercase letters", () => {
    assert.equal(
      normalizeLibrarySearch("Dragón y Mazmorras"),
      "dragon y mazmorras",
    );
  });

  it("removes punctuation and extra spaces", () => {
    assert.equal(
      normalizeLibrarySearch("  D&D:  Quinta   Edición! "),
      "d d quinta edicion",
    );
  });

  it("indexes all searchable book fields", () => {
    const tokens = buildLibrarySearchIndex({
      title: "Manual del Dragón",
      system: "Dungeons & Dragons",
      author: "José Pérez",
      description: "Aventuras épicas",
    });

    for (const token of [
      "manual",
      "dragon",
      "dungeons",
      "dragons",
      "jose",
      "perez",
      "aventuras",
      "epicas",
    ]) {
      assert.ok(tokens.includes(token), token);
    }
  });

  it("does not duplicate tokens", () => {
    const tokens = buildLibrarySearchIndex({
      title: "Dragón Dragón",
      system: "Dragón",
      author: "",
      description: "",
    });

    assert.deepEqual(tokens, ["dragon"]);
  });

  it("handles empty metadata", () => {
    assert.deepEqual(
      buildLibrarySearchIndex({
        title: "",
        system: "",
        author: "",
        description: "",
      }),
      [],
    );
  });
});


describe("library search index limits", () => {
  it("limits index growth for long descriptions", () => {
    const description = Array.from(
      {length: 500},
      (_, index) => `material${index}`,
    ).join(" ");

    const tokens = buildLibrarySearchIndex({
      title: "Manual de aventuras",
      system: "Dungeons & Dragons",
      author: "Autor",
      description,
    });

    assert.ok(tokens.length <= 128);
    assert.ok(tokens.includes("manual"));
    assert.ok(tokens.includes("aventuras"));
  });

  it("keeps index entries reasonably short", () => {
    const tokens = buildLibrarySearchIndex({
      title: "x".repeat(500),
      system: "Rol",
      author: "",
      description: "",
    });

    assert.ok(tokens.every((token) => token.length <= 64));
  });
});
