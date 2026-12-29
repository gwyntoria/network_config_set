import test from "node:test";
import assert from "node:assert/strict";

import { createProxyMatcher } from "../../config/clash/src/proxy-matcher.mjs";
import { rebuildProxyGroups } from "../../config/clash/src/proxy-group-rebuilder.mjs";
import {
  proxyMatchers,
  proxyRegions,
  includedProxyNameRules,
  excludedProxyNameRules,
  mainProxyGroup,
  regionProxyGroups,
} from "../../config/clash/src/shared-policy-config.mjs";
import {
  profilePolicyMap,
  proxyPolicyCandidates,
  selectProxyGroups,
} from "../../config/clash/src/global-policy-config.mjs";

const basePolicyConfig = {
  profilePolicyMap,
  proxyPolicyCandidates,
  mainProxyGroup,
  regionProxyGroups,
  selectProxyGroups,
};

function createDefaultMatcher() {
  return createProxyMatcher({
    proxyMatchers,
    proxyRegions,
    includedProxyNameRules,
    excludedProxyNameRules,
  });
}

test("rebuildProxyGroups identifies original main group, wrapper groups, and orders rebuilt groups", () => {
  const proxies = [
    { name: "HK-01" },
    { name: "US-01" },
    { name: "JP-01" },
    { name: "US-IPv6" },
  ];
  const originalGroups = [
    { name: "直连包装", type: "select", proxies: ["DIRECT", "🔰 手动选择"] },
    { name: "广告拦截", type: "select", proxies: ["REJECT", "DIRECT"] },
    {
      name: "🔰 手动选择",
      type: "select",
      proxies: ["HK-01", "US-01"],
      use: ["existing-provider"],
    },
  ];

  const result = rebuildProxyGroups({
    proxies,
    originalGroups,
    profileName: "CLOUD",
    policyConfig: basePolicyConfig,
    matcher: createDefaultMatcher(),
  });

  assert.equal(result.originalMainGroupName, "🔰 手动选择");
  assert.equal(result.wrapperGroupPolicyMap.get("直连包装"), "DIRECT");
  assert.equal(result.wrapperGroupPolicyMap.get("广告拦截"), "REJECT");
  assert.equal(result.wrapperGroupPolicyMap.has("🔰 手动选择"), false);

  // Order: main -> region (US, JP, HK) -> service groups
  assert.deepEqual(
    result.proxyGroups.slice(0, 4).map((group) => group.name),
    ["🚀 节点选择", "🗽 US", "🗼 JP", "🇭🇰 香港"],
  );

  const mainGroup = result.proxyGroups[0];
  assert.deepEqual(mainGroup.proxies, ["JP-01", "US-01", "HK-01"]);
  assert.deepEqual(mainGroup.use, ["existing-provider"]);

  const tiktokGroup = result.proxyGroups.find((g) => g.name === "🎵 TikTok");
  assert.deepEqual(tiktokGroup.proxies, ["🗽 US", "🗼 JP"]);

  const aiGroup = result.proxyGroups.find((g) => g.name === "🔮 AI");
  assert.deepEqual(aiGroup.proxies, ["🚀 节点选择", "🗽 US", "🗼 JP"]);

  const bilibiliGroup = result.proxyGroups.find(
    (g) => g.name === "📺 哔哩哔哩",
  );
  assert.deepEqual(bilibiliGroup.proxies, ["DIRECT", "🇭🇰 香港"]);

  const appleGroup = result.proxyGroups.find((g) => g.name === "🍎 Apple");
  assert.deepEqual(appleGroup.proxies, ["DIRECT", "🗽 US"]);

  const youtubeIndex = result.proxyGroups.findIndex((g) => g.name === "📺 YouTube");
  const spotifyGroup = result.proxyGroups[youtubeIndex + 1];
  assert.equal(spotifyGroup.name, "🎧 Spotify");
  assert.deepEqual(spotifyGroup.proxies, ["🚀 节点选择", "🗽 US", "🗼 JP", "DIRECT"]);
  assert.deepEqual(
    result.proxyGroups.slice(4).map((group) => group.name),
    selectProxyGroups.map((group) => group.name),
  );
});

test("rebuildProxyGroups skips empty regions, omits missing options, and falls back to DIRECT when empty", () => {
  const result = rebuildProxyGroups({
    proxies: [{ name: "DE-01" }], // filtered out by whitelist
    originalGroups: [{ name: "CustomOutbound", type: "url-test", proxies: ["DE-01"] }],
    profileName: "UNKNOWN",
    policyConfig: basePolicyConfig,
    matcher: createDefaultMatcher(),
  });

  assert.equal(result.originalMainGroupName, "CustomOutbound");
  assert.deepEqual(result.proxyGroups[0].proxies, ["DIRECT"]);

  // US, JP, HK region groups were skipped; TikTok and PayPal (includeMainPolicy: false) also skipped
  assert.equal(result.groupNames.has("🗽 US"), false);
  assert.equal(result.groupNames.has("🗼 JP"), false);
  assert.equal(result.groupNames.has("🇭🇰 香港"), false);
  assert.equal(result.groupNames.has("🎵 TikTok"), false);
  assert.equal(result.groupNames.has("💳 PayPal"), false);

  // BiliBili and Apple keep DIRECT even without their respective region groups
  const bilibiliGroup = result.proxyGroups.find(
    (g) => g.name === "📺 哔哩哔哩",
  );
  assert.deepEqual(bilibiliGroup.proxies, ["DIRECT"]);

  const appleGroup = result.proxyGroups.find((g) => g.name === "🍎 Apple");
  assert.deepEqual(appleGroup.proxies, ["DIRECT"]);

  const spotifyGroup = result.proxyGroups.find((g) => g.name === "🎧 Spotify");
  assert.deepEqual(spotifyGroup.proxies, ["🚀 节点选择", "DIRECT"]);
  assert.ok(result.warnings.some((w) => w.includes("Fallback to DIRECT")));
});
