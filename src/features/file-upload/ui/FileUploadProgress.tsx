import { IFileStore } from "@entities/file";
import { Col, ProgressBar, Text } from "@shared/ui";
import { observer } from "mobx-react-lite";
import React, { FC } from "react";

import { describeUpload } from "../model/upload-status";

/** Полоса и подпись загрузки; ход загрузки перерисовывает только их. */
export const FileUploadProgress: FC = observer(() => {
  const { uploadProgress, uploadQueue } = IFileStore.useInstance();
  const progress = uploadProgress ?? 0;
  const status = describeUpload({ progress, queue: uploadQueue });

  return (
    <Col gap={4}>
      <ProgressBar progress={progress} indeterminate={status.indeterminate} />
      <Text textStyle={"Caption_M1"} color={"textSecondary"}>
        {status.text}
      </Text>
    </Col>
  );
});
