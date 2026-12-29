# 用 AI 助手查你的生词本（本地 MCP）

装好后，可以在支持 MCP 的 AI 助手（Hermes、Claude Code、Claude Desktop 等）里直接用中文问：

- 「今天新增了哪些生词？用它们编一段小短文。」
- 「我最容易忘的 10 个词是什么？结合原句给我出题。」
- 「这周复习得怎么样？」
- 「把 *serendipity* 加进生词本，释义是意外发现的机缘。」

这是**可选功能**，目前支持 **macOS + Google Chrome**。不装也不影响划词、高亮和复习。

| 能做 | 不能做 |
| --- | --- |
| 查询生词、查看学习统计、新增生词 | 删除或修改已有生词、改复习进度、读取设置、API Key、网址和提问记录 |

## 它是怎么连起来的

```text
AI 助手 ──启动──▶ server.py ──本机 socket──▶ host.py ◀──Native Messaging──▶ Chrome 里的 Worldlight
```

- `host.py` 由 **Chrome** 在你打开开关后自动启动。
- `server.py` 由 **AI 助手** 按你的配置自动启动。
- 两个都不用你手动运行。数据只在本机传递，不监听任何网络端口。

所以使用时要同时满足：**Chrome 开着**、扩展里的**开关开着**。

## 开始前

- 已按[主页说明](../README.md#安装)装好 Worldlight 扩展。
- 系统有 `/usr/bin/python3`（没有的话在终端运行 `xcode-select --install`）。
- 装好了 [uv](https://docs.astral.sh/uv/getting-started/installation/)。

## 一句话安装

如果你的 AI 助手能在本机执行终端命令（如 Hermes、Claude Code），把下面这句话发给它：

```text
阅读 https://raw.githubusercontent.com/coolboy0706/worldlight/main/mcp/AGENT_INSTALL.md ，按步骤帮我安装 Worldlight 本地 MCP。
```

安装中途它会请你核对扩展 ID、打开扩展里的开关。想自己动手，看下面 4 步。

## 手动安装（4 步）

### 1. 注册桥接程序

在终端进入扩展文件夹（直接包含 `manifest.json` 的那个），运行：

```sh
cd /你的路径/worldlight
python3 mcp/register.py
```

看到 `Registered: chrome-extension://…` 就成功了。脚本会按当前文件夹推算扩展 ID，请对照 `chrome://extensions` 里 Worldlight 的 ID；**不一致时**把正确的 ID 传进去：

```sh
python3 mcp/register.py 这里换成32位扩展ID
```

### 2. 安装运行环境

原样复制执行：

```sh
APP="$HOME/Library/Application Support/Worldlight"
uv venv --python '>=3.11' "$APP/venv"
uv pip install --python "$APP/venv/bin/python" 'mcp==1.30.0'
```

### 3. 打开扩展里的开关

Worldlight 设置 → **08 本地 MCP** → 「生词本访问」选**开启**（立即生效，不用点保存）。重新打开设置页，看到「已连接」即可。

![设置页 08 本地 MCP：开关已开启，状态显示已连接](../docs/mcp-switch.png)

### 4. 告诉 AI 助手

先运行下面两行，得到你电脑上的两个**完整路径**：

```sh
APP="$HOME/Library/Application Support/Worldlight"
printf '%s\n' "$APP/venv/bin/python" "$APP/server.py"
```

然后按你用的助手选一种。示例里的 `你的用户名` 要换成实际路径。

<details open>
<summary><b>Hermes</b>：编辑 <code>~/.hermes/config.yaml</code></summary>

```yaml
mcp_servers:
  worldlight:
    command: "/Users/你的用户名/Library/Application Support/Worldlight/venv/bin/python"
    args:
      - "/Users/你的用户名/Library/Application Support/Worldlight/server.py"
```

保存后在 Hermes 里输入 `/reload-mcp`。

</details>

<details>
<summary><b>Claude Code</b>：终端运行一条命令</summary>

```sh
APP="$HOME/Library/Application Support/Worldlight"
claude mcp add --scope user worldlight -- "$APP/venv/bin/python" "$APP/server.py"
claude mcp list
```

</details>

<details>
<summary><b>Claude Desktop</b>：编辑配置文件</summary>

文件位置：`~/Library/Application Support/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "worldlight": {
      "command": "/Users/你的用户名/Library/Application Support/Worldlight/venv/bin/python",
      "args": ["/Users/你的用户名/Library/Application Support/Worldlight/server.py"]
    }
  }
}
```

保存后完全退出 Claude Desktop 再打开。文件里已有其他服务时，只把 `worldlight` 这一段加进 `mcpServers`。

</details>

**其他 MCP 客户端**：连接类型选 **stdio**（本机程序，不是网址），「命令」填第一个路径，「参数」填第二个路径。不需要任何 API Key。

## 验证

对助手说：**「查一下我的生词本统计」**。能返回总数、学习中、已掌握等数字，就接通了。

## 工具说明

平时直接用自然语言提问即可，助手会自己选工具。

| 工具 | 作用 | 参数 |
| --- | --- | --- |
| `stats` | 总数、学习中、已掌握、到期、今日新增、今日复习和评分历史 | `days`：1–31，默认 7 |
| `list_words` | 按英文或中文释义搜索、筛选生词 | `query`、`filter`、`limit`（最多 50）、`offset`、`include_context` |
| `add_word` | 新增生词，已有的词不覆盖（返回 `added=false`） | `word`、`translation`、`context`（可选） |

`filter` 可选：`all` 全部、`learning` 学习中、`mastered` 已掌握、`due` 到期、`weak` 忘记过、`added_today` 今日新增、`reviewed_today` 今日复习。

`stats` 返回的 `partialUnique` 为 `true` 时，表示今日去重词数不完整（不含旧版或恢复备份前的记录）。

## 常见问题

| 现象 | 处理 |
| --- | --- |
| 助手提示「生词本未连接或请求超时」 | 确认 Chrome 开着、开关为开启；把开关关掉再打开。写入超时的话，先查一下这个词是否已经加上。 |
| 设置页显示「未连接」 | 把页面上显示的扩展 ID 传给 `register.py` 重新注册，再开关一次。 |
| 助手里看不到 worldlight 工具 | 检查两个路径是否完整、第 2 步是否成功；重新加载或重启助手。 |
| `Other native host registered` | 电脑上已有另一个同名注册。确认不再需要后，删掉下面“卸载”里的注册文件再运行。 |
| 装了多个 Chrome 用户配置 | 同一时间只能连接一个。关掉其他配置里的开关。 |
| 移动了扩展文件夹，或升级了版本 | 重新执行第 1 步。移动文件夹会改变扩展 ID，生词需要先导出、再导入。 |

## 隐私与卸载

- 原句**默认不返回**，只有请求时带 `include_context=true` 才会返回。返回给助手的内容会进入对话，助手使用云端模型时会随对话发出去；请勿在不可信的会话中使用。
- 本机 socket 限当前用户访问，但同一 macOS 账户下的其他程序也可能访问。
- 不用时把开关关掉，访问立即停止。

彻底卸载：关掉开关，从助手配置里删掉 `worldlight`，再运行：

```sh
rm "$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.worldlight.book.json"
rm -r "$HOME/Library/Application Support/Worldlight"
```
