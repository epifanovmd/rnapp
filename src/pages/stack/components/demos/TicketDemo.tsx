import { Col, QrCode, Row, ScrollView, Text, Ticket } from "@shared/ui";
import React, { FC, memo } from "react";

const data = {
  eventTitle: "Футбольный матч",
  artist: "Спартак — Зенит",
  date: "20 декабря 2024",
  time: "18:00",
  venue: "Стадион Лужники",
  row: "10",
  seat: "25",
  sector: "С",
  ticketNumber: "X1Y2-Z3W4-V5U6",
  price: "2500 ₽",
};

const DETAILS: [string, string][] = [
  ["Дата", data.date],
  ["Время", data.time],
  ["Место проведения", data.venue],
  ["Сектор", data.sector],
  ["Ряд", data.row],
  ["Место", data.seat],
];

export const TicketDemo: FC = memo(() => {
  const topContent = (
    <Col gap={16}>
      <Col gap={4} alignItems={"center"}>
        <Text textStyle={"Caption_M1"} color={"textTertiary"}>
          {"ЭЛЕКТРОННЫЙ БИЛЕТ"}
        </Text>
        <Text textStyle={"Title_M"}>{data.artist}</Text>
        <Text textStyle={"Body_S2"} color={"textSecondary"}>
          {data.eventTitle}
        </Text>
      </Col>
      <Col gap={8}>
        {DETAILS.map(([label, value]) => (
          <Row key={label} justifyContent={"space-between"} gap={12}>
            <Text textStyle={"Body_S2"} color={"textSecondary"}>
              {label}
            </Text>
            <Text textStyle={"Body_S1"}>{value}</Text>
          </Row>
        ))}
      </Col>
    </Col>
  );

  const bottomContent = (
    <Col gap={12} alignItems={"center"}>
      <QrCode value={`ticket:${data.ticketNumber}`} size={132} />
      <Text textStyle={"Caption_M3"} color={"textSecondary"}>
        {"Отсканируйте на входе"}
      </Text>
      <Row justifyContent={"space-between"} alignSelf={"stretch"}>
        <Text textStyle={"Body_S2"} color={"textSecondary"}>
          {`№ ${data.ticketNumber}`}
        </Text>
        <Text textStyle={"Body_S1"}>{data.price}</Text>
      </Row>
    </Col>
  );

  return (
    <ScrollView ph={16} gap={8} pt={16}>
      <Ticket topContent={topContent} bottomContent={bottomContent} />
    </ScrollView>
  );
});
