# Network Config Set

个人使用的代理规则和 Clash Verge Rev 扩展脚本。规则文件可供 Clash/Mihomo 与 Quantumult X 引用，扩展脚本用于整理订阅节点、创建策略组并合并自定义规则。

## 文件说明

### Clash 配置

| 路径 | 用途 |
| --- | --- |
| [global-extend-config.yaml](config/clash/global-extend-config.yaml) | 全局公共 `rule-providers` |
| [global-extend-script.js](config/clash/global-extend-script.js) | 全局 DNS、QUIC 域名嗅探、节点整理、策略组和规则合并 |
| [profile-extend-config.yaml](config/clash/profile-extend-config.yaml) | 当前 profile 的外部节点 `proxy-providers` 模板 |
| [profile-extend-script.js](config/clash/profile-extend-script.js) | 当前 profile 的外部节点接入和两项 DNS 覆写 |
| [profile-prepend-rules.yaml](config/clash/profile-prepend-rules.yaml) | 当前 profile 的自定义 rule |

### 规则文件

| Clash/Mihomo | Quantumult X | 用途 |
| --- | --- | --- |
| [ad.yaml](rules/clash/ad.yaml) | [ad.list](rules/quantumult-x/ad.list) | 广告拦截规则 |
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

- 全局扩展配置提供公共规则集。全局脚本设置公共 DNS 与 QUIC 域名嗅探，并统一整理订阅节点、策略组和规则。
- 订阅扩展配置提供 `proxy-providers`。订阅脚本将外部节点接入主代理组和已有的 US、JP 地区组，不新建策略组，也不修改分流规则。**没有配置外部节点时，跳过此步骤**。
- 国内域名（`geosite:cn`）和原有的 `private` 类域名使用阿里、腾讯 DoH，其余公网域名默认使用 Cloudflare、Google DoH。代理节点地址默认使用阿里、腾讯 DoH，`sakura.node` 及其子域使用专用 DoH。
- 订阅脚本默认继承全局 DNS。需要单独调整时，在订阅脚本的 `dnsOverrides` 中填写对应字段；每个字段的值会整体替换，包括策略映射。

公共 DNS 及节点、策略组和规则的自定义配置在全局脚本开头。如果启用了外部节点并修改了主代理组、地区识别或黑白名单，也要同步订阅脚本开头的对应设置。

- `dnsOverrides`：公共 DNS；单独调整某个订阅时，修改该订阅脚本中的同名配置。
- `profilePolicyMap`：profile 名称与代理组名称的对应关系。
- `proxyPolicyCandidates`：profile 未命中时的代理组候选名称。
- `proxyRegionMap`：地区定义映射（ID -> `{ name, keywords, codes }`），统一维护各地区匹配规则。
- `proxyRegions`：地区识别和排列顺序（填写 `proxyRegionMap` 中的地区 ID），匹配的节点优先排列，其余节点保留原有顺序。
- `regionProxyGroups`：地区策略组定义，`regionId` 对应 `proxyRegions` 中的地区 ID，`name` 可带 emoji。
- `excludedProxyNameRules`：节点名称黑名单，支持填写地区 ID 或自定义匹配规则对象。
- `includedProxyNameRules`：节点名称白名单，支持填写地区 ID 或自定义匹配规则对象。非空时只保留命中的订阅节点；黑名单优先，空数组表示不限制。
- `openaiProxyGroup`、`geminiProxyGroup`、`tiktokProxyGroup`、`youtubeProxyGroup`、`googleProxyGroup`、`paypalProxyGroup`：各服务的手动选择策略组，默认可选择当前主代理组及可用的 `🗽 US`、`🗼 JP`；其中 `tiktokProxyGroup`、`paypalProxyGroup` 设置了 `includeMainPolicy: false`，仅保留 `🗽 US`、`🗼 JP`。
- `selectProxyGroups`：手动选择策略组的创建与显示顺序（与规则匹配顺序相互独立）。**Mihomo 使用首条命中的规则，修改这个列表时需保留所需的优先级。**
- `ruleProviderRules`：各 `rule-provider` 的匹配优先级与目标策略（支持固定策略 `policy`、当前主代理组 `useMainPolicy` 或自定义策略组 `group`）。

### Clash/Mihomo 规则

规则文件可通过以下原始地址作为 `rule-provider` 引用：

```yaml
rule-providers:
  AD:
    type: http
    behavior: domain
    url: "https://raw.githubusercontent.com/gwyntoria/network_config_set/refs/heads/main/rules/clash/ad.yaml"
    path: ./rules/AD.yaml
    interval: 86400
```

这些文件采用包含 `payload` 的 provider 格式。

广告规则应使用 `REJECT`，Anthropic 规则应接入代理策略，游戏规则按文件名分别接入直连策略和代理策略。

**规则匹配依赖顺序，请把需要优先命中的规则放在兜底规则之前。**

### Quantumult X 规则

可引用以下规则地址：

```text
https://raw.githubusercontent.com/gwyntoria/network_config_set/main/rules/quantumult-x/ad.list, tag=AD, update-interval=172800, opt-parser=false, enable=true
```

**这些列表已包含策略。** 但使用时依然可以指定 `force-policy` 。

Quantumult X 的分流类型只有 `HOST`、`HOST-SUFFIX`、`HOST-WILDCARD`、`HOST-KEYWORD`、`USER-AGENT`、`IP-CIDR`、`IP6-CIDR`、`IP-ASN`、`GEOIP`，不支持 `HOST-REGEX`。Clash 规则中的 `DOMAIN-REGEX` 在 QX 列表里用 `HOST-WILDCARD` 等价表达（`*` 匹配任意字符），因此两边条目数可能不同。

## 规则参考来源

- 广告规则：[earoftoast/clash-rules](https://github.com/earoftoast/clash-rules)。
- Anthropic 规则： [xiaolai/anthropic-claude-surge-rules-set](https://github.com/xiaolai/anthropic-claude-surge-rules-set)。
- Gemini 规则：[blackmatrix7 的 Gemini 规则](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/Gemini/Gemini.yaml)、[Google AI Studio](https://aistudio.google.com/)。
- OpenAI 规则：[OpenAI 官方网络建议](https://help.openai.com/en/articles/9247338-network-recommendations-for-chatgpt-errors-on-web-and-apps)。
- TikTok 规则：[blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script)、[ddgksf2013/Filter](https://github.com/ddgksf2013/Filter)、[v2fly/domain-list-community](https://github.com/v2fly/domain-list-community)。
- YouTube 规则：[blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script)、[v2fly/domain-list-community](https://github.com/v2fly/domain-list-community)、[MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat)。
- PayPal 规则：[blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script)、[v2fly/domain-list-community](https://github.com/v2fly/domain-list-community)、[MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat)。
- 游戏平台规则： [blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script)。
