# Network Config Set

个人使用的代理规则和 Clash Verge Rev 扩展脚本。规则文件可供 Clash/Mihomo 与 Quantumult X 引用，扩展脚本用于整理订阅节点、创建策略组并合并自定义规则。

## 文件说明

### Clash 配置

| 路径 | 用途 |
| --- | --- |
| [config/clash/src/](config/clash/src/) | 两份扩展脚本的共享模块化源码与策略配置 |
| [build-clash-scripts.mjs](scripts/build-clash-scripts.mjs) | 零依赖构建脚本，将 `config/clash/src/` 生成为两份独立成品脚本 |
| [global-extend-config.yaml](config/clash/global-extend-config.yaml) | 全局公共 `rule-providers` |
| [global-extend-script.js](config/clash/global-extend-script.js) | 全局 DNS、QUIC 域名嗅探、节点整理、策略组重建与规则清理（由 `config/clash/src/` 构建生成） |
| [profile-extend-config.yaml](config/clash/profile-extend-config.yaml) | 当前 profile 的外部节点 `proxy-providers` 模板 |
| [profile-extend-script.js](config/clash/profile-extend-script.js) | 当前 profile 的外部节点接入与 DNS 覆写（由 `config/clash/src/` 构建生成） |
| [profile-prepend-rules.yaml](config/clash/profile-prepend-rules.yaml) | 当前 profile 的自定义 rule |

### 规则文件

| Clash/Mihomo | Quantumult X | 用途 |
| --- | --- | --- |
| [anthropic.yaml](rules/clash/anthropic.yaml) | [anthropic.list](rules/quantumult-x/anthropic.list) | Anthropic 代理规则 |
| [gemini.yaml](rules/clash/gemini.yaml) | [gemini.list](rules/quantumult-x/gemini.list) | Gemini、Google AI Studio 和 Gemini API 代理规则 |
| [openai.yaml](rules/clash/openai.yaml) | [openai.list](rules/quantumult-x/openai.list) | OpenAI 代理规则 |
| [tiktok.yaml](rules/clash/tiktok.yaml) | [tiktok.list](rules/quantumult-x/tiktok.list) | TikTok 代理规则（排除国内抖音域名） |
| [youtube.yaml](rules/clash/youtube.yaml) | [youtube.list](rules/quantumult-x/youtube.list) | YouTube 代理规则 |
| [google.yaml](rules/clash/google.yaml) | [google.list](rules/quantumult-x/google.list) | Google 通用服务代理规则 |
| [paypal.yaml](rules/clash/paypal.yaml) | [paypal.list](rules/quantumult-x/paypal.list) | PayPal 代理规则 |
| [game-direct.yaml](rules/clash/game-direct.yaml) | [game.list](rules/quantumult-x/game.list) | 游戏下载与国内服务直连规则 |
| [game-proxy.yaml](rules/clash/game-proxy.yaml) | 同上 | 游戏商店、社区与账号服务代理规则 |
| - | [bilibili.list](rules/quantumult-x/bilibili.list) | 哔哩哔哩国内站直连、国际站代理规则 |
| - | [spotify.list](rules/quantumult-x/spotify.list) | Spotify 代理规则 |
| - | [streaming.list](rules/quantumult-x/streaming.list) | 流媒体代理规则 |
| - | [personality.list](rules/quantumult-x/personality.list) | 自用补充规则 |

### Quantumult X 重写

| 路径 | 用途 | 处理方式 |
| --- | --- | --- |
| [bilibili.conf](rewrite/bilibili.conf) | 哔哩哔哩简化版，过滤开屏和首页推荐广告，精简导航、个人页和搜索推荐 | [bilibili_json.js](rewrite/scripts/bilibili_json.js) 改写 JSON 响应 |
| [hongguo.conf](rewrite/hongguo.conf) | 红果短剧去广告，拦截穿山甲请求和广告素材，对字节广告接口返回空 JSON | QX 原生 `reject` 和 `reject-dict` |
| [rednote.conf](rewrite/rednote.conf) | 小红书开屏、信息流和搜索去广告，处理图片及视频水印 | QX 原生拦截和 [redbook_json.js](rewrite/scripts/redbook_json.js) 响应改写 |

