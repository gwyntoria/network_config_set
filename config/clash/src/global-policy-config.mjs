// 全局脚本专用的原主组识别、服务策略组与规则集映射配置。

import {
  mainProxyGroup,
  proxyGroupIconBaseUrl,
  regionProxyGroups,
} from "./shared-policy-config.mjs";

// profile 名称 -> 原主代理组名称（用于在移除原策略组前识别原主代理规则）
export const profilePolicyMap = {
  CLOUD: "🔰 手动选择",
  GHELPER: "Ghelper",
};

// profileName 未命中时，按此候选列表自动识别原配置里的主代理组名
export const proxyPolicyCandidates = [
  "🚀 节点选择",
  "🔰 手动选择",
  "🔰国外流量",
  "Ghelper",
  "Proxy",
  "节点选择",
];

const usGroupName =
  regionProxyGroups.find((group) => group.regionId === "US")?.name || "🗽 US";

const jpGroupName =
  regionProxyGroups.find((group) => group.regionId === "JP")?.name || "🗼 JP";

const hongKongGroupName =
  regionProxyGroups.find((group) => group.regionId === "HK")?.name ||
  "🇭🇰 香港";

export const openaiProxyGroup = {
  name: "🔮 AI",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/ChatGPT.png`,
};

export const geminiProxyGroup = {
  name: "✨ Gemini",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/AI.png`,
};

export const tiktokProxyGroup = {
  name: "🎵 TikTok",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/TikTok.png`,
  includeMainPolicy: false,
};

export const bilibiliProxyGroup = {
  name: "📺 哔哩哔哩",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/bilibili.png`,
  proxies: ["DIRECT", hongKongGroupName],
};

export const youtubeProxyGroup = {
  name: "📺 YouTube",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/YouTube.png`,
};

export const spotifyProxyGroup = {
  name: "🎧 Spotify",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/Spotify.png`,
  proxies: [mainProxyGroup.name, usGroupName, jpGroupName, "DIRECT"],
};

export const googleProxyGroup = {
  name: "🌐 Google",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/Google.png`,
};

export const paypalProxyGroup = {
  name: "💳 PayPal",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/PayPal.png`,
  includeMainPolicy: false,
};

export const appleProxyGroup = {
  name: "🍎 Apple",
  type: "select",
  icon: `${proxyGroupIconBaseUrl}/Apple.png`,
  proxies: ["DIRECT", usGroupName],
};

// 服务策略组的创建与显示顺序（与规则匹配顺序相互独立）。
export const selectProxyGroups = [
  appleProxyGroup,
  bilibiliProxyGroup,
  paypalProxyGroup,
  tiktokProxyGroup,
  youtubeProxyGroup,
  spotifyProxyGroup,
  openaiProxyGroup,
  geminiProxyGroup,
  googleProxyGroup,
];

// 规则集（Rule Provider）匹配顺序与目标策略，Mihomo 按首条命中执行（与策略组显示顺序相互独立）。
// 目标支持三选一：policy（固定策略）、useMainPolicy（当前主代理组）、group（自定义策略组）。
export const ruleProviderRules = [
  { policy: "REJECT", providerNames: ["AD"] },
  { policy: "DIRECT", providerNames: ["GameDirect", "NetEaseMusic"] },
  { useMainPolicy: true, providerNames: ["GameProxy"] },
  { group: openaiProxyGroup, providerNames: ["OpenAI", "Anthropic"] },
  { group: paypalProxyGroup, providerNames: ["PayPal"] },
  { group: geminiProxyGroup, providerNames: ["Gemini"] },
  { group: youtubeProxyGroup, providerNames: ["YouTube"] },
  { group: googleProxyGroup, providerNames: ["Google"] },
  { group: tiktokProxyGroup, providerNames: ["TikTok"] },
  { group: bilibiliProxyGroup, providerNames: ["BiliBili"] },
  { group: appleProxyGroup, providerNames: ["Apple"] },
  { group: spotifyProxyGroup, providerNames: ["Spotify"] },
  { useMainPolicy: true, providerNames: ["Streaming"] },
];
