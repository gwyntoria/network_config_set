// 两个脚本共享的节点匹配规则与基础策略组定义。

// 节点匹配定义（ID -> { name, keywords, codes }），供地区排序、白名单、黑名单按 ID 引用。
// keywords 使用不区分大小写的子串匹配；codes 仅匹配两侧不紧邻英文字母的地区/属性代码。
// prettier-ignore
export const proxyMatchers = {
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
export const proxyRegions = [
  "JP",
  "US",
  "KR",
  "SG",
  "HK",
];

// 订阅节点与外部节点黑名单（填写 proxyMatchers 中的 ID）；命中后一定移除，空数组表示不排除。
// prettier-ignore
export const excludedProxyNameRules = [
  "V6",
];

// 订阅节点与外部节点白名单（填写 proxyMatchers 中的 ID）；非空时只保留命中节点，黑名单优先于白名单。
// prettier-ignore
export const includedProxyNameRules = [
  "JP",
  "US",
  "KR",
  "HK",
  "SG",
  "UK",
];

export const proxyGroupIconBaseUrl =
  "https://raw.githubusercontent.com/Koolson/Qure/master/IconSet/Color";

// 重建后的统一主代理组
export const mainProxyGroup = {
  name: "🚀 节点选择",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/Proxy.png`,
};

// 地区策略组：
// - includeInDefaultServiceGroups：是否加入默认服务策略组的可选项
// - attachExternalProviders：订阅扩展脚本是否将外部 proxy-providers 接入该地区组
export const regionProxyGroups = [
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
