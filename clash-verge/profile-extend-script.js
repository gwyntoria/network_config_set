/**
 * Clash Verge Rev 订阅扩展脚本，每个 profile 单独配置。
 *
 * 通常只需修改下列常量，不要改动后面的处理函数：
 *
 * 外部订阅在 profile-extend-config.yaml 的 proxy-providers 中配置，链接和来源前缀只维护在 YAML。
 * 将该 YAML 用作当前 profile 的订阅扩展配置，并配合本脚本使用；空 proxy-providers 不启用外部导入。
 * 所有 provider 会接入当前主代理组和 US、JP；不导入外部规则或策略组。
 * 默认直连下载、每天更新、每小时测速。更新失败时由内核保留已有缓存。
 * 外部节点沿用下列黑白名单和地区识别，但保留 provider 返回顺序。
 *
 * - profilePolicyMap：profile 名称到代理组名称的精确映射。
 * - proxyPolicyCandidates：映射未命中时使用的代理组候选名称，越靠前越优先。
 * - proxyRegions：订阅节点的地区排序定义，越靠前排序优先级越高；未匹配的节点按原顺序排在后面，不按地区筛选。keywords 使用不区分大小写的子串匹配，codes 只匹配两侧不紧邻英文字母的地区代码。
 * - excludedProxyNameRules：订阅节点黑名单，匹配方式同上；命中后一定移除。空数组表示不排除任何节点。
 * - includedProxyNameRules：订阅节点白名单，匹配方式同上；非空时只保留命中的订阅节点，空数组表示不限制。当前保留香港、美国、日本、韩国和英国节点，黑名单优先于白名单。
 * - regionProxyGroups：美国、日本节点专用代理组，只包含对应地区的订阅节点，手动选择节点。
 * - aiProxyGroup：AI 专用代理组，在当前 profile 的普通代理组和 US、JP 之间手动选择。
 * - aiRuleProviderNames：使用 AI 代理组的 rule-provider 名称。
 * - tiktokProxyGroup：TikTok 专用代理组，选项与 AI 代理组相同。
 * - tiktokRuleProviderNames：强制使用 TikTok 代理组的 rule-provider 名称。
 * - youtubeProxyGroup：YouTube 专用代理组，选项与 AI 代理组相同。
 * - youtubeRuleProviderNames：强制使用 YouTube 代理组的 rule-provider 名称。
 * - googleProxyGroup：Gemini 和 Google 共用的代理组，选项与 AI 代理组相同。
 * - googleServiceRuleProviderNames：优先于通用 Google 规则匹配的 Google 服务规则集。
 * - paypalProxyGroup：PayPal 专用代理组，选项与 AI 代理组相同。
 * - paypalRuleProviderNames：强制使用 PayPal 代理组的 rule-provider 名称。
 * - rejectRuleProviderNames：使用 REJECT 策略的 rule-provider 名称。
 * - directRuleProviderNames：使用 DIRECT 策略的 rule-provider 名称。
 * - proxyRuleProviderNames：使用当前 profile 代理策略的 rule-provider 名称。
 *
 * 规则顺序为 directRuleProviderNames、rejectRuleProviderNames、
 * aiRuleProviderNames、tiktokRuleProviderNames、youtubeRuleProviderNames、
 * googleServiceRuleProviderNames、paypalRuleProviderNames、
 * proxyRuleProviderNames、通用 Google 规则、订阅原规则，
 * Mihomo 按首条匹配规则执行。脚本只筛选和排序代理组中的真实订阅节点引用，不删除 config.proxies 中的节点定义，
 * 外部节点由内核按脚本生成的 filter 筛选，来源前缀不参与节点名称匹配。
 * DIRECT、REJECT 以及其他代理组引用会保留在原位置。上述列表中的 name 仅用于标注，
 * 不参与匹配。
 */

// profile 名称 -> 代理组名称
const profilePolicyMap = {
  CLOUD: "🔰 手动选择",
  GHELPER: "Ghelper",
};

// 如果 profileName 没命中，就按这个候选列表自动找当前配置里存在的组名
const proxyPolicyCandidates = [
  "🔰 手动选择",
  "Ghelper",
  "Proxy",
  "节点选择",
  "🚀 节点选择",
  "PROXY",
  "GLOBAL",
  "代理",
  "手动切换",
];

