/***

Thanks to & modified from 
1. https://gist.githubusercontent.com/Hyseen/b06e911a41036ebc36acf04ddebe7b9a/raw/nf_check.js
2. https://github.com/AtlantisGawrGura/Quantumult-X-Scripts/blob/main/media.js
3. https://github.com/CoiaPrant/MediaUnlock_Test/blob/main/check.sh
3. https://github.com/Netflixxp/chatGPT/blob/main/chat.sh
4. https://github.com/KOP-XIAO/QuantumultX/blob/master/Scripts/streaming-ui-check.js

For Quantumult-X 598+ ONLY!!

2026-12-12

- 支持 Gemini 网页版可用性及地区检测

2023-02-14

- 支持 ChatGPT 检测

=======================
配置设置示例：

[task_local]
# > 流媒体与 AI 解锁查询
event-interaction https://raw.githubusercontent.com/gwyntoria/network_config_set/main/config/quantumult-x/check-state.js, tag=流媒体与 AI 解锁查询, img-url=checkmark.seal.system, enabled=true

@gwyntoria

**/

const BASE_URL = 'https://www.netflix.com/title/';
const BASE_URL_YTB = "https://www.youtube.com/premium";
const FILM_ID = 81280792
const BASE_URL_GPT = 'https://chat.openai.com/'
const Region_URL_GPT = 'https://chat.openai.com/cdn-cgi/trace'

const link = { "media-url": "https://raw.githubusercontent.com/KOP-XIAO/QuantumultX/master/img/southpark/7.png" } 
const policy_name = "Netflix" //填入你的 netflix 策略组名

const arrow = " ➟ "

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/94.0.4606.61 Safari/537.36'

var opts = {
  policy: $environment.params
};

var opts1 = {
  policy: $environment.params,
  redirection: false
};


var flags = new Map([[ "AC" , "🇦🇨" ] ,["AE","🇦🇪"], [ "AF" , "🇦🇫" ] , [ "AI" , "🇦🇮" ] , [ "AL" , "🇦🇱" ] , [ "AM" , "🇦🇲" ] , [ "AQ" , "🇦🇶" ] , [ "AR" , "🇦🇷" ] , [ "AS" , "🇦🇸" ] , [ "AT" , "🇦🇹" ] , [ "AU" , "🇦🇺" ] , [ "AW" , "🇦🇼" ] , [ "AX" , "🇦🇽" ] , [ "AZ" , "🇦🇿" ] , ["BA", "🇧🇦"], [ "BB" , "🇧🇧" ] , [ "BD" , "🇧🇩" ] , [ "BE" , "🇧🇪" ] , [ "BF" , "🇧🇫" ] , [ "BG" , "🇧🇬" ] , [ "BH" , "🇧🇭" ] , [ "BI" , "🇧🇮" ] , [ "BJ" , "🇧🇯" ] , [ "BM" , "🇧🇲" ] , [ "BN" , "🇧🇳" ] , [ "BO" , "🇧🇴" ] , [ "BR" , "🇧🇷" ] , [ "BS" , "🇧🇸" ] , [ "BT" , "🇧🇹" ] , [ "BV" , "🇧🇻" ] , [ "BW" , "🇧🇼" ] , [ "BY" , "🇧🇾" ] , [ "BZ" , "🇧🇿" ] , [ "CA" , "🇨🇦" ] , [ "CF" , "🇨🇫" ] , [ "CH" , "🇨🇭" ] , [ "CK" , "🇨🇰" ] , [ "CL" , "🇨🇱" ] , [ "CM" , "🇨🇲" ] , [ "CN" , "🇨🇳" ] , [ "CO" , "🇨🇴" ] , [ "CP" , "🇨🇵" ] , [ "CR" , "🇨🇷" ] , [ "CU" , "🇨🇺" ] , [ "CV" , "🇨🇻" ] , [ "CW" , "🇨🇼" ] , [ "CX" , "🇨🇽" ] , [ "CY" , "🇨🇾" ] , [ "CZ" , "🇨🇿" ] , [ "DE" , "🇩🇪" ] , [ "DG" , "🇩🇬" ] , [ "DJ" , "🇩🇯" ] , [ "DK" , "🇩🇰" ] , [ "DM" , "🇩🇲" ] , [ "DO" , "🇩🇴" ] , [ "DZ" , "🇩🇿" ] , [ "EA" , "🇪🇦" ] , [ "EC" , "🇪🇨" ] , [ "EE" , "🇪🇪" ] , [ "EG" , "🇪🇬" ] , [ "EH" , "🇪🇭" ] , [ "ER" , "🇪🇷" ] , [ "ES" , "🇪🇸" ] , [ "ET" , "🇪🇹" ] , [ "EU" , "🇪🇺" ] , [ "FI" , "🇫🇮" ] , [ "FJ" , "🇫🇯" ] , [ "FK" , "🇫🇰" ] , [ "FM" , "🇫🇲" ] , [ "FO" , "🇫🇴" ] , [ "FR" , "🇫🇷" ] , [ "GA" , "🇬🇦" ] , [ "GB" , "🇬🇧" ] , [ "HK" , "🇭🇰" ] ,["HU","🇭🇺"], [ "ID" , "🇮🇩" ] , [ "IE" , "🇮🇪" ] , [ "IL" , "🇮🇱" ] , [ "IM" , "🇮🇲" ] , [ "IN" , "🇮🇳" ] , [ "IS" , "🇮🇸" ] , [ "IT" , "🇮🇹" ] , [ "JP" , "🇯🇵" ] , [ "KR" , "🇰🇷" ] , [ "LU" , "🇱🇺" ] , [ "MO" , "🇲🇴" ] , [ "MX" , "🇲🇽" ] , [ "MY" , "🇲🇾" ] , [ "NL" , "🇳🇱" ] , [ "PH" , "🇵🇭" ] , [ "RO" , "🇷🇴" ] , [ "RS" , "🇷🇸" ] , [ "RU" , "🇷🇺" ] , [ "RW" , "🇷🇼" ] , [ "SA" , "🇸🇦" ] , [ "SB" , "🇸🇧" ] , [ "SC" , "🇸🇨" ] , [ "SD" , "🇸🇩" ] , [ "SE" , "🇸🇪" ] , [ "SG" , "🇸🇬" ] , [ "TH" , "🇹🇭" ] , [ "TN" , "🇹🇳" ] , [ "TO" , "🇹🇴" ] , [ "TR" , "🇹🇷" ] , [ "TV" , "🇹🇻" ] , [ "TW" , "🇹🇼" ] , [ "UK" , "🇬🇧" ] , [ "UM" , "🇺🇲" ] , [ "US" , "🇺🇸" ] , [ "UY" , "🇺🇾" ] , [ "UZ" , "🇺🇿" ] , [ "VA" , "🇻🇦" ] , [ "VE" , "🇻🇪" ] , [ "VG" , "🇻🇬" ] , [ "VI" , "🇻🇮" ] , [ "VN" , "🇻🇳" ] , [ "ZA" , "🇿🇦"]])

