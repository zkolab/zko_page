# ZKOLAB One 官网

官网提供 ZKOLAB One Windows 版与 macOS 版、手柄连接与语音输入指南，以及体验额度和套餐信息。正式官网提供静态页面，GitHub Pages 提供公开预览。

## 文件结构

- 首页用 `v3-preview.js` 和 `assets/zko-v3.glb` 展示可旋转的 V3。鼠标悬停、触屏点按或按 1–6 查看微信和 Typeless 的新语音档示例及滚轮说明，方向键旋转，Home 复位。网页不访问蓝牙或用户配置。浏览器不支持 WebGL 时用同一个模型进行软件绘制，模型不可用时保留静态图。
- `index.html` / `one-guide.html` 提供平台选择、安装、蓝牙配对、语音练习与账户授权
- `one-download.js` 按发布清单下载分卷，核对每段后保存为单个安装包。浏览器不支持合并或线路不可用时，使用完整文件链接。
- `guide.html`：AutoClipboard 和手柄兼容文档，包括既有配对、按键及故障排查链接
- `voice.html` / `voice-free.html` / `voice-premium.html` / `voice.js`：免费与高级语音输入说明，以及九种整理模式演示
- `docs.html`：六大板块文档中心，连接官网短路径与发布仓库双语权威文档
- `old-page.html` / `pixel-preview.html`：经典版存档和旧预览地址跳转
- `skill.html`：Codex 插件与通用 Agent Skill 的一键安装入口
- `pricing.html`：ZKOLAB One 试用、套餐与现有权益说明
- `account.html`：旧账户权益和 AutoClipboard 授权兼容入口
- `admin.html` / `admin.js`：管理员人工订单、客户权益与云端模型密钥配置页面
- `account.js` / `account-config.js`：账户交互与公开的账户服务配置
- `site.css` / `site.js`：公共页面共用样式与折叠内容的旧锚点跳转
- `script.js`：菜单、账户状态、平台下载推荐和复制操作
- `assets/images/`：页面图片资源
- `assets/vendor/`：固定版本、自托管的 CloudBase Web SDK 及许可证
- `docs/account-desktop-auth-contract.md`：网页、账户后端与桌面端的接口契约
- `tests/`：下载、账户、套餐、主题及其他站点检查
- `assets/themes/`：供本地兼容账户页使用的像素背景

## 本地预览

普通产品页面可以直接用浏览器打开。账户页必须通过 HTTP(S) 访问，不能使用 `file://`，以便浏览器完成同源校验和网络请求。

推荐在项目根目录启动静态服务器：

```bash
python -m http.server 8000
```

然后访问 <http://localhost:8000>。Windows 用户也可以使用 Python Launcher：

```bash
py -m http.server 8000
```

如果没有 `python` 或 `py` 命令，可使用环境随附或本机安装的任意 Python 3 来运行同一模块。