// 节点只归入第一个命中的地区；数组顺序同时决定 proxy group 中的地区优先级。
const proxyRegions = [
  {
    id: "HK",
    name: "香港",
    keywords: ["香港", "Hong Kong", "🇭🇰"],
    codes: ["HK"],
  },
  {
    id: "US",
    name: "美国",
    keywords: ["美国", "美國", "United States", "America", "🇺🇸"],
    codes: ["US", "USA"],
  },
  {
    id: "JP",
    name: "日本",
    keywords: ["日本", "Japan", "Tokyo", "Osaka", "🇯🇵"],
    codes: ["JP"],
  },
  {
    id: "KR",
    name: "韩国",
    keywords: ["韩国", "韓國", "South Korea", "Korea", "Seoul", "🇰🇷"],
    codes: ["KR"],
  },
  {
    id: "SG",
    name: "新加坡",
    keywords: ["新加坡", "Singapore", "狮城", "🇸🇬"],
    codes: ["SG"],
  },
];

// 从节点列表里移除不需要的节点。
const excludedProxyNameRules = [
  {
    name: "IPv6",
    keywords: ["ipv6"],
  },
];

// 节点列表里只保留白名单命中的订阅节点（不删除 config.proxies）。
// 空数组表示不启用；黑名单与白名单同时命中时，按黑名单移除。
const includedProxyNameRules = [
  {
    name: "香港",
    keywords: ["香港", "Hong Kong", "🇭🇰"],
    codes: ["HK"],
  },
  {
    name: "美国",
    keywords: ["美国", "美國", "United States", "America", "🇺🇸"],
    codes: ["US", "USA"],
  },
  {
    name: "日本",
    keywords: ["日本", "Japan", "Tokyo", "Osaka", "🇯🇵"],
    codes: ["JP"],
  },
  {
    name: "韩国",
    keywords: ["韩国", "韓國", "Korea", "Seoul", "🇰🇷"],
    codes: ["KR"],
  },
  {
    name: "新加坡",
    keywords: ["新加坡", "Singapore", "狮城", "🇸🇬"],
    codes: ["SG"],
  },
  {
    name: "英国",
    keywords: ["英国", "英國", "United Kingdom", "Britain", "London", "🇬🇧"],
    codes: ["UK"],
  },
];

// 自定义策略组（Proxy Group）
const proxyGroupIconBaseUrl =
  "https://raw.githubusercontent.com/Koolson/Qure/master/IconSet/Color";

// 地区手动选择组：regionId 对应 proxyRegions 中的 id，只包含该地区的真实订阅节点。
const regionProxyGroups = [
  {
    name: "🇺🇸 US",
    regionId: "US",
    icon: `${proxyGroupIconBaseUrl}/United_States.png`,
  },
  {
    name: "🇯🇵 JP",
    regionId: "JP",
    icon: `${proxyGroupIconBaseUrl}/Japan.png`,
  },
];

const aiProxyGroup = {
  name: "🤖 AI",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/AI.png`,
};

const tiktokProxyGroup = {
  name: "🎵 TikTok",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/TikTok.png`,
};

