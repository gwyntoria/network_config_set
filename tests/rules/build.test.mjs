import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const header = "# NAME: Example\n# UPDATED: 2026-01-01\n\n";
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "build-rules-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "rules/src"), { recursive: true });
  mkdirSync(join(root, "scripts"));
  const script = join(root, "scripts/build-rules.mjs");
  copyFileSync(
    new URL("../../scripts/build-rules.mjs", import.meta.url),
    script,
  );
  const path = (file) => join(root, "rules", file);
  function run(error, ...args) {
    const { status, stderr } = spawnSync(process.execPath, [script, ...args], {
      encoding: "utf8",
    });
    assert.equal(status, error ? 1 : 0, stderr);
    if (error) assert.match(stderr, error);
  }
  return {
    run,
    path,
    source: (name, body) =>
      writeFileSync(path(`src/${name}.list`), header + body),
    read: (file) => readFileSync(path(file), "utf8"),
  };
}

test("output sections, policies, platform filters and IP options are independent", (t) => {
  const { source, read, run } = fixture(t);
  source(
    "game",
    `@clash-output game-a
# first
DOMAIN,example.com
@qx-policy HK
@clash PROCESS-NAME,game.exe
@qx USER-AGENT,Game*
@clash-output game-b
IP-CIDR6,2001:db8::/32
@qx-policy direct
IP-CIDR,192.0.2.0/24,no-resolve`,
  );
  run();
  const a = read("clash/game-a.yaml");
  assert.match(
    a,
    /# TOTAL: 2\npayload:\n  # first\n  - DOMAIN,example.com\n  - PROCESS-NAME,game.exe\n$/,
  );
  assert.match(
    read("clash/game-b.yaml"),
    /payload:\n  - IP-CIDR6,2001:db8::\/32,no-resolve\n  - IP-CIDR,192.0.2.0\/24,no-resolve\n$/,
  );
  const qx = read("quantumult-x/game.list");
  assert.match(qx, /# TOTAL: 4/);
  assert.deepEqual(
    qx.split("\n").filter((s) => s && !s.startsWith("#")),
    [
      "HOST,example.com,proxy",
      "USER-AGENT,Game*,HK",
      "IP6-CIDR,2001:db8::/32,HK,no-resolve",
      "IP-CIDR,192.0.2.0/24,direct,no-resolve",
    ],
  );
  run(null, "--check");
});

test("invalid sources and collisions fail before writing any output", (t) => {
  const { path, run, source } = fixture(t);
  source("a", "DOMAIN,example.com");
  for (const [line, error] of [
    ["USER-AGENT,bad", /unsupported/],
    ["@not-valid abc", /unsupported/],
    ["DOMAIN,", /value/],
    ["IP-CIDR,example.com/32", /CIDR/],
    ["IP-CIDR6,::/129", /CIDR/],
    ["DOMAIN,example.org,direct", /options/],
    ["DOMAIN,x\nDOMAIN,x", /duplicate/],
    ["@clash-output ../a", /invalid output/],
    ["@clash-output a\nDOMAIN,b", /conflict/],
  ]) {
    source("b", line);
    run(error);
    assert.equal(existsSync(path("clash/a.yaml")), false);
  }
});

test("check mode never writes, manual files are protected and stale outputs are reported", (t) => {
  const { source, read, run, path } = fixture(t);
  source("a", "DOMAIN,original.test");
  run(/build-rules/, "--check");
  assert.equal(existsSync(path("clash/a.yaml")), false);
  run();
  const original = read("clash/a.yaml");
  source("a", "DOMAIN,new.test");
  run(/build-rules/, "--check");
  assert.equal(read("clash/a.yaml"), original);
  run();
  assert.match(read("clash/a.yaml"), /new.test/);
  writeFileSync(path("clash/manual.yaml"), "manual");
  source("manual", "DOMAIN,manual.test");
  run(/manual file/);
  assert.equal(read("clash/manual.yaml"), "manual");
  rmSync(path("src/manual.list"));
  rmSync(path("src/a.list"));
  run(/orphaned/, "--check");
});
