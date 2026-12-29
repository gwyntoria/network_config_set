// 共享深模块：统一管理 Proxy Matcher 解析、JS 节点筛选排序与 Mihomo regexp2 过滤式编译。
// 同一个实现服务两个真实适配器：全局脚本的 JS 匹配与订阅脚本的 Mihomo regexp2 过滤。

export function createProxyMatcher({
  proxyMatchers = {},
  proxyRegions = [],
  includedProxyNameRules = [],
  excludedProxyNameRules = [],
} = {}) {
  const warnings = [];

  function resolveMatcherId(id, listName) {
    if (
      typeof id === "string" &&
      Object.prototype.hasOwnProperty.call(proxyMatchers, id)
    ) {
      const matcher = proxyMatchers[id];
      if (matcher && typeof matcher === "object") {
        return { ...matcher, id };
      }
    }

    warnings.push(`[clash-verge] Unknown matcher ID "${id}" in ${listName}.`);
    return null;
  }

  function resolveMatcherList(ids, listName, { deduplicate = false } = {}) {
    if (!Array.isArray(ids)) return [];

    const seen = new Set();
    const resolved = [];

    for (const id of ids) {
      const matcher = resolveMatcherId(id, listName);
      if (!matcher) continue;
      if (deduplicate && seen.has(matcher.id)) continue;
      if (deduplicate) seen.add(matcher.id);
      resolved.push(matcher);
    }

    return resolved;
  }

  const resolvedRegions = resolveMatcherList(proxyRegions, "proxyRegions", {
    deduplicate: true,
  });
  const resolvedExcluded = resolveMatcherList(
    excludedProxyNameRules,
    "excludedProxyNameRules",
  );
  const resolvedIncluded = resolveMatcherList(
    includedProxyNameRules,
    "includedProxyNameRules",
  );
  const hasWhitelist =
    Array.isArray(includedProxyNameRules) && includedProxyNameRules.length > 0;

  function hasProxyCode(proxyName, code) {
    const normalizedName = proxyName.toUpperCase();
    const normalizedCode = code.toUpperCase();
    let matchIndex = normalizedName.indexOf(normalizedCode);

    while (matchIndex !== -1) {
      const prevChar = normalizedName[matchIndex - 1] || "";
      const nextChar = normalizedName[matchIndex + normalizedCode.length] || "";
      // 地区/属性代码两侧不能紧邻英文字母，避免把 "RUS" 误判为 "US"。
      if (!/[A-Z]/.test(prevChar) && !/[A-Z]/.test(nextChar)) {
        return true;
      }
      matchIndex = normalizedName.indexOf(normalizedCode, matchIndex + 1);
    }

    return false;
  }

  function matchesRule(proxyName, rule) {
    const normalizedName = proxyName.toLowerCase();
    const keywords = Array.isArray(rule.keywords) ? rule.keywords : [];
    const codes = Array.isArray(rule.codes) ? rule.codes : [];

    const matchesKeyword = keywords.some((keyword) =>
      normalizedName.includes(keyword.toLowerCase()),
    );

    return matchesKeyword || codes.some((code) => hasProxyCode(proxyName, code));
  }

  function classifyRegion(proxyName) {
    if (typeof proxyName !== "string") return null;
    return resolvedRegions.find((region) => matchesRule(proxyName, region)) || null;
  }

  function getRegionRank(proxyName) {
    const region = classifyRegion(proxyName);
    return region ? resolvedRegions.indexOf(region) : resolvedRegions.length;
  }

  function shouldKeepProxy(proxyName) {
    if (typeof proxyName !== "string" || !proxyName) return false;
    const included =
      !hasWhitelist ||
      resolvedIncluded.some((rule) => matchesRule(proxyName, rule));
    if (!included) return false;
    return !resolvedExcluded.some((rule) => matchesRule(proxyName, rule));
  }

  function filterAndSortProxies(proxies) {
    if (!Array.isArray(proxies)) {
      return { keptProxyNames: [], allProxyCount: 0 };
    }

    const allProxyNames = proxies
      .map((proxy) => (proxy && typeof proxy.name === "string" ? proxy.name : ""))
      .filter(Boolean);

    const keptProxyNames = allProxyNames
      .filter((proxyName) => shouldKeepProxy(proxyName))
      .map((proxyName, index) => ({
        proxyName,
        index,
        rank: getRegionRank(proxyName),
      }))
      .sort((left, right) =>
        left.rank !== right.rank ? left.rank - right.rank : left.index - right.index,
      )
      .map((item) => item.proxyName);

    return {
      keptProxyNames,
      allProxyCount: allProxyNames.length,
    };
  }

  function escapeRegex(value) {
    // Mihomo 用反引号分隔多个筛选式。
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/`/g, "\\x60");
  }

  function buildRulesPattern(rules) {
    const patterns = [];
    for (const rule of rules) {
      for (const keyword of rule.keywords || []) {
        patterns.push(`[\\s\\S]*${escapeRegex(keyword)}`);
      }
      for (const code of rule.codes || []) {
        patterns.push(`(?:[\\s\\S]*[^a-z])?${escapeRegex(code)}(?![a-z])`);
      }
    }
    return patterns.length > 0 ? `(?:${patterns.join("|")})` : "(?!)";
  }

  /** 来源前缀不参与节点筛选；地区冲突时按 proxyRegions 取第一个命中。 */
  function buildProviderFilter(prefixes, regionId) {
    const escapedPrefixes = Array.from(
      new Set((Array.isArray(prefixes) ? prefixes : []).map(escapeRegex)),
    ).sort((left, right) => right.length - left.length);

    // 禁止断言失败后回退到较短前缀，把来源文字当成节点名。
    const prefixPattern = escapedPrefixes
      .map((prefix, index) => {
        const longer = escapedPrefixes.slice(0, index);
        return longer.length > 0 ? `(?!${longer.join("|")})${prefix}` : prefix;
      })
      .join("|");

    let pattern = `(?i)^(?:${prefixPattern})`;
    if (hasWhitelist) {
      pattern += `(?=${buildRulesPattern(resolvedIncluded)})`;
    }
    if (resolvedExcluded.length > 0) {
      pattern += `(?!${buildRulesPattern(resolvedExcluded)})`;
    }
    if (regionId) {
      const regionIndex = resolvedRegions.findIndex(
        (region) => region.id === regionId,
      );
      if (regionIndex === -1) return "(?!)";
      pattern += `(?=${buildRulesPattern([resolvedRegions[regionIndex]])})`;
      if (regionIndex > 0) {
        pattern += `(?!${buildRulesPattern(resolvedRegions.slice(0, regionIndex))})`;
      }
    }

    return `${pattern}[\\s\\S]*$`;
  }

  return {
    warnings,
    classifyRegion,
    getRegionRank,
    shouldKeepProxy,
    filterAndSortProxies,
    buildProviderFilter,
  };
}
