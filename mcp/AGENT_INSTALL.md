# 给 AI agent 的安装步骤：Worldlight 本地 MCP

你要在用户本机安装 Worldlight 的 MCP 服务，并接到你自己的 MCP 配置里。按顺序执行；任何一步失败就停下，把原始报错告诉用户。

## 规则

- 只支持 **macOS + Google Chrome**，且你必须能在用户本机执行终端命令。不满足就直接说明，不要改脚本硬装。
- 安装任何缺少的软件（Command Line Tools、uv）之前先征得用户同意。
- 修改配置文件前先备份；只增加或更新 `worldlight` 这一项，保留其他内容。
- 不需要任何 API Key。不要读取 Chrome 的用户数据。

## 步骤

1. 检查环境：`uname` 应输出 `Darwin`；`/usr/bin/python3 --version` 和 `uv --version` 应能运行。
2. 查找扩展文件夹：

   ```sh
   find "$HOME" -maxdepth 5 -name manifest.json -not -path "$HOME/Library/*" -exec grep -l '"worldlight 划词高亮"' {} + 2>/dev/null
   ```

   只找到一个就用它所在的文件夹。找到多个，或一个也没有，问用户 Chrome 实际加载的是哪个文件夹。
3. 在该文件夹里运行 `python3 mcp/register.py`，记下输出的 `chrome-extension://…` 中的扩展 ID。
4. 安装运行环境（`venv/bin/python` 已存在时跳过 `uv venv`）：

   ```sh
   APP="$HOME/Library/Application Support/Worldlight"
   uv venv --python '>=3.11' "$APP/venv"
   uv pip install --python "$APP/venv/bin/python" 'mcp==1.30.0'
   ```

5. 在你自己的 MCP 配置里添加一个名为 `worldlight` 的 **stdio** 服务。命令是 `$APP/venv/bin/python`，唯一参数是 `$APP/server.py`，配置文件里要写展开后的完整路径。
   - Hermes：`~/.hermes/config.yaml` 的 `mcp_servers`。
   - Claude Code：`claude mcp add --scope user worldlight -- "$APP/venv/bin/python" "$APP/server.py"`
   - 其他客户端：按它自己的配置方式。
6. 请用户完成你代替不了的操作，并等他确认：
   - 在 `chrome://extensions` 核对 Worldlight 的 ID 与第 3 步一致（不一致就用 `python3 mcp/register.py 正确的ID` 重新注册）。
   - 打开 Worldlight 设置 →「08 本地 MCP」→「生词本访问」选「开启」，应显示「已连接」。
   - 按你的要求重新加载或重启助手。
7. 调用 `stats` 工具验证。返回生词总数就算成功，把结果告诉用户。只做查询，验证时不要新增单词。
