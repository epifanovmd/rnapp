import type { AuditEventDto } from "@shared/api/gen/main/model";
import { formatter } from "@shared/lib/utils";
import { Col, Text } from "@shared/ui";
import React, { FC, memo } from "react";

export interface IAuditRowProps {
  event: AuditEventDto;
}

/** Строка журнала: тип события, время, адрес и устройство. */
export const AuditRow: FC<IAuditRowProps> = memo(({ event }) => (
  <Col bg={"surface"} radius={12} pa={12} gap={4}>
    <Text textStyle={"Body_M1"}>{event.type}</Text>
    <Text textStyle={"Caption_M1"} color={"textSecondary"}>
      {[formatter.date.format(event.createdAt), event.ip]
        .filter(Boolean)
        .join(" · ")}
    </Text>
    {!!event.userAgent && (
      <Text textStyle={"Caption_M1"} color={"textTertiary"} numberOfLines={1}>
        {event.userAgent}
      </Text>
    )}
  </Col>
));
