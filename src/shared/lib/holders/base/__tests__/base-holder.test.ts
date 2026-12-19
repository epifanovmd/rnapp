import { when } from "mobx";

import { CollectionHolder } from "../../collection/collection-holder";
import { EntityHolder } from "../../entity/entity-holder";
import {
  HolderStatus,
  type IApiResponse,
  type IHolderError,
} from "../../holder.types";

interface IValidationError extends IHolderError {
  fields: Record<string, string>;
}

describe("BaseHolder", () => {
  it("turns an exception while applying a response into an error", async () => {
    const holder = new CollectionHolder<number>();

    const result = await holder.fromApi(
      async () => ({ data: { items: [] } }),
      () => {
        throw new Error("map");
      },
    );

    expect(result).toEqual({
      data: null,
      error: { message: "map", status: undefined, code: undefined },
      isCanceled: false,
    });
    expect(holder.status).toBe(HolderStatus.Error);

    holder.cancel();
    expect(holder.status).toBe(HolderStatus.Error);
  });

  it("restores the state when cancel() of the promise throws", () => {
    const holder = new EntityHolder<string>({
      queryFn: () =>
        Object.assign(new Promise<IApiResponse<string>>(() => undefined), {
          cancel: () => {
            throw new Error("cancel failed");
          },
        }),
    });

    holder.load();

    expect(() => holder.cancel()).not.toThrow();
    expect(holder.status).toBe(HolderStatus.Idle);
  });

  it("types a thrown error as the base holder error", async () => {
    const holder = new EntityHolder<string, void, IValidationError>({
      queryFn: async () => {
        throw new Error("thrown");
      },
    });

    const { error } = await holder.load();

    // @ts-expect-error брошенное исключение не содержит полей подтипа
    expect(error?.fields).toBeUndefined();
    expect(holder.error?.message).toBe("thrown");
  });

  it("a reaction to the start of a request can cancel it", async () => {
    let signal!: AbortSignal;
    const holder = new EntityHolder<string>({
      queryFn: async (_, context) => {
        signal = context.signal;

        return { data: "x" };
      },
    });
    const dispose = when(
      () => holder.isLoading,
      () => holder.cancel(),
    );

    expect((await holder.load()).isCanceled).toBe(true);
    expect(signal.aborted).toBe(true);
    expect(holder.isIdle).toBe(true);
    dispose();
  });
});
