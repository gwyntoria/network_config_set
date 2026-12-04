/** Clash Verge Rev 订阅扩展脚本：覆写当前订阅的 DNS 策略，并接入外部节点。 */

const dnsOverrides = {
  "proxy-server-nameserver": [
    "https://public-dns.yusaku.uk:8443/dns-query/4d6vgt1smh5afs",
    "https://47.103.23.157:843/dns-query/4d6vgt1smh5afs#skip-cert-verify=true",
  ],
  "nameserver-policy": {
    "sakura.node": [
      "https://public-dns.yusaku.uk:8443/dns-query/4d6vgt1smh5afs",
      "https://47.103.23.157:843/dns-query/4d6vgt1smh5afs#skip-cert-verify=true",
    ],
    "8y0bl8ju.sakura.node": [
      "https://public-dns.yusaku.uk:8443/dns-query/4d6vgt1smh5afs",
      "https://47.103.23.157:843/dns-query/4d6vgt1smh5afs#skip-cert-verify=true",
    ],
  },
};

// ************************** 以上内容可自定义 *********************************

// 两个脚本在 Verge 中独立运行；这些默认值应与全局脚本保持一致。
const profilePolicyMap = {
  CLOUD: "🔰 手动选择",
  GHELPER: "Ghelper",
};

const proxyPolicyCandidates = [
  "🔰 手动选择",
  "Ghelper",
  "Proxy",
  "节点选择",
  "🚀 节点选择",
];

