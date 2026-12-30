# Clash Verge Rev 扩展配置说明

本文件补充说明 Clash Verge Rev 扩展配置与脚本的执行顺序、DNS 行为，以及源码修改后的构建与测试方法。文件一览与快速接入步骤见根目录 [`README.md`](../../README.md)。

## 执行顺序与脚本职责

Clash Verge Rev 的执行顺序为：全局扩展配置 → 全局扩展脚本 → 订阅扩展配置 → 订阅扩展脚本。

- **全局扩展配置与脚本**（[`global-extend-config.yaml`](global-extend-config.yaml)、[`global-extend-script.js`](global-extend-script.js)）：全局扩展配置提供公共规则集；全局脚本设置公共 DNS 与 QUIC 域名嗅探，移除原 profile 的策略组并按「主代理组 → 地区组 → 服务组」统一重建，同时改写原主代理组与直连/拦截包装组规则、删除引用已删策略组的规则、统一末尾 `MATCH` 规则并清理未使用的 `rule-providers`。
- **订阅扩展配置与脚本**（[`profile-extend-config.yaml`](profile-extend-config.yaml)、[`profile-extend-script.js`](profile-extend-script.js)）：订阅扩展配置提供 `proxy-providers`；订阅脚本**始终在全局脚本之后执行**，将外部节点接入主代理组和显式开启 `attachExternalProviders` 的地区组（默认 `🗽 US`、`🗼 JP`，不含 `🇭🇰 香港`），不新建策略组，也不修改分流规则。**没有配置外部节点时，跳过此步骤**。

## DNS 行为与覆写

- 公共 DNS 启用 `respect-rules: true`：直连出站使用 `direct-nameserver`（阿里、腾讯 DoH），代理 DNS 上游使用 Google、Cloudflare DoH；代理节点域名默认使用 `proxy-server-nameserver`（阿里、腾讯 DoH），`sakura.node` 及其子域使用专用 DoH。
- 订阅脚本默认继承全局 DNS。需要单独调整时，可在复制到 Clash Verge Rev 后直接修改订阅脚本顶部的 `dnsOverrides`；每个字段的值会整体替换，包括策略映射。

## 源码构建与测试

仓库内的策略与脚本源码统一维护在 [`src/`](src/)。修改配置或逻辑后，在仓库根目录运行以下命令，通过 [`build-clash-scripts.mjs`](../../scripts/build-clash-scripts.mjs) 重新生成两份独立脚本并执行测试：

```bash
node scripts/build-clash-scripts.mjs
node --test tests/clash/*.test.mjs
```
