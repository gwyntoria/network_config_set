// 深模块：分析原配置策略组语义，并按「主代理组 → 地区策略组 → 服务策略组」纯函数式重建策略组。

export function rebuildProxyGroups({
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
