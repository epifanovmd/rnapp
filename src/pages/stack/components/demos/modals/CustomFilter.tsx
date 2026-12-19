import {
  FilterGroup,
  type IFilterOption,
  MultiSelectFilter,
  SelectFilter,
} from "@shared/lib/filters";
import {
  type IApiResponse,
  type IRequestContext,
  toHolderError,
  useCollection,
} from "@shared/lib/holders";
import { mergeRefs } from "@shared/lib/hooks/merge-refs";
import { BottomSheet, useBottomSheetRef } from "@shared/ui";
import { observer } from "mobx-react-lite";
import React, { forwardRef, useEffect, useState } from "react";

import { ChipsFilter } from "./ChipsFilter";

export interface ICustomFilterProps {}

const MARKS: IFilterOption<string>[] = [
  { label: "BMW", value: "BMW" },
  { label: "Audi", value: "AUDI" },
  { label: "Mercedes", value: "MERCEDES" },
];

const MODELS: Record<string, IFilterOption<string>[]> = {
  BMW: [
    { label: "BMW 3", value: "3er" },
    { label: "BMW 5", value: "5er" },
    { label: "BMW 7", value: "7er" },
  ],
  AUDI: [
    { label: "A3", value: "A3" },
    { label: "A4", value: "A4" },
    { label: "A6", value: "A6" },
  ],
  MERCEDES: [
    { label: "C класс", value: "C" },
    { label: "E класс", value: "E" },
    { label: "S класс", value: "S" },
  ],
};

const YEARS: IFilterOption<string>[] = Array.from({ length: 10 }, (_, i) => ({
  label: `201${i}`,
  value: `201${i}`,
}));

const BODY_TYPES: IFilterOption<string>[] = [
  { value: "sedan", label: "Седан" },
  { value: "suv", label: "Внедорожник" },
  { value: "hatchback", label: "Хэтчбек" },
  { value: "coupe", label: "Купе" },
  { value: "convertible", label: "Кабриолет" },
  { value: "minivan", label: "Минивэн" },
];

const FUEL_TYPES: IFilterOption<string>[] = [
  { value: "petrol", label: "Бензин" },
  { value: "diesel", label: "Дизель" },
  { value: "electric", label: "Электро" },
  { value: "hybrid", label: "Гибрид" },
];

/** Модели марки — имитация запроса с задержкой. */
const loadModels = (
  mark: string,
  { signal }: IRequestContext,
): Promise<IApiResponse<IFilterOption<string>[]>> =>
  new Promise(resolve => {
    const timer = setTimeout(() => resolve({ data: MODELS[mark] ?? [] }), 500);

    signal.addEventListener("abort", () => clearTimeout(timer));
  });

const loadUsers = async (
  _: void,
  { signal }: IRequestContext,
): Promise<IApiResponse<IFilterOption<number>[]>> => {
  try {
    const response = await fetch("https://jsonplaceholder.typicode.com/users", {
      signal,
    });
    const users: { name: string; id: number }[] = await response.json();

    return { data: users.map(user => ({ label: user.name, value: user.id })) };
  } catch (e) {
    return { error: toHolderError(e) };
  }
};

export const CustomFilter = observer(
  forwardRef<BottomSheet, ICustomFilterProps>((_props, ref) => {
    const modalRefView = useBottomSheetRef();

    const [mark] = useState(
      () => new SelectFilter({ defaultValue: "BMW", options: MARKS }),
    );
    // Варианты модели зависят от черновика марки.
    const modelOptions = useCollection({
      watch: [mark.value],
      queryFn: loadModels,
    });
    const userOptions = useCollection({ autoLoad: true, queryFn: loadUsers });

    const [filter] = useState(
      () =>
        new FilterGroup({
          mark,
          model: new SelectFilter<string | undefined>({
            defaultValue: undefined,
            options: modelOptions,
          }),
          users: new MultiSelectFilter({ options: userOptions }),
          years: new MultiSelectFilter({
            options: YEARS,
            defaultValue: ["2010", "2011"],
          }),
          bodyType: new MultiSelectFilter({ options: BODY_TYPES }),
          fuelType: new SelectFilter<string | undefined>({
            defaultValue: undefined,
            options: FUEL_TYPES,
          }),
        }),
    );
    const { model, users, years, bodyType, fuelType } = filter.filters;

    useEffect(() => {
      console.log("data", JSON.stringify(filter.applied));
    }, [filter.applied]);

    return (
      <BottomSheet
        haptic={true}
        onDismiss={filter.cancel}
        ref={mergeRefs([ref, modalRefView])}
      >
        <BottomSheet.Header
          label={"Фильтр"}
          onClose={() => {
            modalRefView.current?.dismiss();
          }}
        />

        <BottomSheet.Content>
          <ChipsFilter title={"Марка"} filter={mark} onSelect={mark.setValue} />
          <ChipsFilter
            title={"Модель"}
            filter={model}
            onSelect={model.setValue}
            isLoading={modelOptions.isBusy}
          />
          <ChipsFilter
            title={"Пользователи"}
            filter={users}
            onSelect={users.toggle}
            isLoading={userOptions.isBusy}
            expandCount={5}
          />
          <ChipsFilter
            title={"Год"}
            filter={years}
            onSelect={years.toggle}
            expandCount={5}
          />
          <ChipsFilter
            title={"Тип кузова"}
            filter={bodyType}
            onSelect={bodyType.toggle}
          />
          <ChipsFilter
            title={"Топливо"}
            filter={fuelType}
            onSelect={fuelType.setValue}
          />
        </BottomSheet.Content>

        <BottomSheet.Footer>
          <BottomSheet.Footer.PrimaryButton
            onPress={() => {
              filter.apply();
              modalRefView.current?.dismiss();
            }}
            disabled={!filter.isDirty}
            title={"Применить"}
          />
          {!filter.isDefault && (
            <BottomSheet.Footer.SecondaryButton
              title={"Сбросить"}
              onPress={() => {
                filter.reset();
                modalRefView.current?.dismiss();
              }}
            />
          )}
        </BottomSheet.Footer>
      </BottomSheet>
    );
  }),
);
