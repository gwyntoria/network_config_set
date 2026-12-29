/**
 * Clash Verge Rev 订阅扩展脚本：覆写当前订阅的 DNS 策略，并将外部 proxy-providers 接入全局脚本重建的策略组。
 * 前置约定：始终在 global-extend-script.js 之后执行。
 *
 * AUTO-GENERATED from config/clash/src/
 * 修改仓库内脚本请编辑 config/clash/src/ 对应模块并运行：
 *   node scripts/build-clash-scripts.mjs
 */

// 默认继承全局 DNS，仅在当前订阅需要例外时填写。
// prettier-ignore
const dnsOverrides = {
  // "proxy-server-nameserver": [
  //   "https://223.5.5.5/dns-query",
  // ],
  // "proxy-server-nameserver-policy": {
  //   "+.example-airport.com": [
  //     "https://dns.google/dns-query",
  //   ]
  // },
};

// ************************** 以上内容可自定义 *********************************

// 两个脚本共享的节点匹配规则与基础策略组定义。

// 节点匹配定义（ID -> { name, keywords, codes }），供地区排序、白名单、黑名单按 ID 引用。
// keywords 使用不区分大小写的子串匹配；codes 仅匹配两侧不紧邻英文字母的地区/属性代码。
// prettier-ignore
const proxyMatchers = {
  HK: {
    name: "香港",
    keywords: ["香港", "Hong Kong", "🇭🇰"],
    codes: ["HK"],
  },
  TW: {
    name: "台湾",
    keywords: ["台湾", "台北", "台南", "高雄", "Taiwan"],
    codes: ["TW"],
  },
  US: {
    name: "美国",
    keywords: [
      "美国", "美國", "洛杉矶", "圣何塞", "西雅图", "纽约", "硅谷",
      "United States", "America", "🇺🇸",
    ],
    codes: ["US", "USA"],
  },
  JP: {
    name: "日本",
    keywords: ["日本", "东京", "大阪", "Japan", "Tokyo", "Osaka", "🇯🇵"],
    codes: ["JP"],
  },
  KR: {
    name: "韩国",
    keywords: [
      "韩国", "韓國", "首尔", "釜山", "South Korea", "Korea", "Seoul", "🇰🇷",
    ],
    codes: ["KR"],
  },
  SG: {
    name: "新加坡",
    keywords: ["新加坡", "Singapore", "狮城", "🇸🇬"],
    codes: ["SG"],
  },
  UK: {
    name: "英国",
    keywords: [
      "英国", "伦敦", "英國", "United Kingdom", "Britain", "London", "🇬🇧",
    ],
    codes: ["UK"],
  },
  V6: {
    name: "IPv6",
    keywords: ["ipv6"],
  },
};

// 节点只归入第一个命中的地区；数组顺序（填写 proxyMatchers 中的 ID）决定节点排序与地区归类优先级。
// prettier-ignore
const proxyRegions = [
  "JP",
  "US",
  "KR",
  "SG",
  "HK",
];

// 订阅节点与外部节点黑名单（填写 proxyMatchers 中的 ID）；命中后一定移除，空数组表示不排除。
// prettier-ignore
const excludedProxyNameRules = [
  "V6",
];

// 订阅节点与外部节点白名单（填写 proxyMatchers 中的 ID）；非空时只保留命中节点，黑名单优先于白名单。
// prettier-ignore
const includedProxyNameRules = [
  "JP",
  "US",
  "KR",
  "HK",
  "SG",
  "UK",
];

const proxyGroupIconBaseUrl =
  "https://raw.githubusercontent.com/Koolson/Qure/master/IconSet/Color";

