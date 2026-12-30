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

客户端订阅下表中的文件。修改两端共用的规则时，只编辑 [`rules/src/`](rules/src/) 下对应的 `.list`，并按[共享规则维护指南](rules/README.md)重新生成和校验。网易云音乐和 `personality.list` 仍在各自的平台目录中手动维护。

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
| [bilibili.yaml](rules/clash/bilibili.yaml) | [bilibili.list](rules/quantumult-x/bilibili.list) | Clash 使用哔哩哔哩策略组，QX 国内站直连、国际站走 `HK` |
| [spotify.yaml](rules/clash/spotify.yaml) | [spotify.list](rules/quantumult-x/spotify.list) | Clash 使用 Spotify 策略组，QX 走 `proxy` |
| [streaming.yaml](rules/clash/streaming.yaml) | [streaming.list](rules/quantumult-x/streaming.list) | 流媒体规则，Clash 使用主代理组，QX 走 `proxy` |
| [netease-music.yaml](rules/clash/netease-music.yaml) | - | 网易云音乐直连规则 |
| - | [personality.list](rules/quantumult-x/personality.list) | 自用补充规则 |

### Quantumult X 重写

| 路径 | 用途 | 处理方式 |
| --- | --- | --- |
| [bilibili.conf](rewrite/bilibili.conf) | 哔哩哔哩简化版，过滤开屏和首页推荐广告，精简导航、个人页和搜索推荐 | [bilibili_json.js](rewrite/scripts/bilibili_json.js) 改写 JSON 响应 |
| [hongguo.conf](rewrite/hongguo.conf) | 红果短剧去广告，拦截穿山甲请求和广告素材，对字节广告接口返回空 JSON | QX 原生 `reject` 和 `reject-dict` |
| [rednote.conf](rewrite/rednote.conf) | 小红书开屏、信息流和搜索去广告，处理图片及视频水印 | QX 原生拦截和 [redbook_json.js](rewrite/scripts/redbook_json.js) 响应改写 |

## 使用说明

### Clash Verge Rev 扩展配置

1. 将 [`global-extend-config.yaml`](config/clash/global-extend-config.yaml) 复制到 *全局扩展配置（config）*。
2. 将 [`global-extend-script.js`](config/clash/global-extend-script.js) 复制到 *全局扩展脚本（script）*。
3. 如果需要在一个订阅（profile）中使用另一个订阅的节点，右键需要使用外部订阅节点的订阅，将 [`profile-extend-config.yaml`](config/clash/profile-extend-config.yaml) 复制到该订阅的*扩展配置*，填写其外部订阅来源；不需要外部节点时，不需要配置。
4. 需要接入外部节点或单独调整 DNS 时，将 [`profile-extend-script.js`](config/clash/profile-extend-script.js) 复制到该订阅的*扩展脚本*。两项都不需要时，可以省略这一步。使用脚本管理 DNS 时，建议关闭客户端的「DNS 覆写」。

执行顺序、DNS 行为、`dnsOverrides` 覆写与源码构建测试见 [`config/clash/README.md`](config/clash/README.md)。

### Clash/Mihomo 规则

规则文件采用包含 `payload` 的 provider 格式，可通过以下原始地址作为 `rule-provider` 引用：

```yaml
rule-providers:
  BiliBili:
    type: http
    behavior: classical
    url: "https://raw.githubusercontent.com/gwyntoria/network_config_set/refs/heads/main/rules/clash/bilibili.yaml"
    path: ./rules/BiliBili.yaml
    interval: 86400
```

**规则匹配依赖顺序，请把需要优先命中的规则放在兜底规则之前。**

### Quantumult X 规则

可引用以下规则地址：

```text
https://raw.githubusercontent.com/gwyntoria/network_config_set/main/rules/quantumult-x/bilibili.list, tag=BiliBili, update-interval=172800, opt-parser=false, enable=true
```

共享规则的源文件语法、构建校验与 OpenAI 语音网段同步见 [`rules/README.md`](rules/README.md)。

## 规则参考来源

- Anthropic 规则：[xiaolai/anthropic-claude-surge-rules-set](https://github.com/xiaolai/anthropic-claude-surge-rules-set)。
- Gemini 规则：[blackmatrix7 的 Gemini 规则](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/Gemini/Gemini.yaml)、[Google AI Studio](https://aistudio.google.com/)。
- OpenAI 规则：[OpenAI 官方网络建议](https://help.openai.com/en/articles/9247338-network-recommendations-for-chatgpt-errors-on-web-and-apps)。
- TikTok 规则：[blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script)、[ddgksf2013/Filter](https://github.com/ddgksf2013/Filter)、[v2fly/domain-list-community](https://github.com/v2fly/domain-list-community)。
- YouTube 规则：[blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script)、[v2fly/domain-list-community](https://github.com/v2fly/domain-list-community)、[MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat)。
- PayPal 规则：[blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script)、[v2fly/domain-list-community](https://github.com/v2fly/domain-list-community)、[MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat)。
- 游戏平台规则：[blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script)。
