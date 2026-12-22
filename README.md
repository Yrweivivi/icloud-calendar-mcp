# 用 ChatGPT 管理 iCloud 日历

问一句「周五下午我有空吗？」，让 ChatGPT 查你的 Apple 日历。你也可以让它安排日程、调整时间或删除指定的单次活动。默认只读，支持中国大陆区 iCloud。

```mermaid
flowchart LR
    A["你在 ChatGPT 里说<br/>明天下午三点约牙医"] <-->|日历插件| B["你的私有 Site<br/>核对身份和日历权限"]
    B <-->|读写日程| C["你的 iCloud 日历"]
    C <-->|同步| D["iPhone / Mac<br/>日历 App"]
    style A fill:#e5f3ff,stroke:#4584b8,color:#133f61
    style B fill:#e3f5ee,stroke:#38886d,color:#143d30
    style C fill:#fff1df,stroke:#bb8650,color:#5c3814
    style D fill:#f2f2f5,stroke:#898996,color:#30303b
```

每个人用自己的账号安装一份。只分享这个仓库，**请始终把运行日历服务的 Site 设为仅自己可访问**。安装完成后，无需让电脑一直开机。

## 1　复制这句话发给 ChatGPT

建议在电脑上打开 ChatGPT 新对话。只要它能读取公开 GitHub 仓库，并且你的账号能[创建私有 Site 和插件](https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites)，就可以直接发送下面这句话。

```text
请按 https://github.com/Yrweivivi/icloud-calendar-mcp 里的 AGENTS.md 为我部署一个仅自己可见、默认只读的「我的 iCloud 日历」插件，部署后直接列出设置入口、每项填什么和从哪里复制，等我回复「已保存」再继续，不要在聊天里索取账号或密码。
```

如果 ChatGPT 读不到仓库，才需要在 GitHub 点击 **Code → Download ZIP**，把压缩包附在同一对话里。

## 2　打开两个页面，找到要填的三项

部署成功后，保留原对话。**三项都填在 ChatGPT 的站点设置里。** 站点首页用来复制身份，Apple 官网用来生成密码。

1. 在 ChatGPT 打开 **Sites → 我的 iCloud 日历 → ⋯ → Settings（设置）**，找到 **Environment variables（环境变量）** 或 **Secrets（密钥）**。保持设置页打开。
2. 用另一个标签页打开 ChatGPT 给你的站点首页，找到「当前登录身份」，复制整串字符。不要复制站点网址或邮箱。
3. 回到设置页，选择添加变量。左栏 **Name / Key** 填下表的英文名称，右栏 **Value** 填对应内容。每行单独添加，选择服务端 **Secret** 保存。找不到私密设置时先停下，不要将密码发到聊天里。

| Name / Key | Value 从哪里来 |
| --- | --- |
| `OWNER_USER_ID` | 粘贴刚才从站点首页复制的「当前登录身份」 |
| `CALDAV_USERNAME` | 填写自己登录 iCloud 使用的 Apple 账户，例如登录邮箱 |
| `CALDAV_PASSWORD` | 按下一步生成 App 专用密码，粘贴到这里 |

**站点首页打不开？** 从 Agent 给出的插件入口安装并连接，再对它说「请调用 get_connection_status，告诉我哪一串是当前登录身份」。复制返回的 `authenticated_subject` 值即可。若连插件也无法打开，先解决登录问题。

## 3　生成密码并保存

1. 打开 [Apple 账户官网](https://account.apple.com/)，登录要连接的账户。需要先开启[双重认证](https://support.apple.com/zh-cn/102654)。
2. 点击 **登录和安全 → App 专用密码 → 生成 App 专用密码**（或 **＋**）。名称可以填「我的 iCloud 日历」，按提示验证身份。
3. 复制生成的密码，切回 **ChatGPT → 该站点的 Settings**，粘贴到 `CALDAV_PASSWORD` 那一行的 **Value** 栏。**不要填 Apple 主密码。**
4. 中国大陆区首次只需上面三项。国际区再加一行 `CALDAV_REGION`，值填 `global`。写入和删除默认关闭，无需手动添加开关。
5. 点 **Save（保存）**。回到原对话，只回复 **「已保存」**。Agent 会[重新发布站点](https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites)并检查配置。站点显示「已配置」后，再验证能否读到日程。

## 4　试着读一条日程

1. 如果还没安装，打开第 1 步的插件入口，点 **Install → Connect**，按提示授权。在聊天里选中这个插件。
2. 在苹果「日历」App 的 iCloud 账户下新建一个名叫「日历测试」的日历，手动给今天添加一条「喝杯茶」。
3. 发送「请列出我的 iCloud 日历，只查询『日历测试』今天的日程，告诉我标题和时间」。能读到「喝杯茶」且时间一致，就连上了。

**如果遇到 UNSAFE_URL**，请让 ChatGPT 核实这是 Apple 日历发现过程返回的中国区节点，给出对应的 `CALDAV_ALLOWED_REGIONAL_HOSTS` 数组。确认主机名形如 `p数字-caldav.icloud.com.cn` 后，把完整数组填入同名设置，保存、重新部署，再试一次。不要猜编号、填通配符或关闭校验。

首次连接默认可发现账号下所有可用日历。若只想让插件读取「日历测试」，发送「请把『日历测试』的完整 calendar_id 整理成只有一个地址的 JSON 数组，方便我复制」。将包含方括号和双引号的整行填入 `CALDAV_ALLOWED_CALENDAR_URLS`，保存并重新部署。再查一次列表，应只剩这个日历。地址含个人标识，请勿公开。

## 5　按需开启新增、修改和删除

只想查日程，可以停在第 4 步。想让 ChatGPT 帮你写入，先选自己有编辑权限的测试日历。

1. 将第 4 步得到的日历地址数组填入 `CALDAV_WRITABLE_CALENDAR_URLS`。如果设了读取范围，这个日历也要在读取范围内。
2. 添加或更新 `WRITE_ENABLED`，值填 `true`，保存并重新部署。发送「请在『日历测试』里给明天上午 9 点加一条『散步测试』，持续 15 分钟，不设提醒」。在手机上核对。
3. 发送「把刚才的『散步测试』改到上午 10 点」。确认原日程已改时间，且没有重复。
4. 如需删除，再添加或更新 `DELETE_ENABLED`，值填 `true`，保存并重新部署。发送「确认删除『日历测试』里明天上午 10 点的『散步测试』」。只支持删除没有组织者和参与者的单次日程。
5. 测试完成后，把允许读写的地址换成日常使用的日历地址。想恢复只读，将两个开关都改回 `false`，再重新部署。

## 常见问题

- **显示已配置，为什么还查不到？** 状态页只检查设置是否存在。核对登录身份、账号地区和专用密码，确认修改后已重新部署。
- **提示超时怎么办？** 先查对应日期，确认刚才的操作是否已生效。避免连续发送新增请求。
- **如何断开？** 在 Apple 账户的「App 专用密码」中撤销为这个项目生成的密码，再删除站点中的凭据并断开插件。

服务端会用专用密码向 Apple 请求数据，查询结果会进入你的 ChatGPT 对话。请先了解[数据与权限](SECURITY.md)。本项目不支持发送会议邀请或单独修改重复日程中的某一次。

---

基于 [hututuo/icloud-calendar-mcp](https://github.com/hututuo/icloud-calendar-mcp) 改编，增加中国区连接、按日历授权写入和单条删除等功能。项目采用 [MIT 许可](LICENSE)，依赖见[第三方许可说明](THIRD_PARTY_NOTICES.md)。开发与部署见 [AGENTS.md](AGENTS.md)。
