# ZKOLAB One 官网

官网提供 ZKOLAB One Windows 预览版、设备连接与语音输入指南，以及 Codex 体验额度和套餐信息。正式官网提供静态页面，GitHub Pages 提供公开预览。

## 文件结构

- 首页用 `v3-preview.js` 和 `assets/zko-v3.glb` 展示可旋转的 V3。鼠标悬停、触屏点按或按 1–6 查看微信和 Typeless 的新语音档示例及滚轮说明，方向键旋转，Home 复位。网页不访问蓝牙或用户配置。浏览器不支持 WebGL 时用同一个模型进行软件绘制，模型不可用时保留静态图。
- `index.html` / `one-guide.html`：ZKOLAB One 下载、SHA-256、安装、蓝牙配对、语音试说与账户授权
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

- 首页显示的版本、上手指南的安装包文件名和实际下载的版本一致。对下载文件计算 SHA-256，与官网和 `SHA256SUMS.txt` 中的校验值比较。
- 「我的额度」可打开 One 账户页。登录后确认可查看额度，并在「高级模式」中找到中转站控制台入口。
- 套餐页试算依赖根目录的 `pricing.js`。同步该脚本后，在套餐页展开「费率示例与月用量试算」，输入 token 数并确认能显示结果。

若本次静态更新导致下载或额度入口出现回归，恢复上一版静态文件，再逐一复核两个域名。

### One 下载安装包发布

1. 更新 `releases/one-windows.json` 的版本、标签、文件名、字节数、SHA-256 和下载线路。同一版本的线路必须提供完全相同的 EXE。当前只有已验证的 GitHub 线路。
2. 双线路按 `github`、`official` 的顺序填写。先在官网的 `/downloads/<发布标签>/` 放好原始 EXE 和同目录的 `SHA256SUMS.txt`，再将官网直链加入清单。首页保留 GitHub 主按钮，在备用线路中同时提供官网 EXE 与校验文件。
3. 单线路运行 `node scripts/one-release.mjs verify`。双线路运行 `node scripts/one-release.mjs verify --local-installer "<本地成品 EXE 路径>"`，脚本会核对本地成品、两条线路各自的校验清单、Range 和匿名完整下载的字节数及 SHA-256。任一路线失败均返回错误。追加线路 ID 可单独复核对应线路。
4. 运行 `node scripts/one-release.mjs sync` 同步首页链接、校验值和指南命令，运行 `node scripts/one-release.mjs check` 检查是否一致，再跑全站测试。同步正式静态文件后，在两域名核对版本、下载及校验值，并用电脑宽带与手机网络试下载和复制链接。

macOS 预览包使用独立的 GitHub Release，标签为 `one-mac-v<版本>`。确认 Apple Silicon 成品可安装、匿名 DMG 下载与独立的 `SHA256SUMS.txt` 匹配后，添加 `releases/one-macos.json`，填写 `version`、`tag`、`filename`、`arch`（`arm64`）、`bytes` 和 `sha256`，再运行 `sync` 和 `check`。未添加清单时，首页只显示 Windows 下载。

线路故障时，先用 `verify` 单独确认健康的备用线路，再从清单移除故障线路、重新生成页面并验收。若连同整版一起回退，请恢复上一发布提交对应的静态文件和清单，重新校验上一版安装包。在确认为同一文件之前，保持现有发布入口。

## 维护说明

- 首页 `#one-download` 指向清单中的首选线路，备用线路与校验值放在「下载线路与校验」。公开版本的签名状态应与实际安装包一致。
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
