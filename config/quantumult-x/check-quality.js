/*
Quantumult X · 节点连接质量
添加下方远程任务后，在隧道运行时长按节点或策略执行。
耗时包含 HTTP 响应体传输。
每个服务请求一次，指定策略时包含 TCP 和 TLS 握手。Cloudflare 稳定性另行采样。

[task_local]
event-interaction https://raw.githubusercontent.com/gwyntoria/network_config_set/main/config/quantumult-x/check-quality.js, tag=节点连接质量, img-url=speedometer.system, enabled=true
*/

const policy = $environment.params
const cloudflare = ["Cloudflare", "https://www.cloudflare.com/cdn-cgi/trace", 200]
const services = [
  ["Google", "https://www.google.com/generate_204", 204],
  ["GitHub", "https://github.com/robots.txt", 200],
  ["YouTube", "https://www.youtube.com/generate_204", 204],
  ["ChatGPT", "https://chatgpt.com/robots.txt", 200],
  ["Gemini", "https://gemini.google.com/robots.txt", 200],
  cloudflare
]

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject("Timeout"), ms))
}

async function measure([name, url, expected], limit) {
  const start = Date.now()
  try {
    const response = await Promise.race([
      $task.fetch({
        url: url + (url.includes("?") ? "&" : "?") + "qx=" + start,
        opts: {policy, redirection: false}
      }),
      timeout(limit)
    ])
    const ms = Date.now() - start
    if (response.statusCode !== expected) return {name, error: "HTTP " + response.statusCode}
    return {name, ms}
  } catch (error) {
    return {name, error: /timeout|timed out/i.test(String(error?.error || error)) ? "超时" : "请求失败"}
  }
}

async function stability() {
  const deadline = Date.now() + 5000
  const samples = []
  while (samples.length < 5) {
    const remaining = deadline - Date.now()
    if (remaining <= 0) break
    samples.push(await measure(cloudflare, Math.min(2000, remaining)))
  }

  let total = 0, pairs = 0
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i]
    if (a.error || b.error) continue
    total += Math.abs(a.ms - b.ms)
    pairs++
  }
  const count = samples.length
  const ok = samples.filter(sample => !sample.error).length
  return [
    "响应波动　" + (pairs ? Math.round(total / pairs) + " ms" : "样本不足"),
    "请求成功率　" + (count ? Math.round(ok / count * 100) + "%（" + ok + "/" + count + "）" : "样本不足"),
    ...(count < 5 ? ["未执行　" + (5 - count) + " 次"] : [])
  ]
}

function median(results) {
  const times = results.filter(row => !row.error).map(row => row.ms).sort((a, b) => a - b)
  if (!times.length) return "无成功请求"
  const mid = Math.floor(times.length / 2)
  return (times.length % 2 ? times[mid] : Math.round((times[mid - 1] + times[mid]) / 2)) + " ms"
}

function serviceRow({name, ms, error}) {
  const prefix = "<b>" + name + "</b>　"
  if (error) return prefix + error + " ❌"
  const icon = ms <= 500 ? "🟢" : ms <= 1000 ? "🟡" : ms <= 1500 ? "🟠" : "🔴"
  return prefix + ms + " ms " + icon
}

async function nodeName() {
  try {
    const reply = await Promise.race([
      $configuration.sendMessage({action: "get_policy_state", content: policy}),
      timeout(3000)
    ])
    const value = reply.ret?.[policy] || policy
    return Array.isArray(value) ? value.join(" ➟ ") : value
  } catch {
    return policy
  }
}

async function main() {
  if (!policy) return $done({title: "节点连接质量", htmlMessage: "请长按节点或策略运行"})
  const node = nodeName()
  const results = await Promise.all(services.map(service => measure(service, 3000)))
  const stats = await stability()
  const label = String(await node).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  const divider = "────────────────"
  const lines = [
    ...results.map(serviceRow),
    "请求耗时中位数　" + median(results),
    divider,
    "<b>Cloudflare 稳定性</b>", ...stats,
    divider, "<b>节点</b> ➟ " + label
  ]
  $done({
    title: "⚡ 节点连接质量",
    htmlMessage: '<p style="text-align:center;font-family:-apple-system;font-size:large">' + lines.join("<br>") + "</p>"
  })
}

main()
