import { FILE_PERMISSIONS, IFileStore } from "@entities/file";
import { IUserStore } from "@entities/user";
import { useDeleteFile } from "@features/delete-file";
import type { IFileDto } from "@shared/api/gen/main/model";
import { Button, Container, Spinner, Text } from "@shared/ui";
import { observer } from "mobx-react-lite";
import React, { FC, useCallback, useEffect } from "react";
import { FlatList, ListRenderItem, StyleSheet } from "react-native";

import { FileRow } from "./FileRow";
import { FilesHeader } from "./FilesHeader";

const keyExtractor = (file: IFileDto) => file.id;

/**
 * Файлы: свои или (с правом `file:view` на все) все, загрузка и удаление.
 * Кнопка удаления — только у файлов, которые право `file:delete` позволяет удалить.
 */
export const Files: FC = observer(() => {
  const fileStore = IFileStore.useInstance();
  const userStore = IUserStore.useInstance();
  const deleteFile = useDeleteFile();
  const holder = fileStore.filesHolder;

  useEffect(() => {
    fileStore.load();

    // Список всех файлов — только на этом экране; выбор аватара берёт свои.
    return () => {
      fileStore.setMine(true);
    };
  }, [fileStore]);

  const onDelete = useCallback(
    (file: IFileDto) => {
      deleteFile(file);
    },
    [deleteFile],
  );

  const renderItem = useCallback<ListRenderItem<IFileDto>>(
    ({ item }) => (
      <FileRow
        file={item}
        onDelete={
          userStore.canOn(FILE_PERMISSIONS.DELETE, [item.ownerId])
            ? onDelete
            : undefined
        }
      />
    ),
    [onDelete, userStore],
  );

  return (
    <Container>
      <FlatList
        data={fileStore.files}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        extraData={userStore.permissions}
        contentContainerStyle={styles.content}
        ListHeaderComponent={FilesHeader}
        refreshing={holder.isRefreshing}
        onRefresh={fileStore.refresh}
        onEndReached={fileStore.loadMore}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          holder.isLoading ? (
            <Spinner size={32} />
          ) : (
            <Text textAlign={"center"} color={"textSecondary"}>
              {holder.isError ? holder.error?.message : "Файлов нет"}
            </Text>
          )
        }
        ListFooterComponent={
          holder.isLoadingMore ? (
            <Spinner size={24} />
          ) : holder.isLoadMoreError ? (
            <Button
              size={"small"}
              appearance={"ghost"}
              onPress={fileStore.loadMore}
            >
              {"Не удалось загрузить — повторить"}
            </Button>
          ) : holder.isError && fileStore.files.length > 0 ? (
            // Ошибка обновления непустого списка: ListEmptyComponent её не покажет.
            <Button
              size={"small"}
              appearance={"ghost"}
              onPress={fileStore.refresh}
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
