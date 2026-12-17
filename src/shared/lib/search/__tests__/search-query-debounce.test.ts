import { createSearchQueryDebounce } from "../search-query-debounce";

describe("createSearchQueryDebounce", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("отдаёт последний запрос после паузы", () => {
    const flush = jest.fn();
    const debounce = createSearchQueryDebounce(250, flush);

    debounce.push("а");
    jest.advanceTimersByTime(200);
    debounce.push("ан");
    jest.advanceTimersByTime(249);
    expect(flush).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(flush).toHaveBeenCalledTimes(1);
    expect(flush).toHaveBeenCalledWith("ан");
  });

  it("пустой запрос — сразу и отменяет ожидающий", () => {
    const flush = jest.fn();
    const debounce = createSearchQueryDebounce(250, flush);

    debounce.push("а");
    debounce.push("");
    expect(flush).toHaveBeenCalledWith("");

    jest.advanceTimersByTime(300);
    expect(flush).toHaveBeenCalledTimes(1);
  });

  it("cancel снимает отложенный запрос", () => {
    const flush = jest.fn();
    const debounce = createSearchQueryDebounce(250, flush);

    debounce.push("а");
    debounce.cancel();
    jest.advanceTimersByTime(300);

    expect(flush).not.toHaveBeenCalled();
  });
});
