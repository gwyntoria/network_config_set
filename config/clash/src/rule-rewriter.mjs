// 深模块：基于已重建策略组集合，改写旧规则、注入 RULE-SET、统一末尾 MATCH 并清理未引用的 rule-providers。

export function rewriteRulesAndProviders({
  rules = [],
  ruleProviders,
  subRules = {},
  groupNames,
  originalMainGroupName,
  wrapperGroupPolicyMap = new Map(),
  mainProxyGroupName,
  ruleProviderRules = [],
}) {
  const BUILTIN_RULE_POLICIES = new Set([
    "DIRECT",
    "REJECT",
    "REJECT-DROP",
    "PASS",
  ]);

  const keptGroupNames =
    groupNames instanceof Set ? groupNames : new Set(groupNames || []);
  const subRuleNames = new Set(
    subRules && typeof subRules === "object" ? Object.keys(subRules) : [],
  );

  function splitRuleTopLevel(rule) {
    const parts = [];
    let current = "";
    let depth = 0;

    for (let index = 0; index < rule.length; index += 1) {
      const ch = rule[index];
      if (ch === "(") {
        depth += 1;
        current += ch;
      } else if (ch === ")") {
        depth = Math.max(0, depth - 1);
        current += ch;
      } else if (ch === "," && depth === 0) {
        parts.push(current);
        current = "";
      } else {
        current += ch;
      }
    }

    parts.push(current);
    return parts;
  }

  function rewriteOldRule(rule) {
    if (typeof rule !== "string") return null;

    const trimmed = rule.trim();
    if (!trimmed) return null;

    const parts = splitRuleTopLevel(trimmed);
    const ruleType = parts[0].trim().toUpperCase();

    // 旧的 MATCH / FINAL 规则由脚本在末尾统一重建
    if (ruleType === "MATCH" || ruleType === "FINAL") {
      return null;
    }

    if (parts.length < 3) {
      return trimmed;
    }

    const target = parts[2].trim();

    if (ruleType === "SUB-RULE") {
      return subRuleNames.has(target) ? trimmed : null;
    }

    let nextTarget = null;
    if (BUILTIN_RULE_POLICIES.has(target)) {
      nextTarget = target;
    } else if (
      target === originalMainGroupName ||
      target === mainProxyGroupName
    ) {
      nextTarget = mainProxyGroupName;
    } else if (wrapperGroupPolicyMap.has(target)) {
      nextTarget = wrapperGroupPolicyMap.get(target);
    } else if (keptGroupNames.has(target)) {
      nextTarget = target;
    }

    if (!nextTarget) {
      return null;
    }

    if (nextTarget === target) {
      return trimmed;
    }

    parts[2] = nextTarget;
    return parts.join(",");
  }

  const providerRules = [];
  for (const entry of ruleProviderRules) {
    const providerNames = Array.isArray(entry.providerNames)
      ? entry.providerNames
      : [];
    if (providerNames.length === 0) continue;

    let target = null;
    if (entry.policy) {
      target = entry.policy;
    } else if (entry.useMainPolicy) {
      target = mainProxyGroupName;
    } else if (entry.group && keptGroupNames.has(entry.group.name)) {
      target = entry.group.name;
    }

    if (!target) continue;

    for (const providerName of providerNames) {
      providerRules.push(`RULE-SET,${providerName},${target}`);
    }
  }

  const rewrittenOldRules = [];
  for (const rule of Array.isArray(rules) ? rules : []) {
    const rewritten = rewriteOldRule(rule);
    if (rewritten) {
      rewrittenOldRules.push(rewritten);
    }
  }

  const seenRules = new Set();
  const nextRules = [];
  for (const rule of [
    ...providerRules,
    ...rewrittenOldRules,
    `MATCH,${mainProxyGroupName}`,
  ]) {
    if (typeof rule !== "string" || seenRules.has(rule)) continue;
    seenRules.add(rule);
    nextRules.push(rule);
  }

  let nextRuleProviders = ruleProviders;
  if (ruleProviders && typeof ruleProviders === "object") {
    const usedProviders = new Set();
    for (const rule of nextRules) {
      const parts = splitRuleTopLevel(rule.trim());
      if (parts.length >= 3 && parts[0].trim().toUpperCase() === "RULE-SET") {
        usedProviders.add(parts[1].trim());
      }
    }

    nextRuleProviders = {};
    for (const [providerName, providerConfig] of Object.entries(ruleProviders)) {
      if (usedProviders.has(providerName)) {
        nextRuleProviders[providerName] = providerConfig;
      }
    }
  }

  return {
    rules: nextRules,
    ruleProviders: nextRuleProviders,
  };
}
