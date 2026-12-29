// 深模块：将 profile-extend-config.yaml 提供的外部 proxy-providers 接入全局脚本已重建的主代理组与地区组。
// 前置约定：始终在 global-extend-script.js 之后执行，不新建策略组，也不修改分流规则。

export function attachExternalProviders({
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
