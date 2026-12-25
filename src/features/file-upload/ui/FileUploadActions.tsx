import { ActionSheet, Button, Col } from "@shared/ui";
import { observer } from "mobx-react-lite";
import React, { FC } from "react";

import { useFileUploadVM } from "../model/useFileUploadVM";
import { FileUploadProgress } from "./FileUploadProgress";

/** Кнопка добавления файлов, шторка источников и прогресс загрузки. */
export const FileUploadActions: FC = observer(() => {
  const { sheetRef, sources, open, selectSource, isUploading } =
    useFileUploadVM();

  return (
    <Col gap={8}>
      <Button size={"small"} loading={isUploading} onPress={open}>
        {"Добавить файлы"}
      </Button>

      {isUploading && <FileUploadProgress />}

      <ActionSheet
        ref={sheetRef}
        title={"Добавить файлы"}
        items={sources}
        onSelect={selectSource}
      />
    </Col>
  );
});
