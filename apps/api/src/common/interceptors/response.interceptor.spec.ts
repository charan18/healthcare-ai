import { type CallHandler, type ExecutionContext } from "@nestjs/common";
import { of } from "rxjs";

import { ResponseInterceptor } from "./response.interceptor";

describe("ResponseInterceptor", () => {
  it("wraps payloads in the ApiResponse envelope", (done) => {
    const interceptor = new ResponseInterceptor<unknown>();

    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ id: "req-123", headers: {} }),
      }),
    } as unknown as ExecutionContext;

    const handler: CallHandler = { handle: () => of({ status: "ok" }) };

    interceptor.intercept(context, handler).subscribe((result) => {
      expect(result.success).toBe(true);
      expect(result.data).toEqual({ status: "ok" });
      expect(result.meta.requestId).toBe("req-123");
      expect(result.meta.version).toBe("v1");
      done();
    });
  });
});