官网的「我的额度」打开 ZKOLAB One 账户页，未登录时可在同一入口登录或注册。[ZKOLAB One 账户](https://account.zkolab.com/assets/one/index.html)

旧账户权益页面的本地预览为 <http://localhost:8000/account.html>。正式官网的兼容跳转会保留桌面授权查询参数和锚点。[旧账户权益页面](https://account.zkolab.com/account.html)

## 自动化测试

测试需要 Node.js 18 或更高版本。

```bash
node --test tests/site.test.mjs tests/pricing.test.mjs tests/theme.test.mjs tests/sticker.test.mjs
```

运行后，当前测试应全部通过。

## 公开预览与正式发布

GitHub Pages 从 `main` 提供公开预览。正式官网的 `zkolab.com` 和 `www.zkolab.com` 需要另行同步静态页面及资源。[GitHub Pages 公开预览](https://zkolab.github.io/zko_page/)

1. 本地运行测试，提交后用 GitHub Pages 预览检查页面和下载入口。
2. 发新版安装包时，先发布 GitHub Release 和同版本的 `SHA256SUMS.txt`，再按下节生成和验证页面。
3. 保留上一版正式静态文件及对应的 Git 提交，便于恢复。核对目标提交后，同步正式官网的页面和资源。

正式同步后，分别在 `zkolab.com` 和 `www.zkolab.com` 核对以下内容。

- 首页只有一个 One 下载菜单。检查它能识别当前系统，也能手动选择另一平台。展开菜单后显示的大小应与发布清单一致。下载完整文件，核对文件名、字节数和 SHA-256。
- 「我的额度」可打开 One 账户页。登录后确认可查看额度，并在「高级模式」中找到中转站控制台入口。
- 套餐页试算依赖根目录的 `pricing.js`。同步该脚本后，在套餐页展开「费率示例与月用量试算」，输入 token 数并确认能显示结果。

若本次静态更新导致下载或额度入口出现回归，恢复上一版静态文件，再逐一复核两个域名。

### One 下载安装包发布

1. 每个平台单独准备一个目录，放入已验收的安装包及仅含该文件的 `SHA256SUMS.txt`。运行 `python scripts/one-gitee.py plan --platform windows --version <版本> --installer <路径>`，核对后更新 `releases/one-windows.json`。Mac 改用 `macos` 和 `releases/one-macos.json`。输出包含完整文件摘要和每个分卷的长度与摘要。
2. 运行 `node scripts/one-release.mjs sync` 生成首页菜单，再运行 `node scripts/one-release.mjs check` 和全站测试。把 Windows 和 Mac 的完整安装包及其各自的校验文件发布到对应 GitHub Release，分别用 `one-v<版本>`、`one-mac-v<版本>` 标记。只发布安装包及其校验文件。
3. Gitee 专用发行仓库可写时，在发布环境提供 `GITEE_TOKEN`，运行 `python scripts/one-gitee.py inspect` 核对仓库。把第 1 步的 `plan` 改为 `publish` 上传每个至多 90 MiB 的分卷，再用 `verify` 匿名复核大小、摘要和跨域响应。令牌和临时下载链接均不得写入页面、仓库或日志。
4. 在下载域名的 Worker 部署 `scripts/one-links.mjs`，只匹配 `/one-release/links/one-*` 和 `/downloads/one-*`。绑定 `RELEASES` 为以标签为键的 JSON 对象，每项写入 `filename`、`sha256`、分卷数量 `parts` 和布尔值 `mirrored`。保留已有标签。仅对 Gitee 验证通过的版本启用 `mirrored`。Worker 只提供临时地址、跳转和校验文本，安装包由文件托管平台传送。
5. 分别用 `node scripts/one-release.mjs verify --platform windows --local-installer <路径>` 和对应的 `macos` 命令检查匿名下载、断点续传和文件摘要。在两个正式域名上实际点击下载，核对保存的完整安装包。移动端和 Safari 需确认最后的保存操作。

若 Gitee 线路异常，先核对完整下载，再把对应标签的 `mirrored` 设为 `false`。浏览器将直接请求完整安装包。整版回退时恢复上一版的静态文件和发布清单，再次核验两端下载。

## 维护说明

- 首页 `#one-download` 提供平台选择。页面只在菜单里显示文件大小，线路切换和校验由程序处理。
- AutoClipboard 的 Windows、Linux 和 macOS 安装包放在页尾「旧版下载」。历史 `index.html#release-downloads` 链接会自动展开，经典版存档也保留安装包链接。Gitee 为国内主链接，GitHub 为备用。维护时同步更新 `script.js` 的 `AUTOCLIPBOARD_PLATFORM_DOWNLOADS` 和 HTML 的静态备用地址。当前旧版 macOS 提供 Apple Silicon 未公证预览版。
- `shop.html` 保留到旧版指南的兼容跳转。旧账户中心展示已有权益和账单，账户页面与官网分别发布。
- Codex 安装入口使用发布仓库中的 `zko-ai-coding-handle` Marketplace 插件；其他 Agent 使用同源 `ai-coding-handle` Skill。修改安装命令时必须同步检查首页、`skill.html`、复制交互和发布仓库 README。
- 公共页面共用 `site.css`。旧链接和锚点应保留，尤其是配对、排查和下载链接。经典版存档可从文档中心的「中文、English 与进阶排查」找到。产品图放在 `assets/images/`。
- 账户页公开配置仅存放公开地址、标识和回调协议。CloudBase 管理凭据、支付商户私钥、APIv3 key、平台证书和桌面 refresh token 禁止进入本仓库。
- One 首页、上手指南、文档和套餐页右上角显示「我的额度」，未登录时同时提示「登录 / 注册」。账户中心把“注册账号”和“登录已有账号”明确分开，注册时一次填写邮箱、用户名和密码，邮箱验证码通过后启用账户；已有用户可使用邮箱或用户名直接配合密码登录，邮箱验证码保留为备用免密码入口。个人资料会在再次登录后自动回填；头像使用独立的可移动、可缩放裁剪框，确认后立即保存并同步替换右上角头像，且不要求重复提交用户名。修改密码使用邮箱验证码，并在账户页输入验证码与两次新密码后完成；业务数据库不保存密码。
- `account-bridge.html` 只向 `zkolab.com` / `www.zkolab.com` 返回不含邮箱和 Token 的显示资料，用于跨域同步右上角登录状态。账户写操作在账户中心内完成。
- 网页账户和桌面授权由账户服务处理。接口契约见 `docs/account-desktop-auth-contract.md`。

## 常见问题

- 公开预览出现 404 时，检查 GitHub Pages 是否成功发布了对应提交。正式官网出现 404 时，检查正式静态文件是否已同步到出错的域名。
- 图片无法显示：检查路径、文件名和字母大小写；GitHub Pages 区分大小写。
- 正式域名显示旧内容时，先核对正式静态文件是否已同步，再用无缓存访问复查。
- 自定义域名配置不在本项目说明范围内。
