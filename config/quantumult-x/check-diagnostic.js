/*
长按具体节点运行。默认组不指定 policy，按 QX 当前配置请求。
出口对比仅适用于 Cloudflare，Google 可能命中不同规则。弹窗不显示 IP。

[task_local]
event-interaction https://raw.githubusercontent.com/gwyntoria/network_config_set/main/config/quantumult-x/check-diagnostic.js, tag=请求耗时诊断, img-url=stopwatch.system, enabled=true
*/

const policy = $environment.params
const google = "https://www.google.com/generate_204"
const trace = "https://www.cloudflare.com/cdn-cgi/trace"
let sequence = 0

async function probe(url, usePolicy) {
  const opts = {redirection: false}
  if (usePolicy) opts.policy = policy
  const start = Date.now()
  try {
    const response = await Promise.race([
      $task.fetch({url: url + "?qx=" + start + "-" + sequence++, opts}),
      new Promise((_, reject) => setTimeout(() => reject("Timeout"), 3000))
    ])
    const ms = Date.now() - start
    if (response.statusCode !== (url === google ? 204 : 200)) {
      return {error: "HTTP " + response.statusCode}
    }
    if (url === google) return {ms}
    const ip = /^ip=(\S+)/m.exec(response.body || "")?.[1]
    return ip ? {ms, ip} : {error: "无 IP"}
  } catch (error) {
    return {error: /timeout|timed out/i.test(String(error?.error || error)) ? "超时" : "失败"}
  }
}

async function serial(url, usePolicy) {
  const rows = []
  for (let i = 0; i < 5; i++) rows.push(await probe(url, usePolicy))
  return rows
}

function group(title, rows) {
  const times = rows.filter(row => !row.error).map(row => row.ms)
  const mean = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : "—"
  return [
    "<b>" + title + "</b>　均值 " + mean,
    rows.map(row => row.error || row.ms).join(" · ")
  ]
}

function compareExit(rows, baseline) {
  const ips = new Set(rows.map(row => row.ip).filter(Boolean))
  if (ips.size > 1) return "指定出口变化"
  if (!ips.size || !baseline.ip) return "无法判断"
  return ips.has(baseline.ip) ? "相同" : "不同"
}

async function main() {
  const title = "请求耗时诊断"
  if (!policy) return $done({title, htmlMessage: "请长按具体节点运行"})
  const selected = await serial(google, true)
  const parallel = await Promise.all(Array.from({length: 5}, () => probe(google, true)))
  const normal = await serial(google, false)
  const cloudflare = await serial(trace, true)
  const baseline = await probe(trace, false)
  const label = String(policy).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  const lines = [
    "<b>Google（ms）</b>",
    ...group("指定串行", selected),
    ...group("指定并发", parallel),
    ...group("默认串行", normal),
    "────────────────",
    "<b>Cloudflare（ms）</b>",
    ...group("指定串行", cloudflare),
    "指定与默认出口 IP　" + compareExit(cloudflare, baseline),
    "────────────────",
    "单次限时 3 秒，均值仅计成功请求",
    "指定 ➟ " + label
  ]
  $done({title, htmlMessage: '<p style="text-align:center;font-family:-apple-system">' + lines.join("<br>") + "</p>"})
}

main()