## 使用说明

### Clash Verge Rev 扩展配置

1. 将 [`global-extend-config.yaml`](config/clash/global-extend-config.yaml) 复制到 *全局扩展配置(config)*。
2. 将 [`global-extend-script.js`](config/clash/global-extend-script.js) 复制到 *全局扩展脚本(script)*。
3. 如果需要在一个订阅(profile)中使用另一个订阅的节点，右键需要使用外部订阅节点的订阅，将 [`profile-extend-config.yaml`](config/clash/profile-extend-config.yaml) 复制到该订阅的*扩展配置*，填写其外部订阅来源；不需要外部节点时，不需要配置。
4. 需要接入外部节点或单独调整 DNS 时，将 [`profile-extend-script.js`](config/clash/profile-extend-script.js) 复制到该订阅的*扩展脚本*。两项都不需要时，可以省略这一步。使用脚本管理 DNS 时，建议关闭客户端的「DNS 覆写」。

#### 拓展配置及脚本补充说明

clash verge rev 的执行顺序为：全局扩展配置 → 全局扩展脚本 → 订阅扩展配置 → 订阅扩展脚本。

因此：

- 全局扩展配置提供公共规则集。全局脚本设置公共 DNS 与 QUIC 域名嗅探，移除原 profile 的策略组并按「主代理组 → 地区组 → 服务组」统一重建，同时改写原主代理组与直连/拦截包装组规则、删除引用已删策略组的规则、统一末尾 `MATCH` 规则并清理未使用的 `rule-providers`。
- 订阅扩展配置提供 `proxy-providers`。订阅脚本**始终在全局脚本之后执行**，将外部节点接入主代理组和显式开启 `attachExternalProviders` 的地区组（默认 `🗽 US`、`🗼 JP`，不含 `🇭🇰 香港`），不新建策略组，也不修改分流规则。**没有配置外部节点时，跳过此步骤**。
- 公共 DNS 启用 `respect-rules: true`：直连出站使用 `direct-nameserver`（阿里、腾讯 DoH），代理 DNS 上游使用 Google、Cloudflare DoH；代理节点域名默认使用 `proxy-server-nameserver`（阿里、腾讯 DoH），`sakura.node` 及其子域使用专用 DoH。
- 订阅脚本默认继承全局 DNS。需要单独调整时，可在复制到 Clash Verge Rev 后直接修改订阅脚本顶部的 `dnsOverrides`；每个字段的值会整体替换，包括策略映射。

仓库内的策略与脚本源码统一维护在 [`config/clash/src/`](config/clash/src/)。修改配置或逻辑后运行以下命令重新生成两份独立脚本并执行测试：

```bash
node scripts/build-clash-scripts.mjs
node --test tests/clash/*.test.mjs
```

主要配置项（位于 `ponfig/clash/src/global-dns-config.mjs`、`shared-policy-config.mjs`、`global-policy-config.mjs`）：

