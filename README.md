# <img src="docs/title.png" width="405" alt="iCloud Calendar MCP">

让 ChatGPT 直接管理你的 Apple 日历，支持中国大陆区 iCloud。

- 「帮我看看下周三下午有没有空。」
- 「明天下午三点安排一个会议，提前半小时提醒我。」
- 「把明天的会议推迟一个小时。」
- 「取消周五的摄影预约。」

支持查询日程和空闲时间，以及新增、修改和删除日程。默认只读。无需自备服务器、保持电脑开机或配置苹果快捷指令。

## 一、实现原理

你用自然语言告诉 ChatGPT 想做什么。ChatGPT 调用私人日历插件，插件把请求交给托管在 ChatGPT Sites 上的 MCP Server。它通过 CalDAV 协议读写 Apple iCloud 日历，日程会自动同步到开启了 iCloud 日历的 iPhone、iPad 和 Mac。

<p align="center"><img src="docs/flow.png" width="420" alt="用户自然语言对话 ↔ ChatGPT ↔ 私人日历插件 ↔ ChatGPT Sites 云端托管的 MCP Server ↔ 通过 CalDAV 连接 Apple iCloud 日历 ↔ 自动同步到 iPhone、iPad 和 Mac"></p>

每个人用自己的 Apple 账户独立部署。请保持站点仅自己可见。

## 二、如何安装

准备一个能[创建 Sites 和插件](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites)的 ChatGPT 账号，以及一个已开启双重认证的 Apple 账户。

把下面这句话复制给 ChatGPT，等它完成部署并发来你的站点链接。

```text
请按照 https://github.com/Yrweivivi/icloud-calendar-mcp 中的 AGENTS.md
为我部署仅自己可见的只读日历插件，并带我填写站点配置和测试连接。
```

## 三、生成 Apple App 专用密码

1. 登录 [Apple 账户官网](https://account.apple.com/)，选择「登录和安全」。
2. 打开「App 专用密码」，点「生成 App 专用密码」或「＋」。
3. 名称填 `ChatGPT Calendar`，按提示验证身份。
4. 保留这个页面，下一步把生成的密码直接复制到站点设置中。

**请勿填写 Apple 主密码，也不要把专用密码发到聊天里。**

## 四、配置环境变量

打开 **Sites（站点） → 刚刚创建的站点 → ⋯ → Settings（设置） → Environment variables（环境变量）/ Secrets（密钥）**。

逐行添加以下三项，左栏填英文名称，右栏填对应内容。请选择服务端密钥保存。

| 名称（Key） | 值（Value） |
| --- | --- |
| `OWNER_USER_ID` | 另开站点首页，复制「当前登录身份」整串字符 |
| `CALDAV_USERNAME` | 自己的 Apple 账户登录名 |
| `CALDAV_PASSWORD` | 上一步从 Apple 官网生成的 App 专用密码 |

中国大陆区使用默认设置即可。国际区另加 `CALDAV_REGION`，值填 `global`。

点击 **Save（保存）**，回到原对话发送下面这句话。

```text
已保存。请重新发布私有站点，带我安装并连接插件，验证能否读取日历。
开启新增、修改或删除前，请先问我允许操作哪些日历。
```

## 五、开始使用

连接成功后，可以让 ChatGPT 记住你的日历偏好。

```text
请记住，我的默认日历服务是刚安装的 iCloud 日历插件。
查询日程、安排时间或规划行程时，优先读取真实日历。
新增或修改前先检查时间冲突，删除前和我确认具体日程。
```

---

基于 [hututuo/icloud-calendar-mcp](https://github.com/hututuo/icloud-calendar-mcp) 改编 · [MIT 许可](LICENSE) · [第三方许可](THIRD_PARTY_NOTICES.md) · [数据与权限](SECURITY.md) · [部署指引](AGENTS.md)
