# worldlight 本地 MCP · macOS / Chrome

这是可选组件。先在 `chrome://extensions` 复制已加载的 worldlight 扩展 ID。注册只允许该 ID；更换扩展路径后需重新核对。一次只能连接一个浏览器配置。

## 安装

需要 macOS、/usr/bin/python3 和 uv。在解压后的项目根目录执行：

```sh
python3 mcp/register.py 实际扩展ID
APP="$HOME/Library/Application Support/Worldlight"
uv venv --python '>=3.11' "$APP/venv"
uv pip install --python "$APP/venv/bin/python" 'mcp==1.30.0'
```
将 MCP 客户端配置为 stdio，命令填上述 venv/bin/python 的绝对路径，唯一参数是该目录旁的 `$APP/server.py` 绝对路径。Chrome 通过 Native Messaging 连接，桥接使用权限受限的本机 Unix socket，无网络监听；同一 macOS 账户下的程序也可能访问此 socket。无需任何 API Key。

`stats(days)`：总数、学习中、已掌握、到期、今日新增、今日去重和评分历史。`partialUnique` 表示今日去重不包含旧版或恢复备份前的明细。`list_words(query,filter,limit,offset,include_context)` 搜索英文或中文，支持 due、weak、reviewed_today、added_today 等；原句默认不返回，显式设置 `include_context=true` 才返回。`add_word(word,translation,context)` 只新增，已有词不覆盖。原句可能包含个人信息，返回的原句会进入助手会话；不返回设置、API Key、网址或对话。关闭插件设置的开关即停止访问。Chrome 关闭后不能操作词库。


启动 Chrome，在扩展设置 → 08 本地 MCP 开启「生词本访问」，然后在客户端重新连接。
