// 订阅扩展脚本薄入口：覆写当前订阅 DNS 并将外部 proxy-providers 接入全局脚本已重建的策略组。

import { dnsOverrides } from "./profile-dns-config.mjs";
import { applyDnsOverrides } from "./dns-overrides.mjs";
import {
  proxyMatchers,
  proxyRegions,
  excludedProxyNameRules,
  includedProxyNameRules,
  mainProxyGroup,
  regionProxyGroups,
} from "./shared-policy-config.mjs";
import { createProxyMatcher } from "./proxy-matcher.mjs";
import { attachExternalProviders } from "./external-provider-attacher.mjs";

export function runProfileExtend(config, profileName, options = {}) {
  const effectiveDnsOverrides = options.dnsOverrides ?? dnsOverrides;
  const policyConfig = {
    proxyMatchers,
    proxyRegions,
    excludedProxyNameRules,
    includedProxyNameRules,
    mainProxyGroup,
    regionProxyGroups,
    ...options.policyConfig,
  };
  const onWarn = options.onWarn ?? ((message) => console.warn(message));

  applyDnsOverrides(config, effectiveDnsOverrides);

  const matcher = createProxyMatcher(policyConfig);
  const attachResult = attachExternalProviders({
    proxyProviders: config["proxy-providers"],
    proxyGroups: config["proxy-groups"],
    mainProxyGroupName: policyConfig.mainProxyGroup.name,
    regionProxyGroups: policyConfig.regionProxyGroups,
    matcher,
  });

  if (attachResult.proxyProviders !== undefined) {
    config["proxy-providers"] = attachResult.proxyProviders;
  }
  if (attachResult.proxyGroups !== undefined) {
    config["proxy-groups"] = attachResult.proxyGroups;
  }

  for (const warning of [...matcher.warnings, ...attachResult.warnings]) {
    onWarn(warning);
  }

  return config;
}

export function main(config, profileName) {
  return runProfileExtend(config, profileName);
}
