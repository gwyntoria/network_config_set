/*
Quantumult X · 网络质量检测
添加下方远程任务后，在隧道运行时长按节点或策略执行。
每次下载 1 MB 测速文件，另有小请求开销。耗时包含 HTTP 响应体传输。
每个服务连续请求三次，颜色按后两次成功请求的平均耗时判断。1/2 表示后两次仅一次成功。

[task_local]
event-interaction https://raw.githubusercontent.com/gwyntoria/network_config_set/main/config/quantumult-x/check-quality.js, tag=网络质量检测, img-url=speedometer.system, enabled=true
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
const download = ["下载", "https://speed.cloudflare.com/__down?bytes=1000000", 200]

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
    if (url === download[1] && response.bodyBytes?.byteLength !== 1000000) {
      return {name, error: "无法确认 1 MB"}
    }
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

async function checkService(service) {
  const first = await measure(service, 3000)
  const second = await measure(service, 3000)
  const third = await measure(service, 3000)
  const samples = [second, third].filter(result => !result.error)
  const row = {name: first.name, first: first.error || first.ms}
  if (!samples.length) {
    return {...row, error: second.error === third.error ? second.error : "均失败"}
  }
  const ms = Math.round(samples.reduce((sum, result) => sum + result.ms, 0) / samples.length)
  return {...row, ms, partial: samples.length === 1}
}

function serviceRow({name, first, ms, error, partial}) {
  const prefix = "<b>" + name + "</b>　" + first + " → "
  if (error) return prefix + error + " ❌"
  const icon = ms <= 200 ? "🟢" : ms <= 400 ? "🟡" : ms <= 800 ? "🟠" : "🔴"
  return prefix + ms + " " + icon + (partial ? " (1/2)" : "")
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
  if (!policy) return $done({title: "网络质量检测", htmlMessage: "请长按节点或策略运行"})
  const node = nodeName()
  const results = await Promise.all(services.map(checkService))
  const stats = await stability()
  const speed = await measure(download, 5000)
  const label = String(await node).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  const divider = "────────────────"
  const lines = [
    "<b>首次 → 后续均值（ms）</b>",
    ...results.map(serviceRow), divider,
    "后续均值的中位数　" + median(results),
    "<b>Cloudflare 稳定性</b>", ...stats,
    "下载速度　" + (speed.error || (speed.ms > 0 ? (1000 / speed.ms).toFixed(2) + " MB/s" : "计时异常")),
    divider, "<b>节点</b> ➟ " + label
  ]
  $done({
    title: "⚡ 网络质量检测",
    htmlMessage: '<p style="text-align:center;font-family:-apple-system;font-size:large">' + lines.join("<br>") + "</p>"
  })
}

main()
