// 覆写 Mihomo DNS 配置（保留未列出的已有字段）。
export function applyDnsOverrides(config, overrides) {
  const currentDns =
    config.dns && typeof config.dns === "object" ? config.dns : {};
  config.dns = { ...currentDns, ...overrides };
}
