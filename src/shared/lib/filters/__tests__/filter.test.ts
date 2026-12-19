import { reaction } from "mobx";

import { Filter } from "../filter";

interface IRange {
  from?: number;
  to?: number;
}

const isOrdered = ({ from, to }: IRange) =>
  from === undefined || to === undefined || from <= to;

describe("Filter", () => {
  it("keeps a draft until apply(); cancel() returns it to the applied value", () => {
    const filter = new Filter({ defaultValue: "" });

    expect(filter.value).toBe("");
    expect(filter.isDraftDefault).toBe(true);
    expect(filter.isDefault).toBe(true);

    filter.setValue("john");
    expect(filter.isDirty).toBe(true);
    expect(filter.isDraftDefault).toBe(false);
    expect(filter.applied).toBe("");

    filter.apply();
    expect(filter.applied).toBe("john");
    expect(filter.isDirty).toBe(false);
    expect(filter.isDefault).toBe(false);

    filter.setValue("jane");
    filter.cancel();
    expect(filter.value).toBe("john");
  });

  it("clear() resets only the draft, reset() — the draft and the applied value", () => {
    const filter = new Filter({ defaultValue: false, initialValue: true });

    expect(filter.value).toBe(true);
    expect(filter.applied).toBe(true);

    filter.clear();
    expect(filter.value).toBe(false);
    expect(filter.applied).toBe(true);

    filter.setValue(true);
    filter.reset();
    expect(filter.value).toBe(false);
    expect(filter.applied).toBe(false);
  });

  it("compares values structurally by default and by `equals` when given", () => {
    const range = new Filter<IRange>({ defaultValue: {} });

    range.setValue({});
    expect(range.isDraftDefault).toBe(true);

    const text = new Filter({
      defaultValue: "",
      equals: (left, right) => left.trim() === right.trim(),
    });

    text.setValue("  ");
    expect(text.isDraftDefault).toBe(true);
    expect(text.isDirty).toBe(false);
  });

  it("does not apply an invalid draft: apply() resets the filter", () => {
    const range = new Filter<IRange>({
      defaultValue: {},
      initialValue: { from: 1, to: 5 },
      validate: isOrdered,
    });

    range.setValue({ from: 9, to: 2 });
    expect(range.isValid).toBe(false);

    range.apply();
    expect(range.value).toEqual({});
    expect(range.applied).toEqual({});
  });

  it("treats the default value as valid even if `validate` rejects it", () => {
    const filter = new Filter({ defaultValue: "", validate: value => !!value });

    expect(filter.isValid).toBe(true);
    filter.setValue("x");
    expect(filter.isValid).toBe(true);
  });

  it("keeps the applied reference when the draft is structurally the same", () => {
    const range = new Filter<IRange>({ defaultValue: {} });
    const initial = range.applied;

    range.setValue({});
    range.apply();
    range.reset();
    expect(range.applied).toBe(initial);

    range.setValue({ from: 1 });
    range.apply();
    expect(range.applied).toEqual({ from: 1 });
    range.reset();
    expect(range.applied).toBe(initial);
  });

  it("notifies reactions only when the applied value changes", () => {
    const filter = new Filter({ defaultValue: 0 });
    const seen: number[] = [];
    const dispose = reaction(
      () => filter.applied,
      applied => seen.push(applied),
    );

    filter.setValue(1);
    filter.setValue(2);
    filter.apply();
    const { apply } = filter;

    apply();
    dispose();

    expect(seen).toEqual([2]);
  });
});