- `dnsOverrides`：公共 DNS；单独调整某个订阅时，修改该订阅脚本顶部的同名配置。
- `mainProxyGroup`：重建后的统一主代理组定义（默认 `🚀 节点选择`），仅保留筛选并按地区排序后的订阅节点。
- `profilePolicyMap`：profile 名称与原主代理组名称的对应关系（用于在移除原策略组前识别原主代理规则）。
- `proxyPolicyCandidates`：profile 未命中时的原主代理组候选名称。
- `proxyMatchers`：节点匹配规则映射（ID -> `{ name, keywords, codes }`），统一维护各地区及属性（如 `V6`）的匹配规则。
- `proxyRegions`：地区识别和排列顺序（填写 `proxyMatchers` 中的 ID），两份脚本自动共享，匹配的节点优先排列，其余节点保留原有顺序。
- `regionProxyGroups`：地区策略组定义，`regionId` 对应 `proxyRegions` 中的地区 ID，`includeInDefaultServiceGroups` 控制是否加入默认服务组选项，`attachExternalProviders` 控制是否接入外部节点。
- `excludedProxyNameRules`：节点名称黑名单，填写 `proxyMatchers` 中的 ID。
- `includedProxyNameRules`：节点名称白名单，填写 `proxyMatchers` 中的 ID。非空时只保留命中的订阅节点；黑名单优先，空数组表示不限制。
- `openaiProxyGroup`、`geminiProxyGroup`、`tiktokProxyGroup`、`bilibiliProxyGroup`、`youtubeProxyGroup`、`googleProxyGroup`、`paypalProxyGroup`：各服务的手动选择策略组，默认可选择当前主代理组及 `includeInDefaultServiceGroups: true` 的地区组；其中 `tiktokProxyGroup`、`paypalProxyGroup` 设置了 `includeMainPolicy: false`，`bilibiliProxyGroup` 默认直连并可切换至 `🇭🇰 香港`。
- `selectProxyGroups`：服务策略组的创建与显示顺序（与规则匹配顺序相互独立）。
- `ruleProviderRules`：各 `rule-provider` 的匹配优先级与目标策略（支持固定策略 `policy`、当前主代理组 `useMainPolicy` 或自定义策略组 `group`）。**Mihomo 使用首条命中的规则，修改这个列表时需保留所需的优先级。**

### Clash/Mihomo 规则

规则文件可通过以下原始地址作为 `rule-provider` 引用：

```yaml
rule-providers:
  BiliBili:
    type: http
    behavior: classical
    url: "https://raw.githubusercontent.com/gwyntoria/network_config_set/refs/heads/main/rules/clash/bilibili.yaml"
    path: ./rules/BiliBili.yaml
    interval: 86400
```

这些文件采用包含 `payload` 的 provider 格式。

广告规则应使用 `REJECT`，Anthropic 规则应接入代理策略，游戏规则按文件名分别接入直连策略和代理策略。

**规则匹配依赖顺序，请把需要优先命中的规则放在兜底规则之前。**

### Quantumult X 规则

可引用以下规则地址：

```text
https://raw.githubusercontent.com/gwyntoria/network_config_set/main/rules/quantumult-x/bilibili.list, tag=BiliBili, update-interval=172800, opt-parser=false, enable=true
```

**这些列表已包含策略。** 但使用时依然可以指定 `force-policy` 。

Quantumult X 的分流类型只有 `HOST`、`HOST-SUFFIX`、`HOST-WILDCARD`、`HOST-KEYWORD`、`USER-AGENT`、`IP-CIDR`、`IP6-CIDR`、`IP-ASN`、`GEOIP`，不支持 `HOST-REGEX`。Clash 规则中的 `DOMAIN-REGEX` 在 QX 列表里用 `HOST-WILDCARD` 等价表达（`*` 匹配任意字符），因此两边条目数可能不同。

## 规则参考来源

- Anthropic 规则： [xiaolai/anthropic-claude-surge-rules-set](https://github.com/xiaolai/anthropic-claude-surge-rules-set)。
- Gemini 规则：[blackmatrix7 的 Gemini 规则](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/Gemini/Gemini.yaml)、[Google AI Studio](https://aistudio.google.com/)。
- OpenAI 规则：[OpenAI 官方网络建议](https://help.openai.com/en/articles/9247338-network-recommendations-for-chatgpt-errors-on-web-and-apps)。
- TikTok 规则：[blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script)、[ddgksf2013/Filter](https://github.com/ddgksf2013/Filter)、[v2fly/domain-list-community](https://github.com/v2fly/domain-list-community)。
- YouTube 规则：[blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script)、[v2fly/domain-list-community](https://github.com/v2fly/domain-list-community)、[MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat)。
- PayPal 规则：[blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script)、[v2fly/domain-list-community](https://github.com/v2fly/domain-list-community)、[MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat)。
- 游戏平台规则： [blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script)。
