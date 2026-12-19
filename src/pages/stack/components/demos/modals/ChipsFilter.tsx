import { type IFilterOption } from "@shared/lib/filters";
import { Button, Chip, Col, Row, Text } from "@shared/ui";
import { observer } from "mobx-react-lite";
import React, { type ReactElement, useState } from "react";

/** Фильтр выбора: одиночный (`SelectFilter`) или множественный (`MultiSelectFilter`). */
interface IChoiceFilter<TValue> {
  readonly options: readonly IFilterOption<TValue>[];
  readonly isDefault: boolean;
  isSelected(value: TValue): boolean;
  reset(): void;
}

export interface IChipsFilterProps<TValue> {
  title: string;
  filter: IChoiceFilter<TValue>;
  /** Выбор варианта: `setValue` одиночного, `toggle` множественного. */
  onSelect: (value: TValue) => void;
  isLoading?: boolean;
  /** Сколько вариантов видно до «Ещё…»; без него — все. */
  expandCount?: number;
}

const ChipsFilterImpl = <TValue,>({
  title,
  filter,
  onSelect,
  isLoading,
  expandCount,
}: IChipsFilterProps<TValue>) => {
  const [isExpanded, setExpanded] = useState(expandCount === undefined);
  const options = isExpanded
    ? filter.options
    : filter.options.slice(0, expandCount);

  return (
    <Col gap={8} mb={16}>
      <Row alignItems={"center"} justifyContent={"space-between"}>
        <Text textStyle={"Title_S1"}>{title}</Text>
        {!filter.isDefault && (
          <Button
            appearance={"ghost"}
            title={"Сбросить"}
            onPress={() => filter.reset()}
          />
        )}
      </Row>

      <Row alignItems={"center"} gap={8} wrap>
        {isLoading && <Chip>{"Загрузка..."}</Chip>}
        {options.map(option => (
          <Chip
            key={option.label}
            text={option.label}
            isActive={filter.isSelected(option.value)}
            onPress={() => onSelect(option.value)}
          />
        ))}

        {options.length < filter.options.length && (
          <Button
            appearance={"ghost"}
            title={"Еще..."}
            onPress={() => setExpanded(true)}
          />
        )}
      </Row>
    </Col>
  );
};

export const ChipsFilter = observer(ChipsFilterImpl) as <TValue>(
  props: IChipsFilterProps<TValue>,
) => ReactElement;
