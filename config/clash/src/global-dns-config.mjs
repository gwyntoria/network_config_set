// 强制写入 Mihomo 的公共 DNS 配置，整体替换订阅自带或 GUI「DNS 覆写」中的对应字段。
// 目的：
// 1. 统一使用国内 DoH：避免订阅自带的境外 fallback 在国内直连超时；
// 2. 显式配置 proxy-server-nameserver：保证节点服务器域名走干净通道解析；
// 3. 固定 fake-ip 模式：代理流量按域名分流，不依赖本地解析结果。
// prettier-ignore
export const dnsOverrides = {
  "enable": true,
  "ipv6": false,
  "listen": "127.0.0.1:1053",
  "enhanced-mode": "fake-ip",
  "fake-ip-range": "198.18.0.1/16",

  "fake-ip-filter": [
    "*.lan",
    "*.local",
    "+.stun.*.*",
    "+.stun.*.*.*",
    "time.*.com",
    "ntp.*.com",
    "localhost.ptlogin2.qq.com",
    "+.msftconnecttest.com",
    "+.msftncsi.com",
    "+.market.xiaomi.com",
    "*.arpa",
  ],

  "respect-rules": true,

  // DNS 引导服务器：解析 DNS 上游服务器域名，必须使用 IP 地址
  "default-nameserver": [
    "223.5.5.5",
    "119.29.29.29",
  ],
  // 默认 DNS 上游（respect-rules: true 时遵循分流规则）
  "nameserver": [
    "https://dns.google/dns-query",
    "https://cloudflare-dns.com/dns-query", // cloudflare
  ],
  // 代理节点域名解析专用 DNS，避免循环依赖
  "proxy-server-nameserver": [
    "https://dns.alidns.com/dns-query",
    "https://doh.pub/dns-query",
  ],
  // 为特定代理节点指定 DNS
  "proxy-server-nameserver-policy": {
    "+.sakura.node": [
      "https://public-dns.yusaku.uk:8443/dns-query/4d6vgt1smh5afs",
      "https://47.103.23.157:843/dns-query/4d6vgt1smh5afs#skip-cert-verify=true",
    ],
  },
  // DIRECT 出站使用的 DNS
  "direct-nameserver": [
    "https://dns.alidns.com/dns-query",
    "https://doh.pub/dns-query",
  ],
};
