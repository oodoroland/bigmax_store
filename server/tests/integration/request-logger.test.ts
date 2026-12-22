import { Writable } from "node:stream";
import express from "express";
import { pino } from "pino";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { requestLogger } from "../../src/http/middleware/request-logger.js";

interface LogLine {
  ip?: string;
  upstreamRequestId?: string;
  req: { id: string; url: string };
}

/** Minimal app with the real request logger, capturing log lines in memory. */
function appWithCapturedLogs(trustProxyHops: number) {
  const lines: LogLine[] = [];
  const sink = new Writable({
    write(chunk: Buffer, _encoding, done) {
      lines.push(JSON.parse(chunk.toString()) as LogLine);
      done();
    },
  });
  const app = express();
  app.set("trust proxy", trustProxyHops);
  app.use(requestLogger(pino(sink)));
  app.get("/ping", (_req, res) => {
    res.send("ok");
  });
  return { app, lines };
}

describe("request logger", () => {
  it("logs the client IP from the trusted proxy hop", async () => {
    const { app, lines } = appWithCapturedLogs(1);
    await request(app).get("/ping").set("X-Forwarded-For", "203.0.113.9");
    expect(lines[0]?.ip).toBe("203.0.113.9");
  });

  it("ignores X-Forwarded-For when no proxy is trusted", async () => {
    const { app, lines } = appWithCapturedLogs(0);
    await request(app).get("/ping").set("X-Forwarded-For", "203.0.113.9");
    expect(lines[0]?.ip).not.toBe("203.0.113.9");
    expect(lines[0]?.ip).toMatch(/127\.0\.0\.1|::1/);
  });

  it("only trusts the configured number of hops (a spoofed left entry is ignored)", async () => {
    const { app, lines } = appWithCapturedLogs(1);
    await request(app).get("/ping").set("X-Forwarded-For", "6.6.6.6, 203.0.113.9");
    expect(lines[0]?.ip).toBe("203.0.113.9");
  });

  it("keeps a well-formed inbound id only as upstreamRequestId", async () => {
    const { app, lines } = appWithCapturedLogs(0);
    const res = await request(app).get("/ping?token=secret").set("X-Request-Id", "edge-req-12345");
    expect(lines[0]?.upstreamRequestId).toBe("edge-req-12345");
    expect(lines[0]?.req.id).toBe(res.headers["x-request-id"]);
    expect(lines[0]?.req.id).not.toBe("edge-req-12345");
    expect(lines[0]?.req.url).toBe("/ping");
  });

  it("drops a malformed inbound id entirely", async () => {
    const { app, lines } = appWithCapturedLogs(0);
    await request(app).get("/ping").set("X-Request-Id", "bad id <script>forged</script>");
    expect(lines[0]?.upstreamRequestId).toBeUndefined();
  });
});
