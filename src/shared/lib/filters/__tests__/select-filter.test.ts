import { CollectionHolder } from "@shared/lib/holders";
import { observable, runInAction } from "mobx";

import { type IFilterOption } from "../filter.types";
import { mapOptions } from "../options-list";
import { SelectFilter } from "../select-filter";

type Role = "admin" | "user";

const roles: IFilterOption<Role>[] = [
  { label: "Admin", value: "admin" },
  { label: "User", value: "user" },
];

describe("SelectFilter", () => {
  it("selects one option; nothing selected — undefined by default", () => {
    const filter = new SelectFilter<Role | undefined>({
      defaultValue: undefined,
      options: roles,
    });

    expect(filter.options).toBe(roles);
    expect(filter.isSelected("admin")).toBe(false);

    filter.setValue("admin");
    expect(filter.isSelected("admin")).toBe(true);
    expect(filter.isValid).toBe(true);

    filter.apply();
    expect(filter.applied).toBe("admin");
  });

  it("resets on apply() when the value is unknown or rejected by `validate`", () => {
    const filter = new SelectFilter<string>({
      defaultValue: "all",
      options: [
        { label: "Active", value: "active" },
        { label: "Blocked", value: "blocked" },
      ],
      validate: value => value !== "blocked",
    });

    filter.setValue("archived");
    expect(filter.isValid).toBe(false);
    filter.apply();
    expect(filter.applied).toBe("all");

    filter.setValue("blocked");
    expect(filter.isValid).toBe(false);

    filter.setValue("active");
    filter.apply();
    expect(filter.applied).toBe("active");
  });

  it("an empty static list allows only the default value", () => {
    const filter = new SelectFilter<string | undefined>({
      defaultValue: undefined,
      options: [],
    });

    filter.setValue("any");
    expect(filter.isValid).toBe(false);
  });

  it("uses `equals` for selection and for the options check", () => {
    const filter = new SelectFilter<{ id: number; name?: string }>({
      defaultValue: { id: 0 },
      options: [{ label: "One", value: { id: 1, name: "One" } }],
      equals: (left, right) => left.id === right.id,
    });

    filter.setValue({ id: 1 });
    expect(filter.isSelected({ id: 1, name: "One" })).toBe(true);
    expect(filter.isValid).toBe(true);
  });

  it("a dependent filter: options of another parent invalidate the draft", () => {
    const models = observable({
      items: [{ label: "BMW 3", value: "3er" }],
      isSuccess: true,
    });
    const filter = new SelectFilter<string | undefined>({
      defaultValue: undefined,
      options: models,
    });

    filter.setValue("3er");
    filter.apply();
    expect(filter.isValid).toBe(true);

    // Родитель сменился: варианты грузятся — значение не проверить.
    runInAction(() => {
      models.isSuccess = false;
    });
    expect(filter.isValid).toBe(true);

    runInAction(() => {
      models.items = [{ label: "A4", value: "A4" }];
      models.isSuccess = true;
    });
    expect(filter.options).toEqual([{ label: "A4", value: "A4" }]);
    expect(filter.isValid).toBe(false);
    // Применённое не перепроверяется до следующего apply().
    expect(filter.applied).toBe("3er");

    filter.apply();
    expect(filter.value).toBeUndefined();
    expect(filter.applied).toBeUndefined();
  });

  it("takes options from a list holder through mapOptions", async () => {
    const users = new CollectionHolder<{ id: string; name: string }>({
      queryFn: async () => ({ data: [{ id: "u1", name: "Ann" }] }),
    });
    const filter = new SelectFilter<string | undefined>({
      defaultValue: undefined,
      options: mapOptions(users, user => ({
        label: user.name,
        value: user.id,
      })),
    });

    filter.setValue("u2");
    expect(filter.isValid).toBe(true);

    await users.load();

    expect(filter.options).toEqual([{ label: "Ann", value: "u1" }]);
    expect(filter.isValid).toBe(false);
    filter.setValue("u1");
    expect(filter.isValid).toBe(true);
  });

  it("does not check the initial value: options may be unknown yet", () => {
    const filter = new SelectFilter<string | undefined>({
      defaultValue: undefined,
      initialValue: "guest",
      options: roles,
    });

    expect(filter.applied).toBe("guest");
    expect(filter.isValid).toBe(false);
  });
});