// prettier-ignore
const proxyRegionMap = {
  HK: {
    name: "香港",
    keywords: ["香港", "Hong Kong", "HK", "🇭🇰"],
    codes: ["HK"],
  },
  TW: {
    name: "台湾",
    keywords: ["台湾", "台北", "台南", "高雄", "TW", "Taiwan"],
    codes: ["TW"],
  },
  US: {
    name: "美国",
    keywords: ["美国", "美國", "洛杉矶", "圣何塞", "西雅图", "纽约", "硅谷", "United States", "US", "USA", "America", "🇺🇸",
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
    keywords: [ "韩国", "韓國", "首尔", "釜山", "South Korea", "Korea", "Seoul", "🇰🇷",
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
    keywords: [ "英国", "伦敦", "英國", "United Kingdom", "Britain", "London", "🇬🇧",
    ],
    codes: ["UK"],
  },
  V6: {
    name: "IPv6",
    keywords: ["ipv6"],
  },
};

const proxyRegions = ["JP", "US", "HK"];
const excludedProxyNameRules = ["V6"];
const includedProxyNameRules = ["JP", "US", "KR", "HK", "SG", "UK"];

const regionProxyGroups = [
  { regionId: "US", name: "🗽 US" },
  { regionId: "JP", name: "🗼 JP" },
];

// 主代理组未匹配到时，不把全局脚本生成的地区组或服务组当作主组。
const managedGroupNames = new Set([
  ...regionProxyGroups.map(({ name }) => name),
  "💳 PayPal",
  "🎵 TikTok",
  "📺 YouTube",
  "🔮 AI",
  "✨ Gemini",
  "🌐 Google",
]);

function applyDnsOverrides(config) {
  const currentDns =
    config.dns && typeof config.dns === "object" ? config.dns : {};
  config.dns = { ...currentDns, ...dnsOverrides };
}

/** 保留 YAML 中指定的下载出口、更新周期和来源前缀。 */
function prepareProxyProviders(config) {
  const providers = config["proxy-providers"] || {};
  const names = Object.keys(providers).filter((name) => {
    return providers[name] && typeof providers[name] === "object";
  });

  for (const name of names) {
    const provider = providers[name];
    if (provider.interval === undefined) provider.interval = 86400;
    if (provider.proxy === undefined) provider.proxy = "DIRECT";
    provider.override = {
      "additional-prefix": `[${name}] `,
      ...provider.override,
    };
    // use 引入的节点不由代理组的 url 字段测速。
    provider["health-check"] = {
      ...provider["health-check"],
      enable: true,
      url: "https://www.gstatic.com/generate_204",
      interval: 3600,
      lazy: false,
    };
  }

  return names;
}

function escapeRegex(value) {
  // Mihomo 用反引号分隔多个筛选式。
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/`/g, "\\x60");
}

function buildProxyNameRulePattern(entries) {
  const patterns = [];
  for (const entry of entries) {
    const rule = typeof entry === "string" ? proxyRegionMap[entry] : entry;
    if (!rule) continue;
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
function buildProviderFilter(config, providerNames, regionId) {
  const prefixes = Array.from(
    new Set(
      providerNames.map((name) =>
        escapeRegex(
          config["proxy-providers"][name].override["additional-prefix"],
        ),
      ),
    ),
  ).sort((left, right) => right.length - left.length);
  // 禁止断言失败后回退到较短前缀，把来源文字当成节点名。
  const prefixPattern = prefixes
    .map((prefix, index) => {
      const longer = prefixes.slice(0, index);
      return longer.length > 0 ? `(?!${longer.join("|")})${prefix}` : prefix;
    })
    .join("|");
  let pattern = `(?i)^(?:${prefixPattern})`;
  if (includedProxyNameRules.length > 0) {
    pattern += `(?=${buildProxyNameRulePattern(includedProxyNameRules)})`;
  }
  if (excludedProxyNameRules.length > 0) {
    pattern += `(?!${buildProxyNameRulePattern(excludedProxyNameRules)})`;
  }
  if (regionId) {
    const regionIndex = proxyRegions.indexOf(regionId);
    if (regionIndex === -1) return "(?!)";
    pattern += `(?=${buildProxyNameRulePattern([regionId])})`;
    if (regionIndex > 0) {
      pattern += `(?!${buildProxyNameRulePattern(proxyRegions.slice(0, regionIndex))})`;
    }
  }
  return `${pattern}[\\s\\S]*$`;
}

function resolveMainGroup(groups, profileName) {
  const candidates = [profilePolicyMap[profileName], ...proxyPolicyCandidates];
  for (const name of candidates) {
    if (!name) continue;
    const group = groups.find((candidate) => candidate?.name === name);
    if (group) return group;
  }
  return groups.find(
    (group) =>
      group?.name &&
      !managedGroupNames.has(group.name) &&
      ["select", "url-test", "fallback", "load-balance"].includes(group.type),
  );
}

function expandMainGroupProxies(config, group) {
  const names = new Set(
    (Array.isArray(config.proxies) ? config.proxies : [])
      .map((proxy) => proxy?.name)
      .filter((name) => typeof name === "string" && name),
  );
  const include = new RegExp(
    `^${buildProxyNameRulePattern(includedProxyNameRules)}`,
    "i",
  );
  const exclude = new RegExp(
    `^${buildProxyNameRulePattern(excludedProxyNameRules)}`,
    "i",
  );
  const regionPatterns = proxyRegions.map(
    (id) => new RegExp(`^${buildProxyNameRulePattern([id])}`, "i"),
  );
  const rank = (name) => {
    const index = regionPatterns.findIndex((pattern) => pattern.test(name));
    return index === -1 ? regionPatterns.length : index;
  };
  const proxies = [...new Set([...(group.proxies || []), ...names])].filter(
    (name) =>
      !names.has(name) ||
      ((includedProxyNameRules.length === 0 || include.test(name)) &&
        !exclude.test(name)),
  );
  const sorted = proxies.filter((name) => names.has(name));
  sorted.sort((left, right) => rank(left) - rank(right));
  let index = 0;
  group.proxies = proxies.map((name) =>
    names.has(name) ? sorted[index++] : name,
  );
}

function attachProvidersToMainGroup(config, group, providerNames) {
  if (!group) {
    console.warn(
      "[clash-verge] No main proxy group found. External providers were not attached to a main group.",
    );
    return;
  }
  // filter 也会筛选 include-all-proxies 引入的节点，先展开并整理这一个组。
  if (group["include-all"] || group["include-all-proxies"]) {
    expandMainGroupProxies(config, group);
  }
  group.use = Array.from(new Set([...(group.use || []), ...providerNames]));
  group.filter = buildProviderFilter(config, providerNames);
  delete group["include-all-providers"];
  delete group["include-all"];
  delete group["include-all-proxies"];
}

function attachProvidersToRegionGroups(config, groups, providerNames) {
  for (const { regionId, name } of regionProxyGroups) {
    const group = groups.find((candidate) => candidate?.name === name);
    if (!group) continue;
    group.type = "select";
    if (!Array.isArray(config.proxies)) group.proxies = [];
    group.use = providerNames.slice();
    group.filter = buildProviderFilter(config, providerNames, regionId);
    group["empty-fallback"] = "REJECT";
    for (const key of [
      "include-all",
      "include-all-providers",
      "include-all-proxies",
      "exclude-filter",
      "exclude-type",
      "url",
      "interval",
      "lazy",
      "tolerance",
    ]) {
      delete group[key];
    }
  }
}

function attachExternalProxyProviders(config, profileName) {
  const providerNames = prepareProxyProviders(config);
  if (providerNames.length === 0) return;

  const groups = Array.isArray(config["proxy-groups"])
    ? config["proxy-groups"]
    : [];
  const mainGroup = resolveMainGroup(groups, profileName);
  attachProvidersToMainGroup(config, mainGroup, providerNames);
  attachProvidersToRegionGroups(config, groups, providerNames);
}

function main(config, profileName) {
  applyDnsOverrides(config);
  attachExternalProxyProviders(config, profileName);
  return config;
}
