# 共享规则维护指南

本文件说明共享规则源文件的格式、平台转换指令、构建校验与定时同步流程。规则清单与客户端订阅示例见根目录 [`README.md`](../README.md)。

## 源文件与构建流程

每份共享规则集对应 [`src/`](src/) 下的一个 `.list` 文件。文件头用 `# NAME:` 标明服务名称，可用 `# REFERENCE:` 注明来源，修改规则后更新 `# UPDATED: YYYY-MM-DD`。

在仓库根目录运行：

```bash
node scripts/build-rules.mjs
node scripts/build-rules.mjs --check
node --test tests/clash/*.test.mjs tests/rules/*.test.mjs
```

[`build-rules.mjs`](../scripts/build-rules.mjs) 校验所有源文件后，按原顺序生成 `rules/clash/*.yaml` 和 `rules/quantumult-x/*.list`，自动填写 `SOURCE`、各类规则数量和 `TOTAL`。

`--check` 只检查生成结果是否与仓库中的文件一致，不写文件。请将源文件和两端的生成文件一起提交。GitHub Actions 会检查一致性并运行测试，不会替你提交遗漏的文件。

## 共享条目语法与指令

共享条目采用 Clash 格式，每行一条，不写 `payload`、列表前缀或出口策略。例如：

```text
DOMAIN-SUFFIX,example.com
IP-CIDR,192.0.2.0/24
IP-CIDR6,2001:db8::/32
@clash PROCESS-NAME,example.exe
@qx USER-AGENT,Example*
```

脚本把 `DOMAIN`、`DOMAIN-SUFFIX`、`DOMAIN-KEYWORD` 分别转换为 QX 的 `HOST`、`HOST-SUFFIX`、`HOST-KEYWORD`，把 `IP-CIDR6` 转换为 `IP6-CIDR`。`IP-CIDR` 和 `IP-CIDR6` 即使省略 `no-resolve`，两端也会自动补上。

| 指令示例 | 作用范围 |
| --- | --- |
| `@clash PROCESS-NAME,example.exe` | 仅当前条目，只写入 Clash |
| `@qx USER-AGENT,Example*` | 仅当前条目，只写入 QX |
| `@qx-policy direct` | 后续 QX 条目的策略，默认 `proxy`，直到下一条 `@qx-policy` |
| `@clash-output game-direct` | 后续 Clash 条目写入 `game-direct.yaml`，直到下一条 `@clash-output`。默认与源文件同名，扩展名为 `.yaml` |

两种分段指令互不影响。[游戏规则](src/game.list) 用 `@clash-output` 分别生成 `game-direct.yaml` 和 `game-proxy.yaml`，QX 则用 `@qx-policy` 在同一份 `game.list` 中区分 `direct` 和 `proxy`。

## OpenAI 语音网段定时同步

[OpenAI 语音网段同步任务](../.github/workflows/sync-openai-voice.yml) 每四周检查一次官方快照。发现更新时，[同步脚本](../scripts/sync-openai-voice.py) 更新 [`src/openai.list`](src/openai.list) 中的语音网段，工作流重新构建两端规则，再将它们与源文件一起提交。手动添加 OpenAI 规则时，写在 `ChatGPT Voice IP Ranges` 标记之前。