const support_countryCodes = ["T1","XX","AL","DZ","AD","AO","AG","AR","AM","AU","AT","AZ","BS","BD","BB","BE","BZ","BJ","BT","BA","BW","BR","BG","BF","CV","CA","CL","CO","KM","CR","HR","CY","DK","DJ","DM","DO","EC","SV","EE","FJ","FI","FR","GA","GM","GE","DE","GH","GR","GD","GT","GN","GW","GY","HT","HN","HU","IS","IN","ID","IQ","IE","IL","IT","JM","JP","JO","KZ","KE","KI","KW","KG","LV","LB","LS","LR","LI","LT","LU","MG","MW","MY","MV","ML","MT","MH","MR","MU","MX","MC","MN","ME","MA","MZ","MM","NA","NR","NP","NL","NZ","NI","NE","NG","MK","NO","OM","PK","PW","PA","PG","PE","PH","PL","PT","QA","RO","RW","KN","LC","VC","WS","SM","ST","SN","RS","SC","SL","SG","SK","SI","SB","ZA","ES","LK","SR","SE","CH","TH","TG","TO","TT","TN","TR","TV","UG","AE","US","UY","VU","ZM","BO","BN","CG","CZ","VA","FM","MD","PS","KR","TW","TZ","TL","GB"]

const streaming = [
  ["Netflix", testNf], ["YouTube Premium", testYTB],
  ["TikTok", testTikTok], ["Spotify", testSpotify]
]
const ai = [["ChatGPT", testChatGPT], ["Gemini", testGemini]]

function locationLabel(region) {
  const code = String(region || "").toUpperCase()
  return "⟦" + (flags.get(code) || "未知") + "⟧"
}

