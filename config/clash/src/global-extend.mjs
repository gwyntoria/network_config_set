// 全局扩展脚本薄入口：串联 DNS/QUIC、策略组重建与规则改写。

import { dnsOverrides } from "./global-dns-config.mjs";
import { applyDnsOverrides } from "./dns-overrides.mjs";
import {
  proxyMatchers,
  proxyRegions,
  excludedProxyNameRules,
  includedProxyNameRules,
  mainProxyGroup,
  regionProxyGroups,
} from "./shared-policy-config.mjs";
import {
  profilePolicyMap,
  proxyPolicyCandidates,
  selectProxyGroups,
  ruleProviderRules,
} from "./global-policy-config.mjs";
import { createProxyMatcher } from "./proxy-matcher.mjs";
import { rebuildProxyGroups } from "./proxy-group-rebuilder.mjs";
import { rewriteRulesAndProviders } from "./rule-rewriter.mjs";

export function applyQuicSniffing(config) {
  const sniffer = config.sniffer ?? {};
  const protocols = sniffer.sniff ?? {};
  const quic = protocols.QUIC ?? {};
  const ports = Array.isArray(quic.ports) ? quic.ports : [];

  // 从纯 IP 的 UDP/443 连接识别域名，默认保留 QUIC 连接的原目标。
  config.sniffer = {
    ...sniffer,
    enable: true,
    "parse-pure-ip": true,
    sniff: {
      ...protocols,
      QUIC: {
        "override-destination": false,
        ...quic,
        ports: ports.some((port) => String(port) === "443")
          ? ports
          : [...ports, 443],
      },
    },
  };
}

export function runGlobalExtend(config, profileName, options = {}) {
  const effectiveDnsOverrides = options.dnsOverrides ?? dnsOverrides;
  const policyConfig = {
    proxyMatchers,
    proxyRegions,
    excludedProxyNameRules,
    includedProxyNameRules,
    mainProxyGroup,
    regionProxyGroups,
    profilePolicyMap,
    proxyPolicyCandidates,
    selectProxyGroups,
    ruleProviderRules,
    ...options.policyConfig,
  };
  const onWarn = options.onWarn ?? ((message) => console.warn(message));

  applyDnsOverrides(config, effectiveDnsOverrides);
  applyQuicSniffing(config);

  const matcher = createProxyMatcher(policyConfig);
  const groupResult = rebuildProxyGroups({
    proxies: config.proxies,
    originalGroups: config["proxy-groups"],
    profileName,
    policyConfig,
    matcher,
  });

  const ruleResult = rewriteRulesAndProviders({
    rules: config.rules,
    ruleProviders: config["rule-providers"],
    subRules: config["sub-rules"],
    groupNames: groupResult.groupNames,
    originalMainGroupName: groupResult.originalMainGroupName,
    wrapperGroupPolicyMap: groupResult.wrapperGroupPolicyMap,
    mainProxyGroupName: policyConfig.mainProxyGroup.name,
    ruleProviderRules: policyConfig.ruleProviderRules,
  });

  config["proxy-groups"] = groupResult.proxyGroups;
  config.rules = ruleResult.rules;
  if (config["rule-providers"] && typeof config["rule-providers"] === "object") {
    config["rule-providers"] = ruleResult.ruleProviders;
  }

  for (const warning of [...matcher.warnings, ...groupResult.warnings]) {
    onWarn(warning);
  }

  return config;
}

export function main(config, profileName) {
  return runGlobalExtend(config, profileName);
}
