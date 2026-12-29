import test from "node:test";
import assert from "node:assert/strict";

import { createProxyMatcher } from "../../config/clash/src/proxy-matcher.mjs";
import {
  proxyMatchers,
  proxyRegions,
  includedProxyNameRules,
  excludedProxyNameRules,
} from "../../config/clash/src/shared-policy-config.mjs";

function compileMihomoFilter(pattern) {
  if (pattern.startsWith("(?i)")) {
    return new RegExp(pattern.slice(4), "i");
  }
  return new RegExp(pattern);
}

test("proxy-matcher classifies regions by priority and checks ASCII code boundaries", () => {
  const matcher = createProxyMatcher({
    proxyMatchers,
    proxyRegions,
    includedProxyNameRules,
    excludedProxyNameRules,
  });

  assert.equal(matcher.warnings.length, 0);
  // JP precedes US in proxyRegions
  assert.equal(matcher.classifyRegion("日本-美国专线")?.id, "JP");
  assert.equal(matcher.classifyRegion("US-01")?.id, "US");
  assert.equal(matcher.classifyRegion("RUS-01"), null);
  assert.equal(matcher.classifyRegion("Plus-01"), null);
  assert.equal(matcher.classifyRegion("UKR-01"), null);
  assert.equal(matcher.classifyRegion("SG 狮城 02")?.id, "SG");
});

test("proxy-matcher enforces blacklist over whitelist and preserves region-ranked stability", () => {
  const matcher = createProxyMatcher({
    proxyMatchers,
    proxyRegions,
    includedProxyNameRules,
    excludedProxyNameRules,
  });

  const proxies = [
    { name: "HK-02" },
    { name: "US-IPv6-01" },
    { name: "UK-London-01" },
    { name: "JP-01" },
    { name: "RUS-01" },
    { name: "US-01" },
    { name: "HK-01" },
    { name: "KR-Seoul" },
    { name: "JP-02" },
  ];

  const { keptProxyNames, allProxyCount } = matcher.filterAndSortProxies(proxies);

  assert.equal(allProxyCount, proxies.length);
  assert.deepEqual(keptProxyNames, [
    "JP-01",
    "JP-02",
    "US-01",
    "KR-Seoul",
    "HK-02",
    "HK-01",
    "UK-London-01",
  ]);
});

test("proxy-matcher allows all non-excluded nodes when whitelist is empty and warns on unknown IDs", () => {
  const matcher = createProxyMatcher({
    proxyMatchers,
    proxyRegions: ["JP", "NO_SUCH_REGION"],
    includedProxyNameRules: [],
    excludedProxyNameRules: ["V6"],
  });

  assert.equal(matcher.warnings.length, 1);
  assert.match(matcher.warnings[0], /NO_SUCH_REGION/);
  assert.equal(matcher.shouldKeepProxy("DE-Frankfurt-01"), true);
  assert.equal(matcher.shouldKeepProxy("DE-IPv6-01"), false);
});

test("proxy-matcher JS predicates and Mihomo regexp2 provider filters have full parity", () => {
  const matcher = createProxyMatcher({
    proxyMatchers,
    proxyRegions,
    includedProxyNameRules,
    excludedProxyNameRules,
  });

  // Intentionally include colliding prefixes and a prefix containing a region code ("US")
  const prefixes = ["[US] ", "[US] [VIP] "];
  const mainFilter = compileMihomoFilter(matcher.buildProviderFilter(prefixes));
  const jpFilter = compileMihomoFilter(
    matcher.buildProviderFilter(prefixes, "JP"),
  );
  const usFilter = compileMihomoFilter(
    matcher.buildProviderFilter(prefixes, "US"),
  );
  const hkFilter = compileMihomoFilter(
    matcher.buildProviderFilter(prefixes, "HK"),
  );

  const sampleNodeNames = [
    "东京 01",
    "日本-美国 01",
    "US-01",
    "US-IPv6-01",
    "RUS-01",
    "KR-01",
    "SG-01",
    "HK-01",
    "UK-01",
    "DE-01",
    "SG-HK-专线",
  ];

  for (const prefix of prefixes) {
    for (const nodeName of sampleNodeNames) {
      const fullName = `${prefix}${nodeName}`;
      const expectedKept = matcher.shouldKeepProxy(nodeName);
      const regionId = matcher.classifyRegion(nodeName)?.id ?? null;

      assert.equal(
        mainFilter.test(fullName),
        expectedKept,
        `main filter mismatch for "${fullName}"`,
      );
      assert.equal(
        jpFilter.test(fullName),
        expectedKept && regionId === "JP",
        `JP filter mismatch for "${fullName}"`,
      );
      assert.equal(
        usFilter.test(fullName),
        expectedKept && regionId === "US",
        `US filter mismatch for "${fullName}"`,
      );
      assert.equal(
        hkFilter.test(fullName),
        expectedKept && regionId === "HK",
        `HK filter mismatch for "${fullName}"`,
      );
    }
  }

  // Unknown region ID produces an unsatisfiable pattern
  assert.equal(matcher.buildProviderFilter(prefixes, "UNKNOWN"), "(?!)");
});