const youtubeProxyGroup = {
  name: "📺 YouTube",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/YouTube.png`,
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
};

// 为规则集（Ruleset）选定策略组（Proxy Group）
const rejectRuleProviderNames = ["AD"];
const directRuleProviderNames = ["GameDirect"];
const proxyRuleProviderNames = ["GameProxy"];
const aiRuleProviderNames = ["OpenAI", "Anthropic"];
const paypalRuleProviderNames = ["PayPal"];
const tiktokRuleProviderNames = ["TikTok"];
const youtubeRuleProviderNames = ["YouTube"];
const googleServiceRuleProviderNames = ["Gemini"];

// ************************** 以上内容可自定义 *********************************

function buildProxyGroupRuleProviderRules(config, providerNames, groupName) {
  if (!getProxyGroupNames(config).includes(groupName)) return [];

  return providerNames.map(
    (providerName) => `RULE-SET,${providerName},${groupName}`,
  );
}

function buildAiProxyRules(config) {
  return buildProxyGroupRuleProviderRules(
    config,
    aiRuleProviderNames,
    aiProxyGroup.name,
  );
}

function buildTikTokProxyRules(config) {
  return buildProxyGroupRuleProviderRules(
    config,
    tiktokRuleProviderNames,
    tiktokProxyGroup.name,
  );
}

function buildYouTubeProxyRules(config) {
  return buildProxyGroupRuleProviderRules(
    config,
    youtubeRuleProviderNames,
    youtubeProxyGroup.name,
  );
}

function buildGoogleServiceProxyRules(config) {
  return buildProxyGroupRuleProviderRules(
    config,
    googleServiceRuleProviderNames,
    googleProxyGroup.name,
  );
}

function buildPayPalProxyRules(config) {
  return buildProxyGroupRuleProviderRules(
    config,
    paypalRuleProviderNames,
    paypalProxyGroup.name,
  );
}

function buildRejectRules() {
  return rejectRuleProviderNames.map(
    (providerName) => `RULE-SET,${providerName},REJECT`,
  );
}

function buildDirectRuleProviderRules() {
  return directRuleProviderNames.map(
    (providerName) => `RULE-SET,${providerName},DIRECT`,
  );
}

function buildProxyRuleProviderRules(proxyPolicy) {
  if (!proxyPolicy) return [];

  return proxyRuleProviderNames.map(
    (providerName) => `RULE-SET,${providerName},${proxyPolicy}`,
  );
}

function uniqueRules(rules) {
  const seen = new Set();
  const result = [];

  for (const rule of rules) {
    if (typeof rule !== "string") continue;
    if (seen.has(rule)) continue;
    seen.add(rule);
    result.push(rule);
  }

  return result;
}

function getProxyGroups(config) {
  return Array.isArray(config["proxy-groups"]) ? config["proxy-groups"] : [];
}

function getProxyGroupNames(config) {
  const groups = getProxyGroups(config);

  return groups.map((group) => group && group.name).filter(Boolean);
}

function resolveProxyPolicy(config, profileName) {
  const groupNames = new Set(getProxyGroupNames(config));

  // 1. 先按 profileName 精确匹配
  const mappedPolicy = profilePolicyMap[profileName];
  if (mappedPolicy && groupNames.has(mappedPolicy)) {
    return mappedPolicy;
  }

  // 2. 再按候选名称自动匹配
  for (const candidate of proxyPolicyCandidates) {
    if (groupNames.has(candidate)) {
      return candidate;
    }
  }

  // 3. 最后兜底：选第一个看起来像“可出站代理组”的组
  const groups = getProxyGroups(config);
  const fallbackGroup = groups.find((group) => {
    if (!group || !group.name || !group.type) return false;
    return ["select", "url-test", "fallback", "load-balance"].includes(
      group.type,
    );
  });

  return fallbackGroup ? fallbackGroup.name : null;
}

function getOldRules(config) {
  return Array.isArray(config.rules) ? config.rules : [];
}

function mergeProxyRules(config, profileName) {
  const oldRules = getOldRules(config);

  const proxyPolicy = resolveProxyPolicy(config, profileName);
  if (!proxyPolicy) {
    console.warn(
      "[clash-verge] No proxy policy found. Proxy rules were skipped.",
    );
  }

  config.rules = uniqueRules(
    buildDirectRuleProviderRules()
      .concat(buildRejectRules())
      .concat(buildAiProxyRules(config))
      .concat(buildPayPalProxyRules(config))
      .concat(buildTikTokProxyRules(config))
      .concat(buildYouTubeProxyRules(config))
      .concat(buildGoogleServiceProxyRules(config))
      .concat(buildProxyRuleProviderRules(proxyPolicy))
      .concat(
        buildProxyGroupRuleProviderRules(
          config,
          ["Google"],
          googleProxyGroup.name,
        ),
      )
      .concat(oldRules),
  );
}

function getProxyName(proxy) {
  return proxy && typeof proxy.name === "string" ? proxy.name : "";
}

function getProxyRegionRank(proxyName) {
  const region = getProxyRegion(proxyName);
  if (region) return proxyRegions.indexOf(region);

  return proxyRegions.length;
}

function hasProxyCode(proxyName, code) {
  const normalizedProxyName = proxyName.toUpperCase();
  const normalizedCode = code.toUpperCase();
  let matchIndex = normalizedProxyName.indexOf(normalizedCode);

  while (matchIndex !== -1) {
    const previousCharacter = normalizedProxyName[matchIndex - 1] || "";
    const nextCharacter =
      normalizedProxyName[matchIndex + normalizedCode.length] || "";
    const hasLetterBefore = /[A-Z]/.test(previousCharacter);
    const hasLetterAfter = /[A-Z]/.test(nextCharacter);

    // 地区代码两侧不能紧邻英文字母，避免把 "RUS" 之类的片段误判为 "US"。
    if (!hasLetterBefore && !hasLetterAfter) return true;

    matchIndex = normalizedProxyName.indexOf(normalizedCode, matchIndex + 1);
  }

  return false;
}

function matchesProxyNameRule(proxyName, rule) {
  const normalizedProxyName = proxyName.toLowerCase();
  const keywords = Array.isArray(rule.keywords) ? rule.keywords : [];
  const codes = Array.isArray(rule.codes) ? rule.codes : [];

  const matchesKeyword = keywords.some((keyword) => {
    return normalizedProxyName.includes(keyword.toLowerCase());
  });

  return matchesKeyword || codes.some((code) => hasProxyCode(proxyName, code));
}

function getProxyRegion(proxyName) {
  if (typeof proxyName !== "string") return null;

  return (
    proxyRegions.find((region) => matchesProxyNameRule(proxyName, region)) ||
    null
  );
}

function shouldExcludeProxyName(proxyName) {
  if (typeof proxyName !== "string") return false;

  return excludedProxyNameRules.some((rule) => {
    return matchesProxyNameRule(proxyName, rule);
  });
}

function shouldIncludeProxyName(proxyName) {
  if (typeof proxyName !== "string") return false;
  if (includedProxyNameRules.length === 0) return true;

  return includedProxyNameRules.some((rule) => {
    return matchesProxyNameRule(proxyName, rule);
  });
}

function shouldKeepProxyName(proxyName) {
  return (
    shouldIncludeProxyName(proxyName) && !shouldExcludeProxyName(proxyName)
  );
}

/** 配置原生订阅下载和测速；保留 YAML 中的下载出口、更新周期和来源前缀。 */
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
    // use 引入的节点不由代理组的 url 字段测速，必须启用 provider 自身的检测。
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
  // Mihomo 用反引号分隔多个筛选式，字面量反引号必须写为十六进制转义。
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/`/g, "\\x60");
}

