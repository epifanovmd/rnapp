import { FilterHolder } from "../filter-holder";
import { FiltersHolder } from "../filters-holder";
import { ValueHolder } from "../value-holder";
import { filterOptions as options, flush } from "./filter-test-utils";

describe("FiltersHolder", () => {
  it("coordinates filters and creates a request from saved values", async () => {
    const status = new FilterHolder({
      title: "Status",
      options,
      defaultValue: 1,
    });
    const category = new FilterHolder({
      title: "Category",
      options,
      defaultValue: 2,
    });
    const holder = new FiltersHolder({ status, category });

    await flush();

    expect(holder.filters).toHaveLength(2);
    expect(holder.isDefault).toBe(true);
    holder.setValue("status", 2);
    expect(holder.isDirty).toBe(true);
    expect(holder.isDraftDefault).toBe(false);
    holder.apply();
    expect(holder.activeFiltersCount).toBe(1);
    expect(holder.request).toEqual({ status: 2, category: 2 });
    holder.resetFilterSoft("status");
    holder.resetFilterSoft("category", 3);
    holder.cancel();
    holder.resetFilter("status", 3);
    holder.resetFilter("category");
    holder.resetSoft();
    holder.apply();
    holder.cancelExpand();
    expect(holder.getFilter("status")).toBe(status);
    holder.reset();
    expect(holder.isDefault).toBe(true);
  });

  it("accepts an item value for a multiple filter", () => {
    const tags = new FilterHolder<number, undefined, true>({
      title: "Tags",
      options,
      multiple: true,
    });
    const holder = new FiltersHolder({ tags });

    holder.setValue("tags", 2);
    expect(tags.value).toEqual([2]);
    holder.dispose();
  });

  it("stops tracking option sources on dispose", async () => {
    const source = new ValueHolder(options);
    const status = new FilterHolder({
      title: "Status",
      options: () => source.value,
    });
    const holder = new FiltersHolder({ status });

    holder.dispose();
    source.setValue([options[0]]);
    await flush();

    expect(status.hasOptions).toBe(true);
    expect(status.options).toHaveLength(options.length);
  });
});
