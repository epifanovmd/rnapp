import { diffItems } from "../item-changes";
import { type IJournalEntry, replayJournal } from "../journal";

const id = (value: string) => value[0];

type Step = [args: string, kind: "insert" | "update" | "remove", item: string];

const toEntry = ([args, kind, item]: Step): IJournalEntry<string, string> => ({
  id: id(item),
  change: kind === "remove" ? { kind } : { kind, item },
  args,
});

const replay = (base: string[], steps: Step[], cutsEarlier: boolean) =>
  replayJournal<string, string>({
    base,
    entries: steps.map(toEntry),
    args: "A",
    cutsEarlier,
    idOf: id,
    isSameArgs: (left, right) => left === right,
    place: (list, inserted) => [...inserted, ...list],
  });

describe("diffItems", () => {
  it("insert, update, remove; duplicates once", () => {
    const changes = diffItems(["a1", "b1", "c1", "a2"], ["b2", "d1", "d2"], id);

    expect([...changes]).toEqual([
      ["b", { kind: "update", item: "b2" }],
      ["d", { kind: "insert", item: "d1" }],
      ["a", { kind: "remove" }],
      ["c", { kind: "remove" }],
    ]);
    expect(diffItems(["a1"], ["a1"], id).size).toBe(0);
  });
});

describe("replayJournal", () => {
  it("the last change of an item wins; an update keeps an insert", () => {
    expect(
      replay(
        ["a0", "b0", "c0"],
        [
          ["A", "update", "a1"],
          ["A", "remove", "b"],
          ["A", "insert", "d1"],
          ["A", "update", "d2"],
          ["A", "remove", "e"],
          ["A", "update", "e1"],
        ],
        true,
      ),
    ).toEqual(["d2", "a1", "c0"]);
  });

  it("inserts of other args do not apply; removals apply for any args", () => {
    expect(
      replay(
        ["a0", "b0"],
        [
          ["B", "insert", "x1"],
          ["B", "insert", "a1"],
          ["B", "remove", "b"],
        ],
        true,
      ),
    ).toEqual(["a0"]);
  });

  it("a server page gets only the inserts after the latest one it contains", () => {
    expect(
      replay(
        ["y1", "x1"],
        [
          ["A", "insert", "w1"],
          ["A", "insert", "x2"],
          ["A", "insert", "y2"],
          ["A", "insert", "z1"],
        ],
        true,
      ),
    ).toEqual(["z1", "y2", "x2"]);
  });

  it("without a cutoff every insert applies; a key inserted again moves", () => {
    expect(
      replay(
        ["b0", "a0"],
        [
          ["A", "insert", "c1"],
          ["A", "remove", "b"],
          ["A", "insert", "b1"],
        ],
        false,
      ),
    ).toEqual(["b1", "c1", "a0"]);
  });

  it("a repeated insert without a removal keeps its first place", () => {
    expect(
      replay(
        ["x2", "a0"],
        [
          ["A", "insert", "x1"],
          ["A", "insert", "y1"],
          ["A", "insert", "x2"],
        ],
        true,
      ),
    ).toEqual(["y1", "x2", "a0"]);
  });

  it("without applicable changes returns a copy of the base", () => {
    const base = ["a0"];

    expect(replay(base, [["B", "insert", "x1"]], false)).toEqual(base);
    expect(replay(base, [], false)).not.toBe(base);
  });
});
