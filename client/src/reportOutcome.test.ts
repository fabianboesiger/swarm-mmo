import { describe, it, expect, vi, beforeEach } from "vitest";
import { TimeoutError } from "./timeout";

const showToast = vi.fn();
const recoverFromHumanCheck = vi.fn();
vi.mock("./toast", () => ({ showToast: (...a: unknown[]) => showToast(...a) }));
vi.mock("./attestation", () => ({
  isHumanCheckError: (e: unknown) => String((e as Error)?.message ?? e).includes("human_check_required"),
  recoverFromHumanCheck: () => recoverFromHumanCheck(),
}));

const { reportOutcome, serverReason } = await import("./reportOutcome");

beforeEach(() => {
  showToast.mockReset();
  recoverFromHumanCheck.mockReset();
});

describe("reportOutcome", () => {
  it("toasts the ok line and runs onOk when the call lands", async () => {
    const onOk = vi.fn();
    const onFail = vi.fn();
    expect(await reportOutcome(Promise.resolve(), { ok: "Done", fail: "Nope", onOk, onFail })).toBe(true);
    expect(showToast).toHaveBeenCalledWith("Done");
    expect(onOk).toHaveBeenCalledOnce();
    expect(onFail).not.toHaveBeenCalled();
  });

  it("stays quiet on success without an ok line", async () => {
    await reportOutcome(Promise.resolve(), { fail: "Nope" });
    expect(showToast).not.toHaveBeenCalled();
  });

  it("toasts the fail line as an error and runs onFail on a refusal", async () => {
    const onFail = vi.fn();
    expect(await reportOutcome(Promise.reject(new Error("clan full")), { fail: "Nope", onFail })).toBe(false);
    expect(showToast).toHaveBeenCalledWith("Nope", "error");
    expect(onFail).toHaveBeenCalledOnce();
  });

  it("prefers the specific refusal line when failFor gives one", async () => {
    const failFor = (e: unknown) => (String((e as Error).message) === "chat_rate_limited" ? "Slow" : undefined);
    await reportOutcome(Promise.reject(new Error("chat_rate_limited")), { fail: "Nope", failFor });
    expect(showToast).toHaveBeenLastCalledWith("Slow", "error");
    await reportOutcome(Promise.reject(new Error("other")), { fail: "Nope", failFor });
    expect(showToast).toHaveBeenLastCalledWith("Nope", "error");
  });

  it("hands a browser-check refusal to the re-solve instead of toasting", async () => {
    await reportOutcome(Promise.reject(new Error("human_check_required")), { fail: "Nope" });
    expect(recoverFromHumanCheck).toHaveBeenCalledOnce();
    expect(showToast).not.toHaveBeenCalled();
  });
});

describe("serverReason", () => {
  it("passes on the server's wording and keeps a timeout's own message out of the toast",  () => {
    expect(serverReason(new Error("already reported"))).toBe("already reported");
    expect(serverReason(new TimeoutError("reducer call", 20_000))).toBeUndefined();
    expect(serverReason("odd")).toBeUndefined();
  });
});
