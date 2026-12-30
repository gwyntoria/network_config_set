/**
 * Clash Verge Rev 全局扩展脚本：公共 DNS、QUIC 嗅探、订阅节点整理、策略组重建与规则清理。
 * 外部节点在订阅扩展配置合并后由 profile-extend-script.js 接入。
 * 使用脚本管理 DNS 时，建议关闭 GUI 的「DNS 覆写」。
 *
 * AUTO-GENERATED from config/clash/src/
 * 修改仓库内脚本请编辑 config/clash/src/ 对应模块并运行：
 *   node scripts/build-clash-scripts.mjs
 */

// 强制写入 Mihomo 的公共 DNS 配置，整体替换订阅自带或 GUI「DNS 覆写」中的对应字段。
// 目的：
// 1. 统一使用国内 DoH：避免订阅自带的境外 fallback 在国内直连超时；
// 2. 显式配置 proxy-server-nameserver：保证节点服务器域名走干净通道解析；
// 3. 固定 fake-ip 模式：代理流量按域名分流，不依赖本地解析结果。
// prettier-ignore
const dnsOverrides = {
  "enable": true,
  "ipv6": false,
  "listen": "127.0.0.1:1053",
  "enhanced-mode": "fake-ip",
  "fake-ip-range": "198.18.0.1/16",

  "fake-ip-filter": [
    "*.lan",
    "*.local",
    "+.stun.*.*",
    "+.stun.*.*.*",
    "time.*.com",
    "ntp.*.com",
    "localhost.ptlogin2.qq.com",
    "+.msftconnecttest.com",
    "+.msftncsi.com",
    "+.market.xiaomi.com",
    "*.arpa",
  ],

  "respect-rules": true,

  // DNS 引导服务器：解析 DNS 上游服务器域名，必须使用 IP 地址
  "default-nameserver": [
    "223.5.5.5",
    "119.29.29.29",
  ],
  // 默认 DNS 上游（respect-rules: true 时遵循分流规则）
  "nameserver": [
    "https://dns.google/dns-query",
    "https://cloudflare-dns.com/dns-query", // cloudflare
  ],
  // 代理节点域名解析专用 DNS，避免循环依赖
  "proxy-server-nameserver": [
    "https://dns.alidns.com/dns-query",
    "https://doh.pub/dns-query",
  ],
  // 为特定代理节点指定 DNS
  "proxy-server-nameserver-policy": {
    "+.sakura.node": [
      "https://public-dns.yusaku.uk:8443/dns-query/4d6vgt1smh5afs",
      "https://47.103.23.157:843/dns-query/4d6vgt1smh5afs#skip-cert-verify=true",
    ],
  },
  // DIRECT 出站使用的 DNS
  "direct-nameserver": [
    "https://dns.alidns.com/dns-query",
    "https://doh.pub/dns-query",
  ],
};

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

// 全局脚本专用的原主组识别、服务策略组与规则集映射配置。

// profile 名称 -> 原主代理组名称（用于在移除原策略组前识别原主代理规则）
const profilePolicyMap = {
  CLOUD: "🔰 手动选择",
  GHELPER: "Ghelper",
};

// profileName 未命中时，按此候选列表自动识别原配置里的主代理组名
const proxyPolicyCandidates = [
  "🚀 节点选择",
  "🔰 手动选择",
  "🔰国外流量",
  "Ghelper",
  "Proxy",
  "节点选择",
];

const usGroupName =
  regionProxyGroups.find((group) => group.regionId === "US")?.name || "🗽 US";

const jpGroupName =
  regionProxyGroups.find((group) => group.regionId === "JP")?.name || "🗼 JP";

const hongKongGroupName =
  regionProxyGroups.find((group) => group.regionId === "HK")?.name ||
  "🇭🇰 香港";

const openaiProxyGroup = {
  name: "🔮 AI",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/ChatGPT.png`,
};

const geminiProxyGroup = {
  name: "✨ Gemini",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/AI.png`,
};

const tiktokProxyGroup = {
  name: "🎵 TikTok",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/TikTok.png`,
  includeMainPolicy: false,
};

const bilibiliProxyGroup = {
  name: "📺 哔哩哔哩",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/bilibili.png`,
  proxies: ["DIRECT", hongKongGroupName],
};

const youtubeProxyGroup = {
  name: "📺 YouTube",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/YouTube.png`,
};

const spotifyProxyGroup = {
  name: "🎧 Spotify",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/Spotify.png`,
  proxies: [mainProxyGroup.name, usGroupName, jpGroupName, "DIRECT"],
};

