# 私有安装与验证

阅读 README.md 和 SECURITY.md。每位用户新建独立实例。未经授权不得访问日历、付费、共享或写入。不要在聊天、命令、源码或日志中收集 Apple 凭据。

## 如何引导第一次安装的用户

只有仓库链接、没有安装意图时，先说明用途并询问是否要私有安装。用户已明确要求安装时，直接开始。首次回复先说明「现在不用提供账号或密码。部署完成后，你只需在自己的站点设置里填三项，我会带你找到它们。」不要要求用户读技术文档或运行命令。

部署成功后，在同一条消息中给出以下操作卡。用实际站名和已验证的链接替换括号内容。没有设置直链时写导航路径，不猜网址。若界面不同，按实际可见名称指导。未部署成功时先解决阻塞，不引导录入凭据。

> **请在 ChatGPT 打开 Sites → 〔实际站名〕 → ⋯ → Settings → Environment variables / Secrets。** 每项添加一行，左边填英文名称，右边填值，选择服务端 Secret。
>
> 1. `OWNER_USER_ID` — 打开〔站点首页链接〕，复制「当前登录身份」整串字符，回到设置页粘贴。
> 2. `CALDAV_USERNAME` — 填你登录 iCloud 用的 Apple 账户。
> 3. `CALDAV_PASSWORD` — 登录 [Apple 账户](https://account.apple.com/) → 登录和安全 → App 专用密码 → 生成 App 专用密码。把新生成的密码粘贴到这一行。不要使用 Apple 主密码。
>
> 中国大陆区只填这三项。国际区另加 `CALDAV_REGION`，填 `global`。点 Save 后只回复「已保存」。账号、密码和配置截图都不要发到聊天里。
>
> 若首页打不开，请打开〔插件安装入口〕，点 Install → Connect，告诉我「已连接，帮我获取身份」。

发完等待用户操作。首页打不开时，用已连接的本实例 get_connection_status 获取 authenticated_subject，说明它只对应 OWNER_USER_ID。无法获取时不猜值。用户回复「已保存」后，重新私有发布并检查状态，只报告缺失的键名，不回显凭据。若尚未安装，给出插件入口并等用户连接。按 README 第 4 步先获得读取授权，只用短时段验证。遇到地区节点确认时说明要在哪个设置填哪一项，不能让用户猜编号。不要自动开启写入。

## 技术执行顺序

1. 检查当前账号的 Sites 创建、私有发布、服务端 Secrets 和插件权限。使用 Node.js 24+、npm 和 Bash，在无绑定副本依次运行 `npm ci`、`npm run check`、`npm run privacy:scan`、`npm run audit:deps`。模拟测试不访问 Apple。缺少工具或检查失败时报告实际情况。
2. 使用 Sites 创建仅所有者可访问的站点，核实所有权和访问范围。在独立私有副本运行 `npm run configure:site -- <实际项目ID>`、`npm run build`、`npm run validate -- --for-deploy`。核对 dist/server/index.js 与 dist/.openai/hosting.json，保留 MCP 能力。只在已核实的 Sites 私有仓库跟踪绑定清单，必要时用 `git add -f .openai/hosting.json`。不要把私有配置提交到公开仓库。
3. 用平台提供的源码同步、版本保存和私有发布工具部署匹配提交与构建包。等待成功后报告实际地址、插件安装入口和设置路径。保持只读。按 README 引导用户自己在可信设置里录入凭据。设置变更后重新部署，核实访问范围。
4. 用 get_connection_status 核对绑定。经授权后用 list_calendars 发现日历，再以 list_events 或 freebusy 查询短时段。出现 UNSAFE_URL 时仅在核实来自 Apple 发现流程、且用户批准该确切节点后配置。绝不放宽主机或身份校验。
5. 写入需要明确授权。创建用稳定 UID，重试保持原参数。修改或删除先用 list_events 重新取得同一资源的强 ETag。删除还须确认确切目标、UID 和删除意图。不使用弱 ETag，不覆盖冲突，不盲重试。写入后回读，手机同步由用户核对。
6. 区分本地测试、部署、真实账号读写和设备验收。不得将真实身份、日历 URL、事件或密钥复制到公开测试、Issue 或日志。
