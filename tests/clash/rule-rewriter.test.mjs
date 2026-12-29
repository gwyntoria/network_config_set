import test from "node:test";
import assert from "node:assert/strict";

import { rewriteRulesAndProviders } from "../../config/clash/src/rule-rewriter.mjs";

test("rewriteRulesAndProviders rewrites targets, handles compound rules, deduplicates, and prunes providers", () => {
  const aiGroup = { name: "🔮 AI" };
  const skippedGroup = { name: "🎵 TikTok" };

  const inputRules = [
    "DOMAIN-SUFFIX,example.com,🔰 手动选择",
    "DOMAIN-SUFFIX,example.com,🔰 手动选择", // duplicate
    "DOMAIN-SUFFIX,cn.example,直连包装",
    "DOMAIN-SUFFIX,ads.example,广告拦截",
    "AND,((DOMAIN-SUFFIX,foo.com),(DST-PORT,443)),🔰 手动选择",
    "SUB-RULE,(NETWORK,UDP),valid-sub",
    "SUB-RULE,(NETWORK,TCP),missing-sub",
    "DOMAIN-SUFFIX,orphan.example,DeletedGroup",
    "RULE-SET,LegacyKept,DIRECT",
    "FINAL,🔰 手动选择",
    "MATCH,🔰 手动选择",
  ];

  const inputRuleProviders = {
    GameDirect: { type: "http", url: "https://example.com/gd.yaml" },
    OpenAI: { type: "http", url: "https://example.com/openai.yaml" },
    TikTok: { type: "http", url: "https://example.com/tiktok.yaml" },
    LegacyKept: { type: "http", url: "https://example.com/legacy.yaml" },
    UnusedProvider: { type: "http", url: "https://example.com/unused.yaml" },
  };

  const result = rewriteRulesAndProviders({
    rules: inputRules,
    ruleProviders: inputRuleProviders,
    subRules: { "valid-sub": [] },
    groupNames: new Set(["🚀 节点选择", "🔮 AI"]),
    originalMainGroupName: "🔰 手动选择",
    wrapperGroupPolicyMap: new Map([
      ["直连包装", "DIRECT"],
      ["广告拦截", "REJECT"],
    ]),
    mainProxyGroupName: "🚀 节点选择",
    ruleProviderRules: [
      { policy: "DIRECT", providerNames: ["GameDirect"] },
      { group: aiGroup, providerNames: ["OpenAI"] },
      { group: skippedGroup, providerNames: ["TikTok"] },
    ],
  });

  assert.deepEqual(result.rules, [
    "RULE-SET,GameDirect,DIRECT",
    "RULE-SET,OpenAI,🔮 AI",
    "DOMAIN-SUFFIX,example.com,🚀 节点选择",
    "DOMAIN-SUFFIX,cn.example,DIRECT",
    "DOMAIN-SUFFIX,ads.example,REJECT",
    "AND,((DOMAIN-SUFFIX,foo.com),(DST-PORT,443)),🚀 节点选择",
    "SUB-RULE,(NETWORK,UDP),valid-sub",
    "RULE-SET,LegacyKept,DIRECT",
    "MATCH,🚀 节点选择",
  ]);

  assert.deepEqual(Object.keys(result.ruleProviders).sort(), [
    "GameDirect",
    "LegacyKept",
    "OpenAI",
  ]);
  // Original inputs untouched
  assert.equal(Object.keys(inputRuleProviders).length, 5);
});
