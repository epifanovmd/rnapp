import { FILE_PERMISSIONS, IFileStore } from "@entities/file";
import { IUserStore } from "@entities/user";
import { FileUploadActions } from "@features/file-upload";
import { Col, Segmented, SegmentedOption } from "@shared/ui";
import { observer } from "mobx-react-lite";
import React, { FC, useCallback } from "react";

type TFilesScope = "mine" | "all";

const SCOPE_OPTIONS: SegmentedOption<TFilesScope>[] = [
  { value: "mine", label: "Мои" },
  { value: "all", label: "Все" },
];

/** Шапка списка: выбор «мои / все» (с правом на все файлы) и загрузка. */
export const FilesHeader: FC = observer(() => {
  const fileStore = IFileStore.useInstance();
  const userStore = IUserStore.useInstance();
  const canViewAll = userStore.scope(FILE_PERMISSIONS.VIEW) === "all";

  const onScopeChange = useCallback(
    (scope: TFilesScope) => fileStore.setMine(scope === "mine"),
    [fileStore],
  );

  return (
    <Col gap={8}>
      {canViewAll && (
        <Segmented
          options={SCOPE_OPTIONS}
          value={fileStore.mine ? "mine" : "all"}
          onValueChange={onScopeChange}
        />
      )}
      <FileUploadActions />
    </Col>
  );
});