// 重建后的统一主代理组
const mainProxyGroup = {
  name: "🚀 节点选择",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/Proxy.png`,
};

// 地区策略组：
// - includeInDefaultServiceGroups：是否加入默认服务策略组的可选项
// - attachExternalProviders：订阅扩展脚本是否将外部 proxy-providers 接入该地区组
const regionProxyGroups = [
  {
    name: "🗽 US",
    regionId: "US",
    icon: `${proxyGroupIconBaseUrl}/United_States.png`,
    includeInDefaultServiceGroups: true,
    attachExternalProviders: true,
  },
  {
    name: "🗼 JP",
    regionId: "JP",
    icon: `${proxyGroupIconBaseUrl}/Japan.png`,
    includeInDefaultServiceGroups: true,
    attachExternalProviders: true,
  },
  {
    name: "🇭🇰 香港",
    regionId: "HK",
    icon: `${proxyGroupIconBaseUrl}/Hong_Kong.png`,
    includeInDefaultServiceGroups: false,
    attachExternalProviders: false,
  },
];

// 覆写 Mihomo DNS 配置（保留未列出的已有字段）。
function applyDnsOverrides(config, overrides) {
  const currentDns =
    config.dns && typeof config.dns === "object" ? config.dns : {};
  config.dns = { ...currentDns, ...overrides };
}

// 共享深模块：统一管理 Proxy Matcher 解析、JS 节点筛选排序与 Mihomo regexp2 过滤式编译。
// 同一个实现服务两个真实适配器：全局脚本的 JS 匹配与订阅脚本的 Mihomo regexp2 过滤。

function createProxyMatcher({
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

// 深模块：将 profile-extend-config.yaml 提供的外部 proxy-providers 接入全局脚本已重建的主代理组与地区组。
// 前置约定：始终在 global-extend-script.js 之后执行，不新建策略组，也不修改分流规则。

function attachExternalProviders({
  proxyProviders,
  proxyGroups,
  mainProxyGroupName,
  regionProxyGroups = [],
  matcher,
}) {
  const warnings = [];
  const rawProviders =
    proxyProviders && typeof proxyProviders === "object" ? proxyProviders : null;

  if (!rawProviders) {
    return {
      proxyProviders,
      proxyGroups,
      warnings,
    };
  }

  const providerNames = Object.keys(rawProviders).filter((name) => {
    return rawProviders[name] && typeof rawProviders[name] === "object";
  });

  if (providerNames.length === 0) {
    return {
      proxyProviders,
      proxyGroups,
      warnings,
    };
  }

  // 补齐外部 proxy-providers 默认字段（保留 YAML 中指定的下载出口、更新周期与来源前缀）。
  const nextProxyProviders = { ...rawProviders };
  for (const name of providerNames) {
    const provider = rawProviders[name];
    nextProxyProviders[name] = {
      ...provider,
      interval: provider.interval === undefined ? 86400 : provider.interval,
      proxy: provider.proxy === undefined ? "DIRECT" : provider.proxy,
      override: {
        "additional-prefix": `[${name}] `,
        ...provider.override,
      },
      // use 引入的节点不由代理组的 url 字段测速。
      "health-check": {
        ...provider["health-check"],
        enable: true,
        url: "https://www.gstatic.com/generate_204",
        interval: 3600,
        lazy: false,
      },
    };
  }

  const prefixes = providerNames.map(
    (name) => nextProxyProviders[name].override["additional-prefix"],
  );
  const externalRegionByName = new Map(
    regionProxyGroups
      .filter((group) => group.attachExternalProviders)
      .map((group) => [group.name, group.regionId]),
  );

  const safeGroups = Array.isArray(proxyGroups) ? proxyGroups : [];
  let foundMainGroup = false;

  const nextProxyGroups = safeGroups.map((group) => {
    if (!group || typeof group !== "object") return group;

    if (group.name === mainProxyGroupName) {
      foundMainGroup = true;
      return {
        ...group,
        use: Array.from(new Set([...(group.use || []), ...providerNames])),
        filter: matcher.buildProviderFilter(prefixes),
      };
    }

    if (externalRegionByName.has(group.name)) {
      const regionId = externalRegionByName.get(group.name);
      return {
        ...group,
        type: "select",
        use: providerNames.slice(),
        filter: matcher.buildProviderFilter(prefixes, regionId),
        "empty-fallback": "REJECT",
      };
    }

    return group;
  });

  if (!foundMainGroup) {
    warnings.push(
      `[clash-verge] No main proxy group "${mainProxyGroupName}" found. External providers were not attached to a main group.`,
    );
  }

  return {
    proxyProviders: nextProxyProviders,
    proxyGroups: nextProxyGroups,
    warnings,
  };
}

// 订阅扩展脚本薄入口：覆写当前订阅 DNS 并将外部 proxy-providers 接入全局脚本已重建的策略组。

function runProfileExtend(config, profileName, options = {}) {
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

function main(config, profileName) {
  return runProfileExtend(config, profileName);
}
