import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

import { buildAll } from "../../scripts/build-clash-scripts.mjs";
import { runGlobalExtend } from "../../config/clash/src/global-extend.mjs";
import { runProfileExtend } from "../../config/clash/src/profile-extend.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..", "..");

function loadStandaloneMain(relativePath) {
  const filePath = path.join(repoRoot, relativePath);
  const code = fs.readFileSync(filePath, "utf8");
  const warnings = [];
  const context = vm.createContext({
    console: {
      warn: (msg) => warnings.push(msg),
      log: () => {},
      error: () => {},
    },
  });
  vm.runInContext(code, context, { filename: filePath });
  return { main: context.main, warnings };
}

test("generated standalone scripts match modular source files", () => {
  const { outOfDate } = buildAll({ check: true });
  assert.deepEqual(outOfDate, []);
});

test("full Verge 4-stage pipeline runs end-to-end across generated standalone scripts", () => {
  const globalScript = loadStandaloneMain(
    "config/clash/global-extend-script.js",
  );
  const profileScript = loadStandaloneMain(
    "config/clash/profile-extend-script.js",
  );

  // Stage 1: profile + global-extend-config.yaml merged
  const config = {
    dns: { "existing-field": "keep-me" },
    proxies: [
      { name: "HK-01" },
      { name: "US-01" },
      { name: "JP-01" },
      { name: "KR-01" },
      { name: "US-IPv6" },
    ],
    "proxy-groups": [
      { name: "🔰 手动选择", type: "select", proxies: ["HK-01", "US-01"] },
      { name: "国内直连", type: "select", proxies: ["DIRECT"] },
    ],
    "rule-providers": {
      AD: { type: "http" },
      GameDirect: { type: "http" },
      OpenAI: { type: "http" },
      Apple: { type: "http" },
      Spotify: { type: "http" },
      Streaming: { type: "http" },
      Unused: { type: "http" },
    },
    rules: [
      "DOMAIN-SUFFIX,google.com,🔰 手动选择",
      "DOMAIN-SUFFIX,qq.com,国内直连",
      "MATCH,🔰 手动选择",
    ],
  };

  // Stage 2: global-extend-script.js
  globalScript.main(config, "CLOUD");

  assert.equal(config.dns["existing-field"], "keep-me");
  assert.equal(config.dns["enhanced-mode"], "fake-ip");
  assert.equal(config.sniffer.enable, true);
  assert.deepEqual(Array.from(config.sniffer.sniff.QUIC.ports), [443]);
  assert.equal(config["rule-providers"].Unused, undefined);
  assert.ok(config["rule-providers"].AD);
  assert.ok(config["rule-providers"].OpenAI);
  assert.ok(config["rule-providers"].Apple);
  assert.ok(config["rule-providers"].Spotify);
  assert.ok(config["rule-providers"].Streaming);
  assert.equal(config.rules[0], "RULE-SET,AD,REJECT");
  const appleRuleIndex = config.rules.indexOf("RULE-SET,Apple,🍎 Apple");
  assert.ok(appleRuleIndex >= 0);
  assert.equal(config.rules[appleRuleIndex + 1], "RULE-SET,Spotify,🎧 Spotify");
  assert.equal(config.rules[appleRuleIndex + 2], "RULE-SET,Streaming,🚀 节点选择");
  const appleGroup = config["proxy-groups"].find((g) => g.name === "🍎 Apple");
  assert.deepEqual(Array.from(appleGroup.proxies), ["DIRECT", "🗽 US"]);

  // Stage 3: profile-extend-config.yaml merged (adds proxy-providers)
  config["proxy-providers"] = {
    sample: {
      type: "http",
      url: "https://example.com/sub.yaml",
      override: {
        "additional-prefix": "[sample] ",
      },
    },
  };

  // Stage 4: profile-extend-script.js
  profileScript.main(config, "CLOUD");

  assert.equal(config["proxy-providers"].sample.interval, 86400);
  assert.equal(config["proxy-providers"].sample.proxy, "DIRECT");
  assert.equal(config["proxy-providers"].sample["health-check"].enable, true);

  const mainGroup = config["proxy-groups"].find((g) => g.name === "🚀 节点选择");
  const usGroup = config["proxy-groups"].find((g) => g.name === "🗽 US");
  const jpGroup = config["proxy-groups"].find((g) => g.name === "🗼 JP");
  const hkGroup = config["proxy-groups"].find((g) => g.name === "🇭🇰 香港");

  assert.deepEqual(Array.from(mainGroup.use), ["sample"]);
  assert.ok(mainGroup.filter.startsWith("(?i)^(?:\\[sample\\] )"));

  assert.deepEqual(Array.from(usGroup.use), ["sample"]);
  assert.equal(usGroup["empty-fallback"], "REJECT");
  assert.deepEqual(Array.from(jpGroup.use), ["sample"]);
  assert.equal(jpGroup["empty-fallback"], "REJECT");

  // HK explicitly opts out of external proxy providers
  assert.equal(hkGroup.use, undefined);
  assert.equal(hkGroup.filter, undefined);

  // Verify KR is recognized by the unified filter (no drift between global & profile)
  const mainFilterRegex = new RegExp(mainGroup.filter.slice(4), "i");
  assert.equal(mainFilterRegex.test("[sample] KR-01"), true);
  assert.equal(mainFilterRegex.test("[sample] US-IPv6-01"), false);
  assert.equal(globalScript.warnings.length, 0);
  assert.equal(profileScript.warnings.length, 0);
});

test("runGlobalExtend and runProfileExtend support injected options and warning hooks", () => {
  const warnings = [];
  const config = {
    proxies: [{ name: "JP-01" }],
    "proxy-groups": [],
    rules: [],
  };

  runGlobalExtend(config, "TEST", {
    dnsOverrides: { "custom-dns": true },
    onWarn: (msg) => warnings.push(msg),
  });
  assert.equal(config.dns["custom-dns"], true);

  config["proxy-providers"] = { ext: { type: "http" } };
  runProfileExtend(config, "TEST", {
    dnsOverrides: { "profile-dns": true },
    onWarn: (msg) => warnings.push(msg),
  });
  assert.equal(config.dns["profile-dns"], true);
  assert.ok(warnings.length > 0);
});