/** 从名称当前位置开始匹配规则，保留 codes 两侧不紧邻英文字母的约束。 */
function buildProxyNameRulePattern(rules) {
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

/**
 * 生成 Mihomo regexp2 筛选式，在来源前缀之后匹配原始节点名。
 * 断言同时约束黑白名单和地区；较早地区优先，与 getProxyRegion 一致。
 * filter 仅作用于 use 引入的节点，显式 proxies 中的组引用不受影响。
 */
function buildProviderFilter(config, providerNames, regionId) {
  const prefixes = Array.from(
    new Set(
      providerNames.map((name) => {
        return escapeRegex(
          config["proxy-providers"][name].override["additional-prefix"],
        );
      }),
    ),
  ).sort((left, right) => right.length - left.length);
  // 前缀重叠时只消费最长前缀，禁止断言失败后回退并把来源文字当成节点名。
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
    const regionIndex = proxyRegions.findIndex(
      (region) => region.id === regionId,
    );
    pattern += `(?=${buildProxyNameRulePattern([proxyRegions[regionIndex]])})`;
    if (regionIndex > 0) {
      pattern += `(?!${buildProxyNameRulePattern(proxyRegions.slice(0, regionIndex))})`;
    }
  }
  return `${pattern}[\\s\\S]*$`;
}

