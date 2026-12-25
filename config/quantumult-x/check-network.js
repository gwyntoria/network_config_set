/*
按当前分流请求，不指定长按的节点。各服务可能走不同出口。
每项连续请求三次，颜色按后两次成功请求的均值判断。1/2 表示后两次仅一次成功。
长按节点时有节点参数，显示弹窗。右滑运行无节点参数时发送系统通知，需允许 QX 通知。
可选的 event-network 任务在隧道运行时触发，#auto 强制使用通知。

[task_local]
event-interaction https://raw.githubusercontent.com/gwyntoria/network_config_set/main/config/quantumult-x/check-network.js, tag=当前网络体验, img-url=network.system, enabled=true
event-network https://raw.githubusercontent.com/gwyntoria/network_config_set/main/config/quantumult-x/check-network.js#auto, tag=网络变化检测, img-url=network.system, enabled=true
*/

const services = [
  ["Google", "https://www.google.com/generate_204", 204],
  ["GitHub", "https://github.com/robots.txt", 200],
  ["YouTube", "https://www.youtube.com/generate_204", 204],
  ["ChatGPT", "https://chatgpt.com/robots.txt", 200],
  ["Gemini", "https://gemini.google.com/robots.txt", 200],
  ["Cloudflare", "https://www.cloudflare.com/cdn-cgi/trace", 200]
]

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject("Timeout"), ms))
}

async function measure([name, url, expected]) {
  const start = Date.now()
  try {
    const response = await Promise.race([
      $task.fetch({
        url: url + (url.includes("?") ? "&" : "?") + "qx=" + start,
        opts: {redirection: false}
      }),
      timeout(3000)
    ])
    const ms = Date.now() - start
    if (response.statusCode !== expected) return {name, error: "HTTP " + response.statusCode}
    return {name, ms}
  } catch (error) {
    return {name, error: /timeout|timed out/i.test(String(error?.error || error)) ? "超时" : "请求失败"}
  }
}

function median(results) {
  const times = results.filter(row => !row.error).map(row => row.ms).sort((a, b) => a - b)
  if (!times.length) return "无成功请求"
  const mid = Math.floor(times.length / 2)
  return (times.length % 2 ? times[mid] : Math.round((times[mid - 1] + times[mid]) / 2)) + " ms"
}

async function checkService(service) {
  const first = await measure(service)
  const second = await measure(service)
  const third = await measure(service)
  const samples = [second, third].filter(result => !result.error)
  const row = {name: first.name, first: first.error || first.ms}
  if (!samples.length) {
    return {...row, error: second.error === third.error ? second.error : "均失败"}
  }
  const ms = Math.round(samples.reduce((sum, result) => sum + result.ms, 0) / samples.length)
  return {...row, ms, partial: samples.length === 1}
}

function serviceRow({name, first, ms, error, partial}) {
  const prefix = name + "　" + first + " → "
  if (error) return prefix + error + " ❌"
  const icon = ms <= 200 ? "🟢" : ms <= 400 ? "🟡" : ms <= 800 ? "🟠" : "🔴"
  return prefix + ms + " " + icon + (partial ? " (1/2)" : "")
}

async function main() {
  const results = await Promise.all(services.map(checkService))
  const title = "当前网络体验"
  const heading = "首次 → 后续均值（ms）"
  const rows = results.map(serviceRow)
  const summary = "后续均值的中位数　" + median(results)
  if (!$environment.params || $environment.sourcePath?.endsWith("#auto")) {
    $notify(title, summary, [heading, ...rows].join("\n"))
    return $done()
  }
  const lines = ["<b>" + heading + "</b>", ...rows, summary, "按当前分流规则请求"]
  $done({
    title,
    htmlMessage: '<p style="text-align:center;font-family:-apple-system;font-size:large">' + lines.join("<br>") + "</p>"
  })
}

main()
