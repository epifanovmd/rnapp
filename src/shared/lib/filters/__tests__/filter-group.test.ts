import { reaction } from "mobx";

import { Filter } from "../filter";
import { FilterGroup } from "../filter-group";
import { MultiSelectFilter } from "../multi-select-filter";
import { SelectFilter } from "../select-filter";

const setup = () =>
  new FilterGroup({
    query: new Filter({ defaultValue: "" }),
    status: new SelectFilter({
      defaultValue: "all",
      options: [
        { label: "All", value: "all" },
        { label: "Active", value: "active" },
      ],
    }),
    extra: new FilterGroup({
      onlyMine: new Filter({ defaultValue: false }),
      tags: new MultiSelectFilter({
        options: [{ label: "Bug", value: "bug" }],
      }),
    }),
  });

describe("FilterGroup", () => {
  it("collects values of nested filters by key", () => {
    const filters = setup();

    filters.filters.query.setValue("ann");
    filters.filters.extra.filters.tags.toggle("bug");

    expect(filters.value).toEqual({
      query: "ann",
      status: "all",
      extra: { onlyMine: false, tags: ["bug"] },
    });
    expect(filters.defaultValue).toEqual({
      query: "",
      status: "all",
      extra: { onlyMine: false, tags: [] },
    });
    expect(filters.applied.query).toBe("");
    expect(filters.isDirty).toBe(true);
    expect(filters.isDraftDefault).toBe(false);

    filters.apply();
    expect(filters.applied).toEqual(filters.value);
    expect(filters.isDefault).toBe(false);
    expect(filters.activeCount).toBe(2);
  });

  it("applies, cancels, clears and resets every filter", () => {
    const filters = setup();

    filters.setValue({
      query: "x",
      status: "active",
      extra: { onlyMine: true, tags: [] },
    });
    filters.apply();
    filters.filters.query.setValue("y");
    filters.cancel();
    expect(filters.value.query).toBe("x");

    filters.clear();
    expect(filters.isDraftDefault).toBe(true);
    expect(filters.applied.status).toBe("active");

    filters.reset();
    expect(filters.isDefault).toBe(true);
    expect(filters.activeCount).toBe(0);
  });

  it("is invalid while any filter is invalid; apply() resets only that filter", () => {
    const filters = setup();

    filters.filters.query.setValue("x");
    filters.filters.status.setValue("deleted");
    expect(filters.isValid).toBe(false);

    filters.apply();
    expect(filters.isValid).toBe(true);
    expect(filters.applied.status).toBe("all");
    expect(filters.applied.query).toBe("x");
  });

  it("keeps value and defaultValue objects while filter values are the same", () => {
    const filters = setup();
    // Объект стабилен, пока значение наблюдают (observer, реакция).
    const stop = reaction(
      () => [filters.value, filters.defaultValue],
      () => {},
    );
    const value = filters.value;
    const defaults = filters.defaultValue;

    filters.filters.query.setValue("");
    filters.filters.extra.filters.onlyMine.setValue(false);
    expect(filters.value).toBe(value);
    expect(filters.defaultValue).toBe(defaults);

    filters.filters.query.setValue("x");
    expect(filters.value).not.toBe(value);
    expect(filters.value.extra).toBe(value.extra);
    stop();
  });

  it("keeps the same applied object until an applied value changes", () => {
    const filters = setup();
    const seen: unknown[] = [];
    const dispose = reaction(
      () => filters.applied,
      applied => seen.push(applied),
    );
    const before = filters.applied;

    filters.filters.query.setValue("x");
    filters.apply();
    filters.apply();
    filters.filters.extra.filters.onlyMine.setValue(true);
    filters.apply();
    dispose();

    expect(seen).toHaveLength(2);
    expect(filters.applied).not.toBe(before);
  });
});
