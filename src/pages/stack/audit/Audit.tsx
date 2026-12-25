import { IAuditStore } from "@entities/audit";
import type { AuditEventDto } from "@shared/api/gen/main/model";
import { Button, Container, Spinner, Text } from "@shared/ui";
import { observer } from "mobx-react-lite";
import React, { FC, useCallback, useEffect } from "react";
import { FlatList, ListRenderItem, StyleSheet } from "react-native";

import { AuditRow } from "./AuditRow";

const keyExtractor = (event: AuditEventDto) => event.id;

const renderEvent: ListRenderItem<AuditEventDto> = ({ item }) => (
  <AuditRow event={item} />
);

/** Мой журнал безопасности: новые события сверху, подгрузка по курсору. */
export const Audit: FC = observer(() => {
  const auditStore = IAuditStore.useInstance();
  const holder = auditStore.eventsHolder;

  useEffect(() => {
    auditStore.load();
  }, [auditStore]);

  const onEndReached = useCallback(() => auditStore.loadMore(), [auditStore]);

  return (
    <Container>
      <FlatList
        data={auditStore.events}
        keyExtractor={keyExtractor}
        renderItem={renderEvent}
        contentContainerStyle={styles.content}
        refreshing={holder.isRefreshing}
        onRefresh={auditStore.refresh}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          holder.isLoading ? (
            <Spinner size={32} />
          ) : (
            <Text textAlign={"center"} color={"textSecondary"}>
              {holder.isError ? holder.error?.message : "Событий нет"}
            </Text>
          )
        }
        ListFooterComponent={
          holder.isLoadingMore ? (
            <Spinner size={24} />
          ) : holder.isLoadMoreError ? (
            <Button size={"small"} appearance={"ghost"} onPress={onEndReached}>
              {"Не удалось загрузить — повторить"}
            </Button>
          ) : holder.isError && auditStore.events.length > 0 ? (
            // Ошибка обновления непустой ленты: ListEmptyComponent её не покажет.
            <Button
              size={"small"}
              appearance={"ghost"}
              onPress={auditStore.refresh}
            >
              {"Не удалось обновить — повторить"}
            </Button>
          ) : null
        }
      />
    </Container>
  );
});

const styles = StyleSheet.create({ content: { padding: 8, gap: 8 } });
