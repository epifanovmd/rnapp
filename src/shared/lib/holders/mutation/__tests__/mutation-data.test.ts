import { type IApiResponse, RequestStatus } from "../../holder.types";
import { MutationHolder } from "../mutation-holder";

const manual = () => {
  const calls: ((value: IApiResponse<number>) => void)[] = [];
  const pending = () =>
    new Promise<IApiResponse<number>>(resolve => {
      calls.push(resolve);
    });

  return { calls, pending };
};

describe("MutationHolder data and run()", () => {
  it("run() never changes data; a finished mutate publishes it at once", async () => {
    const { calls, pending } = manual();
    const holder = new MutationHolder<number, number>({ mutationFn: pending });

    const first = holder.mutate(0);

    calls[0]({ data: 0 });
    await first;

    const mutation = holder.mutate(1);
    const run = holder.run(pending);

    calls[1]({ data: 1 });
    await mutation;
    expect(holder.data).toBe(1);
    expect(holder.isLoading).toBe(true);

    calls[2]({ data: 42 });
    expect((await run).data).toBe(42);
    expect(holder.data).toBe(1);
    expect(holder.status).toBe(RequestStatus.Success);
  });

  it("shows the result of a call that finished while nothing else is running", async () => {
    const { calls, pending } = manual();
    const holder = new MutationHolder<number, number>({ mutationFn: pending });

    const first = holder.mutate(1);
    const second = holder.mutate(2);

    calls[1]({ error: { message: "canceled", isCanceled: true } });
    await second;
    expect(holder.status).toBe(RequestStatus.Idle);

    calls[0]({ error: { message: "bad" } });
    await first;
    expect(holder.status).toBe(RequestStatus.Error);
    expect(holder.error).toEqual({ message: "bad" });

    holder.mutate(3);
    holder.cancel();
    expect(holder.error).toEqual({ message: "bad" });
  });

  it("does not let an older mutate overwrite newer data", async () => {
    const { calls, pending } = manual();
    const holder = new MutationHolder<number, number>({ mutationFn: pending });

    const older = holder.mutate(1);
    const newer = holder.mutate(2);

    calls[1]({ data: 2 });
    await newer;
    calls[0]({ data: 1 });
    await older;

    expect(holder.data).toBe(2);
  });
});