const googleProxyGroup = {
  name: "🌐 Google",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/Google.png`,
};

const paypalProxyGroup = {
  name: "💳 PayPal",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/PayPal.png`,
  includeMainPolicy: false,
};

const appleProxyGroup = {
  name: "🍎 Apple",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/Apple.png`,
  proxies: ["DIRECT", usGroupName],
};

// 服务策略组的创建与显示顺序（与规则匹配顺序相互独立）。
const selectProxyGroups = [
  appleProxyGroup,
  bilibiliProxyGroup,
  paypalProxyGroup,
  tiktokProxyGroup,
  youtubeProxyGroup,
  spotifyProxyGroup,
  openaiProxyGroup,
  geminiProxyGroup,
  googleProxyGroup,
];

// 规则集（Rule Provider）匹配顺序与目标策略，Mihomo 按首条命中执行（与策略组显示顺序相互独立）。
// 目标支持三选一：policy（固定策略）、useMainPolicy（当前主代理组）、group（自定义策略组）。
const ruleProviderRules = [
  { policy: "REJECT", providerNames: ["AD"] },
  { policy: "DIRECT", providerNames: ["GameDirect", "NetEaseMusic"] },
  { useMainPolicy: true, providerNames: ["GameProxy"] },
  { group: openaiProxyGroup, providerNames: ["OpenAI", "Anthropic"] },
  { group: paypalProxyGroup, providerNames: ["PayPal"] },
  { group: geminiProxyGroup, providerNames: ["Gemini"] },
  { group: youtubeProxyGroup, providerNames: ["YouTube"] },
  { group: googleProxyGroup, providerNames: ["Google"] },
  { group: tiktokProxyGroup, providerNames: ["TikTok"] },
  { group: bilibiliProxyGroup, providerNames: ["BiliBili"] },
  { group: appleProxyGroup, providerNames: ["Apple"] },
  { group: spotifyProxyGroup, providerNames: ["Spotify"] },
  { useMainPolicy: true, providerNames: ["Streaming"] },
];

// ************************** 以上内容可自定义 *********************************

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

// 深模块：分析原配置策略组语义，并按「主代理组 → 地区策略组 → 服务策略组」纯函数式重建策略组。

function rebuildProxyGroups({
  proxies = [],
  originalGroups = [],
  profileName,
  policyConfig,
  matcher,
}) {
  const PROXY_GROUP_TYPES = new Set([
    "select",
    "url-test",
    "fallback",
    "load-balance",
  ]);
  const WRAPPER_TARGET_POLICIES = new Set(["DIRECT", "REJECT", "REJECT-DROP"]);

  const {
    profilePolicyMap = {},
    proxyPolicyCandidates = [],
    mainProxyGroup,
    regionProxyGroups = [],
    selectProxyGroups = [],
  } = policyConfig;

  const warnings = [];
  const safeOriginalGroups = Array.isArray(originalGroups) ? originalGroups : [];

  function getGroupFirstProxy(group) {
    if (!group || !Array.isArray(group.proxies) || group.proxies.length === 0) {
      return null;
    }
    return typeof group.proxies[0] === "string" ? group.proxies[0].trim() : null;
  }

  function findOriginalMainGroup() {
    const groupByName = new Map();
    for (const group of safeOriginalGroups) {
      if (group && typeof group.name === "string" && group.name) {
        groupByName.set(group.name, group);
      }
    }

    // 1. 先按 profileName 精确匹配
    const mappedPolicy = profilePolicyMap[profileName];
    if (mappedPolicy && groupByName.has(mappedPolicy)) {
      return groupByName.get(mappedPolicy);
    }

    // 2. 再按候选名称自动匹配
    for (const candidate of proxyPolicyCandidates) {
      if (groupByName.has(candidate)) {
        return groupByName.get(candidate);
      }
    }

    // 3. 兜底：选第一个非直连/拦截包装组的可出站策略组
    const nonWrapperFallback = safeOriginalGroups.find((group) => {
      if (!group || !group.name || !PROXY_GROUP_TYPES.has(group.type)) {
        return false;
      }
      return !WRAPPER_TARGET_POLICIES.has(getGroupFirstProxy(group));
    });
    if (nonWrapperFallback) return nonWrapperFallback;

    // 4. 最终兜底：选第一个可出站策略组
    return (
      safeOriginalGroups.find(
        (group) => group && group.name && PROXY_GROUP_TYPES.has(group.type),
      ) || null
    );
  }

  const originalMainGroup = findOriginalMainGroup();
  const originalMainGroupName = originalMainGroup?.name || null;
  const wrapperGroupPolicyMap = new Map();

  for (const group of safeOriginalGroups) {
    if (!group || typeof group.name !== "string" || !group.name) continue;
    if (group.name === originalMainGroupName) continue;

    const firstProxy = getGroupFirstProxy(group);
    if (WRAPPER_TARGET_POLICIES.has(firstProxy)) {
      wrapperGroupPolicyMap.set(group.name, firstProxy);
    }
  }

  const { keptProxyNames, allProxyCount } = matcher.filterAndSortProxies(proxies);
  if (allProxyCount > 0 && keptProxyNames.length === 0) {
    warnings.push(
      `[clash-verge] No proxy nodes remain for "${mainProxyGroup.name}" after whitelist/blacklist filtering.`,
    );
  }

  // 构建主代理组
  const rebuiltMainGroup = {
    name: mainProxyGroup.name,
    type: mainProxyGroup.type || "select",
    icon: mainProxyGroup.icon,
    proxies: keptProxyNames.slice(),
  };

  if (
    originalMainGroup &&
    Array.isArray(originalMainGroup.use) &&
    originalMainGroup.use.length > 0
  ) {
    rebuiltMainGroup.use = [...originalMainGroup.use];
  }

  if (
    rebuiltMainGroup.proxies.length === 0 &&
    (!rebuiltMainGroup.use || rebuiltMainGroup.use.length === 0)
  ) {
    rebuiltMainGroup.proxies = ["DIRECT"];
    warnings.push(
      `[clash-verge] No proxies available for "${mainProxyGroup.name}". Fallback to DIRECT.`,
    );
  }

  // 构建地区策略组
  const rebuiltRegionGroups = [];
  for (const regionGroup of regionProxyGroups) {
    const regionProxyNames = keptProxyNames.filter((proxyName) => {
      const region = matcher.classifyRegion(proxyName);
      return region && region.id === regionGroup.regionId;
    });

    if (regionProxyNames.length === 0) {
      warnings.push(
        `[clash-verge] No ${regionGroup.name} proxy nodes found. ${regionGroup.name} group was skipped.`,
      );
      continue;
    }

    rebuiltRegionGroups.push({
      name: regionGroup.name,
      type: "select",
      icon: regionGroup.icon,
      proxies: regionProxyNames,
    });
  }

  // 构建服务策略组
  const baseGroups = [rebuiltMainGroup, ...rebuiltRegionGroups];
  const availableGroupNames = new Set(
    baseGroups.map((group) => group.name).filter(Boolean),
  );
  const defaultRegionGroupNames = regionProxyGroups
    .filter((group) => group.includeInDefaultServiceGroups)
    .map((group) => group.name);

  const rebuiltSelectGroups = [];
  for (const definition of selectProxyGroups) {
    const { includeMainPolicy = true, ...groupDefinition } = definition;
    const candidates = groupDefinition.proxies ?? [
      ...(includeMainPolicy ? [mainProxyGroup.name] : []),
      ...defaultRegionGroupNames,
    ];
    const groupProxies = Array.from(new Set(candidates)).filter(
      (candidate) =>
        candidate &&
        candidate !== groupDefinition.name &&
        (candidate === "DIRECT" || availableGroupNames.has(candidate)),
    );

    if (groupProxies.length === 0) {
      warnings.push(
        `[clash-verge] No proxy groups found for ${groupDefinition.name}. ${groupDefinition.name} rules were skipped.`,
      );
      continue;
    }

    const nextGroup = {
      ...groupDefinition,
      type: groupDefinition.type || "select",
      proxies: groupProxies,
    };
    rebuiltSelectGroups.push(nextGroup);
    availableGroupNames.add(nextGroup.name);
  }

  // 显示顺序：主代理组 → 地区策略组 → 服务策略组
  const proxyGroups = [...baseGroups, ...rebuiltSelectGroups];

  return {
    proxyGroups,
    groupNames: new Set(proxyGroups.map((group) => group.name).filter(Boolean)),
    originalMainGroupName,
    wrapperGroupPolicyMap,
    warnings,
  };
}

// 深模块：基于已重建策略组集合，改写旧规则、注入 RULE-SET、统一末尾 MATCH 并清理未引用的 rule-providers。

function rewriteRulesAndProviders({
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

// 全局扩展脚本薄入口：串联 DNS/QUIC、策略组重建与规则改写。

function applyQuicSniffing(config) {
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

function runGlobalExtend(config, profileName, options = {}) {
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

function main(config, profileName) {
  return runGlobalExtend(config, profileName);
}
