import { observable, runInAction } from "mobx";

import { MultiSelectFilter } from "../multi-select-filter";

const years = ["2020", "2021", "2022"].map(year => ({
  label: year,
  value: year,
}));

describe("MultiSelectFilter", () => {
  it("toggles options; nothing selected by default", () => {
    const filter = new MultiSelectFilter({ options: years });

    expect(filter.value).toEqual([]);
    expect(filter.options).toBe(years);

    filter.toggle("2020");
    filter.toggle("2021");
    expect(filter.isSelected("2021")).toBe(true);
    expect(filter.value).toEqual(["2020", "2021"]);

    filter.toggle("2020");
    expect(filter.value).toEqual(["2021"]);
    expect(filter.isSelected("2020")).toBe(false);
  });

  it("ignores selection order when comparing", () => {
    const filter = new MultiSelectFilter({
      options: years,
      defaultValue: ["2020", "2021"],
    });

    filter.setValue(["2021", "2020"]);
    expect(filter.isDraftDefault).toBe(true);
    expect(filter.isDirty).toBe(false);

    filter.setValue(["2021", "2022"]);
    expect(filter.isDirty).toBe(true);
  });

  it("cancel() and clear() return the draft", () => {
    const filter = new MultiSelectFilter({ options: years });

    filter.toggle("2020");
    filter.apply();
    filter.toggle("2021");
    filter.cancel();
    expect(filter.value).toEqual(["2020"]);

    filter.clear();
    expect(filter.value).toEqual([]);
    expect(filter.applied).toEqual(["2020"]);
  });

  it("resets on apply() when any selected value is unknown or rejected", () => {
    const filter = new MultiSelectFilter({
      options: years,
      validate: values => values.length <= 2,
    });

    filter.setValue(["2020", "1999"]);
    expect(filter.isValid).toBe(false);

    filter.setValue(["2020", "2021", "2022"]);
    expect(filter.isValid).toBe(false);
    filter.apply();
    expect(filter.applied).toEqual([]);

    filter.setValue(["2022"]);
    filter.apply();
    expect(filter.applied).toEqual(["2022"]);
  });

  it("does not check values while source options are unknown", () => {
    const tags = observable({
      items: [] as { label: string; value: string }[],
      isSuccess: false,
    });
    const filter = new MultiSelectFilter({ options: tags });

    filter.setValue(["bug", "ui"]);
    expect(filter.isValid).toBe(true);

    runInAction(() => {
      tags.items = [{ label: "Bug", value: "bug" }];
      tags.isSuccess = true;
    });
    expect(filter.isValid).toBe(false);
  });
});