async function check([name, probe]) {
  let status = "无法判断", region
  try {
    const result = await Promise.race([probe(), timeout(8000)])
    status = result.status || status
    region = result.region
  } catch (error) {
    status = /timeout|timed out/i.test(String(error?.error || error)) ? "检测超时" : "检测失败"
  }
  const icon = { "支持": "🎉", "完整支持": "🎉", "未支持": "🚫", "支持自制剧集": "⚠️",
    "检测超时": "🚦", "检测失败": "❗️" }
  return "<b>" + name + ":</b> " + status + arrow + locationLabel(region) + " " + (icon[status] || "❓")
}

async function main() {
  const policy = $environment.params
  const node = $configuration.sendMessage({action: "get_policy_state", content: policy})
    .then(reply => reply.ret?.[policy] || policy).catch(() => policy)
  const [mediaRows, aiRows, output] = await Promise.all([
    Promise.all(streaming.map(check)), Promise.all(ai.map(check)),
    Promise.race([node, timeout(3000)]).catch(() => policy)
  ])
  const divider = "--------------------------------------"
  const content = [divider, ...mediaRows, divider, ...aiRows, divider,
    "<font color=#CD5C5C><b>节点</b> ➟ " + (Array.isArray(output) ? output.join(arrow) : output) + "</font>"]
  $done({title: "【流媒体与AI服务查询】",
    htmlMessage: '<p style="text-align:center;font-family:-apple-system;font-size:large">' + content.join("<br>") + "</p>"})
}

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject("Timeout"), ms))
}

function get(url, options = opts) {
  return $task.fetch({url, opts: options, headers: {"User-Agent": UA}})
}

function header(response, name) {
  const headers = response.headers || {}
  return headers[Object.keys(headers).find(key => key.toLowerCase() === name)] || ""
}

async function testNf() {
  const response = await get(BASE_URL + FILM_ID)
  const url = header(response, "x-originating-url")
  const region = url.match(/^https?:\/\/[^/]+\/([a-z]{2})(?:-[a-z]+)?\/title\//i)?.[1]
  return {region, status: {200: "完整支持", 404: "支持自制剧集", 403: "未支持"}[response.statusCode]}
}

async function testYTB() {
  const {body, statusCode} = await get(BASE_URL_YTB)
  const region = body?.match(/"GL"\s*:\s*"([A-Z]{2})"/)?.[1]
  if (statusCode !== 200) return {region}
  if (body.includes("Premium is not available in your country")) return {region, status: "未支持"}
  return {region, status: /YouTube Premium|YOUTUBE_PREMIUM/i.test(body) ? "支持" : null}
}

async function testTikTok() {
  const {body, statusCode} = await get("https://www.tiktok.com/")
  const context = body?.match(/"webapp\.app-context"\s*:\s*\{[^}]*?"region"\s*:\s*"([A-Z]{2})"/)
  const region = context?.[1]
  if (/TikTok is not available in your (country|region)/i.test(body)) return {region, status: "未支持"}
  return {region, status: statusCode === 200 && body.includes('"webapp.app-context"') ? "支持" : null}
}

async function testSpotify() {
  const [player, signup] = await Promise.all([
    get("https://open.spotify.com/"),
    get("https://www.spotify.com/signup/", opts1).catch(() => null)
  ])
  const region = signup && header(signup, "location").match(/\/([a-z]{2})(?:-[a-z]+)?\/signup\//i)?.[1]
  if (/Spotify is (?:currently )?not available in your country/i.test(player.body)) return {region, status: "未支持"}
  return {region, status: player.statusCode === 200 && /<title[^>]*>[^<]*Spotify/i.test(player.body) ? "支持" : null}
}

async function traceRegion(url) {
  const response = await get(url, opts1)
  return response.body?.match(/^loc=([A-Z]{2})\s*$/m)?.[1]
}

async function testChatGPT() {
  const response = await get(BASE_URL_GPT, opts1)
  if (JSON.stringify(response).includes("text/plain")) return {status: "未支持"}
  const region = await traceRegion(Region_URL_GPT)
  return {region, status: region ? (support_countryCodes.includes(region) ? "支持" : "未支持") : null}
}

async function testGemini() {
  const {body, statusCode} = await get("https://gemini.google.com/app?hl=en", opts1)
  if (statusCode !== 200 || !body.includes("BardChatUi")) return {}
  const match = body.match(/"45631641\\?"\s*:\s*(true|false)\b|\b45631641,null,(true|false)\b/)
  const region = body.match(/"vXmutd":"%\.@\.\\?"([A-Z]{2})\\?"/)
  const code = region && region[1]
  return {region: code, status: match ? ((match[1] || match[2]) === "true" ? "支持" : "未支持") : null}
}

main().catch(error => {
  console.log(String(error))
  $done()
})
