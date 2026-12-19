import { RequestStatus } from "../../holder.types";
import { DirectionalRequest } from "../directional-request";

describe("DirectionalRequest", () => {
  it("goes through loading, success and error", () => {
    const direction = new DirectionalRequest();

    direction.start();
    expect(direction.isLoading).toBe(true);

    direction.succeed();
    expect(direction.status).toBe(RequestStatus.Success);

    direction.fail({ message: "boom" });
    expect(direction.isError).toBe(true);
    expect(direction.error).toEqual({ message: "boom" });

    direction.start();
    expect(direction.error).toBeNull();
  });

  it("cancel() keeps the previous error, clear() drops it", () => {
    const direction = new DirectionalRequest();

    direction.fail({ message: "boom" });
    direction.cancel();
    expect(direction.status).toBe(RequestStatus.Idle);
    expect(direction.error).toEqual({ message: "boom" });

    direction.clear();
    expect(direction.status).toBe(RequestStatus.Idle);
    expect(direction.error).toBeNull();
  });
});
