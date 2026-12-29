# Worldlight · 划词高亮

**把你读过的英文网页，变成自己的复习材料。**

划一个词，Worldlight 把它和原句一起记下来；下次在别的文章里遇到会自动高亮；复习时从原句里挖掉这个词，看你能不能想起来。

![Chrome 116+](https://img.shields.io/badge/Chrome-116%2B-24577A?logo=googlechrome&logoColor=white) ![Manifest V3](https://img.shields.io/badge/Manifest-V3-38665B) ![版本 0.17.1](https://img.shields.io/badge/version-0.17.1-465477) [![MIT](https://img.shields.io/badge/license-MIT-38665B)](LICENSE)

**[⬇ 下载 ZIP](https://github.com/coolboy0706/worldlight/releases/download/v0.17.1/worldlight-v0.17.1.zip)** · [安装](#安装) · [使用流程](#使用流程) · [进阶功能](#进阶功能) · [备份与升级](#备份与升级) · [常见问题](#常见问题) · [数据与权限](#数据与权限)

![使用流程：划词、收藏、再遇见时高亮、间隔复习](docs/flow.svg)

## 安装

需要桌面版 **Chrome 116 或更新版本**。无需编译，也不用先申请 AI 密钥。

1. [下载 worldlight-v0.17.1.zip](https://github.com/coolboy0706/worldlight/releases/download/v0.17.1/worldlight-v0.17.1.zip)，解压后把 `worldlight` 文件夹放到固定位置（装好后不要移动或删除）。
2. 在 Chrome 地址栏输入 `chrome://extensions`，打开右上角的「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择**直接包含 `manifest.json` 的文件夹**，不要选 `docs` 或 `mcp`。
4. **刷新**已经打开的英文网页。双击一个英文单词，看到工具栏就装好了。

## 使用流程

下面用同一个词 *serendipity* 走一遍。

### 第 1 步 · 划词

在英文网页上**双击单词**，或**拖选短语、句子**，选区旁会出现工具栏。

<p align="center"><img src="docs/step-toolbar.png" width="720" alt="选中 serendipity 后出现翻译、提问、高亮工具栏"></p>

| 按钮 | 什么时候用 |
| --- | --- |
| **翻译** | 想看意思。弹出释义卡片。 |
| **提问** | 想追问代词指向、语气或句子结构，可以连续问（需配置文本模型）。 |
| **高亮** | 不想打断阅读，直接收藏。 |

### 第 2 步 · 看释义，点星标收藏

点「翻译」后，在卡片右上角**点星标**，单词和它所在的句子会一起存进生词本。

<p align="center"><img src="docs/step-card.png" width="620" alt="serendipity 释义卡片：星标已点亮，下方是结合原句的 AI 解释"></p>

卡片里的 AI 语境解释需要先配置文本模型；不配置也能查词和收藏。

### 第 3 步 · 再遇到时自动高亮

以后在别的网页读到收藏过的词，它会带下划线。**单击它**就能看本机保存的释义。

<p align="center"><img src="docs/step-highlight.png" width="720" alt="另一篇文章里的 serendipity 自动带上高亮下划线"></p>

点浏览器工具栏里的 Worldlight 图标，可以看收藏统计、进入复习和生词本，也可以开关本网站、换翻译引擎、皮肤和高亮颜色。

<p align="center"><img src="docs/step-popup.png" width="320" alt="插件弹窗：收藏统计、快捷设置、今日复习和最近收藏"></p>

### 第 4 步 · 在生词本里整理

弹窗点「打开生词本」。可以搜索、按掌握状态筛选，点任意词卡看详情。

![生词本：搜索、掌握状态、词汇难度和带原句的词卡](docs/vocabulary.png)

<table>
<tr>
<td width="50%" valign="top"><img src="docs/context-card.png" alt="serendipity 详情：原句、译文、AI 解释和故事插画"></td>
<td width="50%" valign="top">

**词卡详情里有什么**

- **读单词 / 读整句**：朗读发音。
- **原句和译文**：对应词义会突出显示（需文本模型，译文缓存在本机）。
- **AI 解释**：结合原句讲词义和搭配。
- **生成关联图**：按句意画一张故事插画（需文本模型和生图模型）。打开词卡不会自动生图；生成时要保留生词本页面。
- **标为已掌握**：之后网页上不再高亮。

难度标签仅供学习参考，A3、B3、C3 是自定义档位，不是官方 CEFR 等级。

</td>
</tr>
</table>

### 第 5 步 · 复习

弹窗点「今日复习」。**新收藏的词从第二天起进入今日复习**，当天想练可以提前练习（只记次数，不改复习计划）。

<table>
<tr>
<th width="50%">① 从原句里选出缺的词</th>
<th width="50%">② 答对后看释义，给自己评分</th>
</tr>
<tr>
<td valign="top"><img src="docs/choice.png" alt="原句挖空，三个选项：dopamine、insulin、cortisol"></td>
<td valign="top"><img src="docs/answer.png" alt="答对后显示释义、完整原句和认识、模糊、忘了按钮"></td>
</tr>
</table>

选词和评分都可以用键盘 `1` `2` `3`。

| 评分 | 结果 |
| --- | --- |
| **认识** | 间隔依次拉长：1、3、7、15、30 天，全部通过后标为已掌握 |
| **模糊** | 明天再看 |
| **忘了** | 本轮再出现一次，间隔从头算 |

<details>
<summary>不想看选项？关掉选择题，用原句回忆模式</summary>

![先回想单词，再点看答案](docs/practice.png)

</details>

## 进阶功能

基础的收藏、高亮和回忆复习**不需要 AI**。只配置你打算用的功能即可，入口在弹窗的「设置」。

| 设置 | 配置方法 |
| --- | --- |
| **04 · 本地词典** | 导入你有权使用的 `.mdx` 文件，必要时补充 `.css`。不读取 `.mdd`，不支持 LZO、MDict 3.0 或需注册码的词典。 |
| **05 · 中转 API** | 填写兼容 OpenAI 的接口地址、密钥和文本模型名，保存后点「测试 API」。用于 AI 翻译、解释、提问、例句译文和关联图构思。 |
| **06 · 发音** | 默认使用 Edge 在线语音，也可选兼容 `/audio/speech` 的服务。 |
| **07 · Obsidian** | 把生词汇总到一个 Markdown 文件，提问记录单独保存。详见下方步骤。 |
| **08 · 本地 MCP** | 可选的 macOS + Chrome 桥接，供本机 AI 助手查询学习统计、搜索或新增生词。[安装与用法](mcp/README.md) |
| **09 · 关联图** | 先配好 05，再填写独立的生图地址、密钥和模型名。支持 `/v1` 基址或完整的 `/images/generations` 地址；模型需支持透明 PNG、`1536x1024` 和 `b64_json`。 |

文本模型也可使用本机服务，例如 Ollama 的 `http://127.0.0.1:11434/v1` 或 LM Studio 的 `http://127.0.0.1:1234/v1`。先启动服务，填写实际加载的模型名，并按 Chrome 提示授权访问该地址。

### 让 AI 助手查你的生词本（MCP）

装好后，可以直接问 Hermes、Claude 等助手：「今天新增了哪些生词？」「我最容易忘的词有哪些，给我出题」「把这个词加进生词本」。助手能**查询、统计、新增**，不能删除或修改。目前支持 macOS + Chrome。能执行终端命令的助手，发一句话就能让它装：

```text
阅读 https://raw.githubusercontent.com/coolboy0706/worldlight/main/mcp/AGENT_INSTALL.md ，按步骤帮我安装 Worldlight 本地 MCP。
```

手动安装和用法见 [MCP 说明](mcp/README.md)。

<details>
<summary><b>同步到 Obsidian 的步骤</b></summary>

1. 在 Obsidian 安装并启用社区插件 **Local REST API**。使用默认地址时，开启本机 HTTP 服务，端口 `27123`。
2. 在 Worldlight 设置的「07 · Obsidian 同步」里开启自动写入，填写 `http://127.0.0.1:27123` 和插件提供的密钥。
3. 测试连接、保存设置，点击「同步全部」补写之前的收藏。

默认目录如下：

```text
worldlight/
├── 单词本.md        # 顶部总表可跳转到每个单词的小节
└── 对话/
    ├── 对话目录.md
    └── …            # 每段对话一篇笔记
```

同步方向是**浏览器 → Obsidian**。手写内容请放在 `<!-- worldlight:end -->` 之后，自动管理区内的内容会被重写。旧版单词文件不会自动删除。Obsidian 未打开时仍可收藏，重新打开后点「同步全部」即可。

</details>

<details>
<summary><b>五套皮肤：经典、辞书、自然、太空、萌物</b></summary>

![设置页中的五套皮肤](docs/appearance.png)

</details>

## 备份与升级

在生词本页面点「备份」导出，点「导入」恢复。

| 格式 | 适合用途 |
| --- | --- |
| **JSON** | 迁移和恢复生词、原句、AI 解释、复习进度及记录。导入时只补充本机没有的词。 |
| **CSV** | 用表格软件查看或整理词条，不含 AI 解释。 |

两种导出都不含接口密钥和生成的图片。生词备份不能恢复设置、本地词典或提问记录。

> **升级前先导出 JSON。** 将新版文件覆盖到原来的扩展目录，在扩展管理页点击「重新加载」，再刷新网页并重新打开生词本。不要先卸载。更换目录可能导致 Chrome 分配新的扩展 ID，届时需要导入备份、重新配置接口和本地词典。

## 常见问题

| 现象 | 处理 |
| --- | --- |
| 划词没有工具栏 | 刷新网页；检查弹窗里的总开关和「当前网站」开关。 |
| 某些页面用不了 | Chrome 内部页、扩展商店和内置 PDF 阅读器不支持网页划词。 |
| 单击高亮词没反应 | 链接、按钮及部分编辑区域里的词不响应单击。 |

## 数据与权限

- 扩展需要在网页上识别选区、查找并高亮已收藏的词。生词、复习记录、词典、图片、对话和设置保存在当前浏览器配置中。**API Key 不做额外加密**，请勿分享包含密钥的截图或浏览器配置。
- 默认自动翻译优先查本地词典。未命中的词和整句可能发送到微软或 Google；朗读会把要读的文字发送给语音服务。非官方接口可能因服务变更而失效。
- 启用文本模型后，解释、提问、词卡译文和部分复习出题可能发送单词、原句、释义或问题。生成关联图时，场景描述还会发给生图服务。服务商可能计费，请勿选择敏感内容。
- 开启 Obsidian 后，笔记会写入你指定的库。`nativeMessaging` 用于可选的本地 MCP 桥接；只有开启访问并连接后，助手才能通过它使用词库。MCP 默认不返回原句，显式请求原句时内容会进入助手会话。

*截图使用演示网页和演示数据，译文、解释和学习进度仅作示意。*

## 贡献与许可

作者：[coolboy0706](https://github.com/coolboy0706) · 协作开发：Claude（Anthropic）、GPT（OpenAI）。欢迎通过 [Issues](https://github.com/coolboy0706/worldlight/issues) 反馈问题，请附 Chrome 版本、复现步骤和脱敏截图。

项目代码采用 [MIT](LICENSE)。`edge.js` 的朗读协议移植自 [edge-tts](https://github.com/rany2/edge-tts)，相关部分遵循原项目许可。词汇分级参考 CEFR-J 和 Octanove Labs 数据，来源、加工方式及 CC BY-SA 4.0 适用范围见[词表说明](vocabulary-sources.txt)。
