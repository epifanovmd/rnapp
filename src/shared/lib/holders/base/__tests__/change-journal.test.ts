import { ChangeJournal, type InsertPlacement } from "../change-journal";

const id = (value: string) => value[0];
const isSame = (left?: string, right?: string) => left === right;
const prepend: InsertPlacement<string> = {
  cutsEarlier: true,
  place: (list, inserted) => [...inserted, ...list],
};

describe("ChangeJournal", () => {
  it("records only between start() and stop()", () => {
    const journal = new ChangeJournal<string, string>(id, isSame);

    journal.record("a", { kind: "remove" }, "A");
    journal.recordInsert("x1", "A");
    journal.recordDiff(["a1"], [], "A");
    expect(journal.end).toBe(0);

    journal.start();
    journal.record("a", { kind: "remove" }, "A");
    journal.start();
    journal.recordInsert("x1", "A");
    expect(journal.end).toBe(2);

    journal.stop();
    expect(journal.end).toBe(0);
    expect(journal.replay(["a1"], 0, "A", prepend)).toBeNull();
  });

  it("does not record without an item key", () => {
    const journal = new ChangeJournal<string, string>(undefined, isSame);

    journal.start();
    journal.recordInsert("x1", "A");
    journal.recordDiff(["a1"], [], "A");
    expect(journal.end).toBe(0);
  });

  it("replays entries from a mark onto a base with the given placement", () => {
    const journal = new ChangeJournal<string, string>(id, isSame);

    journal.start();
    journal.recordDiff(["a1", "b1"], ["b1"], "A");
    const mark = journal.end;

    journal.recordInsert("x1", "A");
    journal.recordInsert("y1", "B");

    expect(journal.replay(["a1", "b1"], 0, "A", prepend)).toEqual(["x1", "b1"]);
    expect(journal.replay(["a1", "b1"], mark, "A", prepend)).toEqual([
      "x1",
      "a1",
      "b1",
    ]);
    expect(
      journal.replay(["b1"], mark, "A", {
        cutsEarlier: false,
        place: (list, inserted) => [...list, ...inserted],
      }),
    ).toEqual(["b1", "x1"]);
    expect(journal.replay(["b1"], journal.end, "A", prepend)).toBeNull();
  });
});