/** 接入当前主代理组，追加 use 时去重，保留原有显式节点和策略组引用。 */
function attachProxyProviders(config, profileName, providerNames) {
  if (providerNames.length === 0) return;
  const policy = resolveProxyPolicy(config, profileName);
  const group = getProxyGroups(config).find(
    (group) => group && group.name === policy,
  );
  if (!group) {
    console.warn(
      "[clash-verge] No main proxy group found. External providers were not attached to a main group.",
    );
    return;
  }
  // filter 也会筛选 include-all-proxies 引入的节点，先展开为显式节点以保留主订阅。
  if (group["include-all"] || group["include-all-proxies"]) {
    group.proxies = Array.from(
      new Set([...(group.proxies || []), ...getProxyNameSet(config)]),
    );
  }
  group.use = Array.from(new Set([...(group.use || []), ...providerNames]));
  group.filter = buildProviderFilter(config, providerNames);
  // include-all-providers 会使 use 失效，禁用它以遵循明确列出的来源。
  delete group["include-all-providers"];
  delete group["include-all"];
  delete group["include-all-proxies"];
}

function ensureRegionProxyGroups(config, providerNames) {
  if (!Array.isArray(config.proxies) && providerNames.length === 0) return;

  const keptProxyNames = (config.proxies || [])
    .map(getProxyName)
    .filter(Boolean)
    .filter((proxyName) => shouldKeepProxyName(proxyName));

  let groups = getProxyGroups(config);
  const removedGroupNames = new Set();

  for (const regionGroup of regionProxyGroups) {
    const regionProxyNames = keptProxyNames.filter((proxyName) => {
      const region = getProxyRegion(proxyName);

      return region && region.id === regionGroup.regionId;
    });

    if (regionProxyNames.length === 0 && providerNames.length === 0) {
      removedGroupNames.add(regionGroup.name);
      console.warn(
        `[clash-verge] No ${regionGroup.name} proxy nodes found. ${regionGroup.name} group was skipped.`,
      );
      continue;
    }

    const oldGroup = groups.find(
      (group) => group && group.name === regionGroup.name,
    );

    const nextGroup = {
      ...oldGroup,
      name: regionGroup.name,
      type: "select",
      icon: oldGroup?.icon || regionGroup.icon,
      proxies: regionProxyNames,
    };

    if (providerNames.length > 0) {
      nextGroup.use = providerNames.slice();
      nextGroup.filter = buildProviderFilter(
        config,
        providerNames,
        regionGroup.regionId,
      );
      nextGroup["empty-fallback"] = "REJECT";
      // 地区组只允许显式地区节点和通过地区筛选的 provider 节点。
      delete nextGroup["include-all"];
      delete nextGroup["include-all-providers"];
      delete nextGroup["include-all-proxies"];
      delete nextGroup["exclude-filter"];
      delete nextGroup["exclude-type"];
    }

    // 手动选择组不需要延迟检测字段，清理原地区组可能残留的配置。
    delete nextGroup.url;
    delete nextGroup.interval;
    delete nextGroup.lazy;
    delete nextGroup.tolerance;

    if (oldGroup) {
      groups[groups.indexOf(oldGroup)] = nextGroup;
    } else {
      groups.push(nextGroup);
    }
  }

  if (removedGroupNames.size > 0) {
    groups = groups.filter(
      (group) => !group || !removedGroupNames.has(group.name),
    );
  }

  config["proxy-groups"] = groups;
}

function getManagedProxyGroupProxies(config, profileName, groupName) {
  const groupNames = new Set(getProxyGroupNames(config));
  const candidates = [
    resolveProxyPolicy(config, profileName),
    ...regionProxyGroups.map((regionGroup) => regionGroup.name),
  ];

  return Array.from(new Set(candidates)).filter(
    (candidate) =>
      candidate && candidate !== groupName && groupNames.has(candidate),
  );
}

function ensureSelectProxyGroup(config, profileName, definition, warnMessage) {
  const groups = getProxyGroups(config);
  const oldGroup = groups.find(
    (group) => group && group.name === definition.name,
  );
  const proxies = getManagedProxyGroupProxies(
    config,
    profileName,
    definition.name,
  );

  if (proxies.length === 0) {
    config["proxy-groups"] = groups.filter(
      (group) => !group || group.name !== definition.name,
    );
    console.warn(warnMessage);
    return;
  }

  const nextGroup = {
    ...oldGroup,
    ...definition,
    icon: oldGroup?.icon || definition.icon,
    proxies,
  };

  // 手动选择组不需要延迟检测字段，避免订阅自带的 url-test 配置残留。
  delete nextGroup.url;
  delete nextGroup.interval;

  if (oldGroup) {
    groups[groups.indexOf(oldGroup)] = nextGroup;
  } else {
    groups.push(nextGroup);
  }

  config["proxy-groups"] = groups;
}

