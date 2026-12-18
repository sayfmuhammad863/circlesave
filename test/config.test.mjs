import test from "node:test";
import assert from "node:assert/strict";
import { BACKEND_BASE, PI_SANDBOX } from "../src/config.mjs";

test("config types are sane", () => {
  assert.equal(typeof PI_SANDBOX, "boolean");
  assert.equal(typeof BACKEND_BASE, "string");
  assert.ok(!BACKEND_BASE.endsWith("/"), "BACKEND_BASE must have no trailing slash");
});

test("production requires a deployed https backend", () => {
  if (!PI_SANDBOX) {
    assert.match(BACKEND_BASE, /^https:\/\//,
      "PI_SANDBOX=false without https BACKEND_BASE would strand real payments");
  }
});
