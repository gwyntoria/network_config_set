import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(
  new URL("../../scripts/sync-openai-voice.py", import.meta.url),
);
const marker =
  "# ChatGPT Voice IP Ranges · https://openai.com/chatgpt-voice.json · ";
const source = `# NAME: OpenAI
# UPDATED: 2024-01-01

DOMAIN-SUFFIX,openai.com
${marker}2024-01-01T00:00:00Z
IP-CIDR,8.8.4.4/32,no-resolve
`;
const snapshot = {
  creationTime: "2024-02-01T08:00:00+08:00",
  prefixes: [
    { ipv6Prefix: "2606:4700:4700::1111/128" },
    { ipv4Prefix: "8.8.8.8/32" },
    { ipv4Prefix: "1.1.1.1/32" },
  ],
};

function sync(t, input, initial = source) {
  const root = mkdtempSync(join(tmpdir(), "openai-sync-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "rules/src"), { recursive: true });
  const path = join(root, "rules/src/openai.list");
  writeFileSync(path, initial);
  // Exercise the real parser and writer without invoking the network entry point.
  const code = `
import json, runpy, sys
from pathlib import Path
runpy.run_path(sys.argv[1])["sync"](json.load(sys.stdin), Path.cwd())
`;
  const result = spawnSync("python3", ["-c", code, script], {
    cwd: root,
    input: JSON.stringify(input),
    encoding: "utf8",
  });
  if (result.error) throw result.error;
  assert.deepEqual(readdirSync(join(root, "rules")), ["src"]);
  return { ...result, content: readFileSync(path, "utf8") };
}

test("OpenAI sync updates only the shared source and orders both IP families", (t) => {
  const before = new Date().toISOString().slice(0, 10);
  const { status, stderr, content } = sync(t, snapshot);
  assert.equal(status, 0, stderr);
  const date = content.match(/^# UPDATED: (.+)$/m)?.[1];
  assert.ok([before, new Date().toISOString().slice(0, 10)].includes(date));
  assert.equal(
    content,
    `# NAME: OpenAI
# UPDATED: ${date}

DOMAIN-SUFFIX,openai.com
${marker}2024-02-01T00:00:00Z
IP-CIDR,1.1.1.1/32,no-resolve
IP-CIDR,8.8.8.8/32,no-resolve
IP-CIDR6,2606:4700:4700::1111/128,no-resolve
`,
  );
  const repeated = sync(t, snapshot, content);
  assert.equal(repeated.status, 0, repeated.stderr);
  assert.equal(repeated.content, content);
});

test("OpenAI sync ignores older or conflicting same-time snapshots", (t) => {
  for (const creationTime of ["2023-12-31T23:59:59Z", "2024-01-01T00:00:00Z"]) {
    const { status, stderr, content } = sync(t, { ...snapshot, creationTime });
    assert.equal(status, 0, stderr);
    assert.equal(content, source);
  }
});

test("OpenAI sync rejects unsafe replacements without changing the source", (t) => {
  for (const [input, initial, error] of [
    [{ ...snapshot, prefixes: [] }, source, /non-empty prefixes/],
    [snapshot, source + "DOMAIN,example.org\n", /unexpected entry/],
    [snapshot, source.replace("# UPDATED", "# DATE"), /UPDATED field/],
  ]) {
    const { status, stderr, content } = sync(t, input, initial);
    assert.equal(status, 1);
    assert.match(stderr, error);
    assert.equal(content, initial);
  }
});