function removeProxyGroup(config, groupName) {
  const groups = getProxyGroups(config);
  const nextGroups = groups.filter(
    (group) => !group || group.name !== groupName,
  );

  if (nextGroups.length !== groups.length) {
    config["proxy-groups"] = nextGroups;
  }
}

function compareProxyRegion(left, right) {
  if (left.rank !== right.rank) {
    return left.rank - right.rank;
  }

  return left.index - right.index;
}

function getProxyNameSet(config) {
  if (!Array.isArray(config.proxies)) return new Set();

  return new Set(config.proxies.map(getProxyName).filter(Boolean));
}

function filterAndSortProxyGroupProxies(config) {
  const proxyNames = getProxyNameSet(config);
  if (proxyNames.size === 0) return;

  for (const group of getProxyGroups(config)) {
    if (!group || !Array.isArray(group.proxies)) continue;

    // 只跟踪订阅节点，策略组引用、DIRECT、REJECT 等固定项不参与筛选。
    const hadProxyNode = group.proxies.some((proxyName) =>
      proxyNames.has(proxyName),
    );

    group.proxies = group.proxies.filter((proxyName) => {
      if (!proxyNames.has(proxyName)) return true;

      return shouldKeepProxyName(proxyName);
    });

    const hasProxyNode = group.proxies.some((proxyName) =>
      proxyNames.has(proxyName),
    );

    // 仅当原组含订阅节点且筛选后清空时告警，避免对纯策略组误报。
    if (hadProxyNode && !hasProxyNode) {
      console.warn(
        `[clash-verge] No proxy nodes remain in group "${group.name || "<unnamed>"}" after whitelist/blacklist filtering.`,
      );
    }

    const sortedProxyNames = group.proxies
      .map((proxyName, index) => ({
        proxyName,
        index,
        rank:
          typeof proxyName === "string"
            ? getProxyRegionRank(proxyName)
            : proxyRegions.length,
      }))
      .filter((item) => proxyNames.has(item.proxyName))
      .sort(compareProxyRegion)
      .map((item) => item.proxyName);

    let sortedIndex = 0;
    group.proxies = group.proxies.map((proxyName) => {
      // 非订阅项保留原位置，只依次替换订阅节点所在的槽位。
      if (!proxyNames.has(proxyName)) {
        return proxyName;
      }

      const sortedProxyName = sortedProxyNames[sortedIndex];
      sortedIndex += 1;

      return sortedProxyName;
    });
  }
}

function main(config, profileName) {
  removeProxyGroup(config, "OpenAI");
  const providerNames = prepareProxyProviders(config);
  attachProxyProviders(config, profileName, providerNames);
  ensureRegionProxyGroups(config, providerNames);
  ensureSelectProxyGroup(
    config,
    profileName,
    aiProxyGroup,
    "[clash-verge] No proxy groups found for AI. AI rules were skipped.",
  );
  ensureSelectProxyGroup(
    config,
    profileName,
    paypalProxyGroup,
    "[clash-verge] No proxy groups found for PayPal. PayPal rules were skipped.",
  );
  ensureSelectProxyGroup(
    config,
    profileName,
    tiktokProxyGroup,
    "[clash-verge] No proxy groups found for TikTok. TikTok rules were skipped.",
  );
  ensureSelectProxyGroup(
    config,
    profileName,
    youtubeProxyGroup,
    "[clash-verge] No proxy groups found for YouTube. YouTube rules were skipped.",
  );
  ensureSelectProxyGroup(
    config,
    profileName,
    googleProxyGroup,
    "[clash-verge] No proxy groups found for Google. Google rules were skipped.",
  );
  filterAndSortProxyGroupProxies(config);
  mergeProxyRules(config, profileName);
  return config;
}
