#!/usr/bin/env node
/**
 * 零依赖构建脚本：将 config/clash/src/ 下的模块化源码拼装为两份可独立复制到
 * Clash Verge Rev 的单文件扩展脚本。
 *
 * 用法：
 *   node scripts/build-clash-scripts.mjs          # 重新生成两份成品脚本
 *   node scripts/build-clash-scripts.mjs --check  # 校验成品脚本与源码是否一致
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const srcDir = path.join(repoRoot, "config", "clash", "src");
const clashDir = path.join(repoRoot, "config", "clash");

const CUSTOM_SECTION_DIVIDER =
  "// ************************** 以上内容可自定义 *********************************";

const TARGETS = [
  {
    outputFile: path.join(clashDir, "global-extend-script.js"),
    header: `/**
 * Clash Verge Rev 全局扩展脚本：公共 DNS、QUIC 嗅探、订阅节点整理、策略组重建与规则清理。
 * 外部节点在订阅扩展配置合并后由 profile-extend-script.js 接入。
 * 使用脚本管理 DNS 时，建议关闭 GUI 的「DNS 覆写」。
 *
 * AUTO-GENERATED from config/clash/src/
 * 修改仓库内脚本请编辑 config/clash/src/ 对应模块并运行：
 *   node scripts/build-clash-scripts.mjs
 */`,
    customModules: [
      "global-dns-config.mjs",
      "shared-policy-config.mjs",
      "global-policy-config.mjs",
    ],
    implementationModules: [
      "dns-overrides.mjs",
      "proxy-matcher.mjs",
      "proxy-group-rebuilder.mjs",
      "rule-rewriter.mjs",
      "global-extend.mjs",
    ],
  },
  {
    outputFile: path.join(clashDir, "profile-extend-script.js"),
    header: `/**
 * Clash Verge Rev 订阅扩展脚本：覆写当前订阅的 DNS 策略，并将外部 proxy-providers 接入全局脚本重建的策略组。
 * 前置约定：始终在 global-extend-script.js 之后执行。
 *
 * AUTO-GENERATED from config/clash/src/
 * 修改仓库内脚本请编辑 config/clash/src/ 对应模块并运行：
 *   node scripts/build-clash-scripts.mjs
 */`,
    customModules: ["profile-dns-config.mjs"],
    implementationModules: [
      "shared-policy-config.mjs",
      "dns-overrides.mjs",
      "proxy-matcher.mjs",
      "external-provider-attacher.mjs",
      "profile-extend.mjs",
    ],
  },
];

function stripModuleSyntax(source) {
  // 移除单行及多行 ES import 语句。
  let cleaned = source.replace(
    /^import\s+(?:[\s\S]*?\s+from\s+)?["'][^"']+["'];?\r?\n?/gm,
    "",
  );
  // 移除顶层 export 关键字，保留声明本身。
  cleaned = cleaned.replace(
    /^export\s+(?=(?:async\s+)?function\b|const\b|let\b|var\b|class\b)/gm,
    "",
  );
  // 压缩因移除 import 产生的多余空行。
  cleaned = cleaned.replace(/\n{3,}/g, "\n\n").trim();
  return cleaned;
}

function readSourceModule(fileName) {
  const filePath = path.join(srcDir, fileName);
  const raw = fs.readFileSync(filePath, "utf8");
  return stripModuleSyntax(raw);
}

export function buildTargetContent(target) {
  const customChunks = target.customModules.map(readSourceModule);
  const implChunks = target.implementationModules.map(readSourceModule);

  return (
    [
      target.header,
      ...customChunks,
      CUSTOM_SECTION_DIVIDER,
      ...implChunks,
    ].join("\n\n") + "\n"
  );
}

export function buildAll({ check = false } = {}) {
  const outOfDate = [];

  for (const target of TARGETS) {
    const nextContent = buildTargetContent(target);
    const currentContent = fs.existsSync(target.outputFile)
      ? fs.readFileSync(target.outputFile, "utf8")
      : null;

    if (check) {
      if (currentContent !== nextContent) {
        outOfDate.push(path.relative(repoRoot, target.outputFile));
      }
    } else {
      fs.writeFileSync(target.outputFile, nextContent, "utf8");
    }
  }

  return {
    targets: TARGETS.map((target) => path.relative(repoRoot, target.outputFile)),
    outOfDate,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const checkMode = process.argv.includes("--check");
  const result = buildAll({ check: checkMode });

  if (checkMode) {
    if (result.outOfDate.length > 0) {
      console.error(
        `[build-clash-scripts] Out-of-date generated files:\n- ${result.outOfDate.join("\n- ")}\nRun: node scripts/build-clash-scripts.mjs`,
      );
      process.exit(1);
    }
    console.log("[build-clash-scripts] All generated Clash scripts are up to date.");
  } else {
    console.log(
      `[build-clash-scripts] Generated:\n- ${result.targets.join("\n- ")}`,
    );
  }
}
