# 字库 AI 编程手柄

字库 AI 编程手柄官网，提供 AutoClipboard 下载、设备连接指南、语音输入说明与套餐信息。站点通过 EdgeOne Pages 发布到 `zkolab.com`，浏览器可直接加载静态页面。

## 文件结构

- `index.html` / `guide.html`：下载入口、首次连接、按键说明与常见问题
- `voice.html` / `voice-free.html` / `voice-premium.html` / `voice.js`：免费与高级语音输入说明，以及九种整理模式演示
- `docs.html`：六大板块文档中心，连接官网短路径与发布仓库双语权威文档
- `old-page.html` / `pixel-preview.html`：经典版存档和旧预览地址跳转
- `skill.html`：Codex 插件与通用 Agent Skill 的一键安装入口
- `pricing.html`：ZKOLAB One 试用、套餐与现有权益说明
- `account.html`：官网账户入口及本地兼容页面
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

本地静态账户页入口为 <http://localhost:8000/account.html>。正式账户中心由 HomeLab 提供服务，入口为 <https://account.zkolab.com/account.html>。`zkolab.com/account.html` 在加载旧账户资源前跳转，并保留桌面授权查询参数和锚点。

## 自动化测试

测试需要 Node.js 18 或更高版本。

```bash
node --test tests/site.test.mjs tests/pricing.test.mjs tests/theme.test.mjs tests/sticker.test.mjs
```

运行后，当前测试应全部通过。

## 源代码与页面部署

源代码推送到 GitHub 的 `main` 分支后，由已绑定的 EdgeOne Pages 项目发布到 `zkolab.com`。以下 GitHub Pages 步骤仅供迁移或备用部署参考：

1. 在 GitHub 新建一个空的公开仓库，不要初始化 README、License 或 `.gitignore`。
2. 在改动分支名前，先查看当前分支和工作区状态：

   ```bash
   git branch --show-current
   git status
   ```

   本项目的工作整合完成后，如果当前分支就是准备首次部署的分支，并且本地尚不存在 `main`，可用非强制方式将当前分支改名：

   ```bash
   git branch -m main
   ```

   如果 `main` 已存在，不要改名或覆盖它；应先有意识地切换到 `main`，或将本项目分支合并进去。以下步骤假定最终要部署的完整内容已经位于 `main`。

3. 添加远程仓库：

   ```bash
   git remote add origin https://github.com/<用户名>/<仓库名>.git
   ```

4. 推送代码：

   ```bash
   git push -u origin main
   ```

5. 打开 GitHub 仓库的 **Settings → Pages**，在 **Build and deployment** 中将 **Source** 设为 **Deploy from a branch**，选择分支 **main**、目录 **/ (root)**，然后点击 **Save**。
6. 等待部署完成，访问 `https://<用户名>.github.io/<仓库名>/`。如果仓库名就是 `<用户名>.github.io`（用户主页仓库），地址为 `https://<用户名>.github.io/`。

后续更新时运行：

```bash
git status --short
git add README.md
# 或按实际修改明确暂存，例如：
git add index.html site.css script.js
git add assets/images/要更新的图片.webp
git diff --cached
git commit -m "描述本次更新"
git push
```

按实际修改路径暂存，在提交前用 `git diff --cached` 核对内容。正式官网的 Pages 项目跟踪 GitHub 的 `main` 分支。

## 维护说明

- 公开页面提供配置说明、下载与文档。旧地址 shop.html 会跳转至 guide.html。账户中心仅展示现有权益和账单，已移除购买、绑定码及充值入口。更新账户页时还需同步 HomeLab 上的独立部署。
- 首页和经典版存档会为识别到的电脑系统推荐安装包，同时展示其他系统选项。手机、平板及未识别的系统可手动选择三端安装包，并复制官网下载链接到电脑。Gitee 为国内主链接，GitHub 为备用。更新时同步维护 `script.js` 的 `AUTOCLIPBOARD_PLATFORM_DOWNLOADS` 和 HTML 中的静态备用地址，按文件名核对各平台 Release 附件、状态码和大小。当前 macOS 提供 Apple Silicon 未公证预览版。
- Codex 安装入口使用发布仓库中的 `zko-ai-coding-handle` Marketplace 插件；其他 Agent 使用同源 `ai-coding-handle` Skill。修改安装命令时必须同步检查首页、`skill.html`、复制交互和发布仓库 README。
- 公共页面共用 `site.css`。旧链接和锚点应保留，尤其是配对、排查和下载链接。经典版存档可从文档中心的「中文、English 与进阶排查」找到。产品图放在 `assets/images/`。
- 账户页公开配置仅存放公开地址、标识和回调协议。CloudBase 管理凭据、支付商户私钥、APIv3 key、平台证书和桌面 refresh token 禁止进入本仓库。
- 全站右上角账户区展示头像和用户名；用户名同时用于登录、网页展示和 AutoClipboard 账户显示。账户中心把“注册账号”和“登录已有账号”明确分开，注册时一次填写邮箱、用户名和密码，邮箱验证码通过后启用账户；已有用户可使用邮箱或用户名直接配合密码登录，邮箱验证码保留为备用免密码入口。个人资料会在再次登录后自动回填；头像使用独立的可移动、可缩放裁剪框，确认后立即保存并同步替换右上角头像，且不要求重复提交用户名。修改密码使用邮箱验证码，并在账户页输入验证码与两次新密码后完成；业务数据库不保存密码。
- `account-bridge.html` 只向 `zkolab.com` / `www.zkolab.com` 返回不含邮箱和 Token 的显示资料，用于跨域同步右上角登录状态；账户写操作通过 HomeLab 账户中心的同源接口执行。
- 网页账户与授权由 HomeLab 上的 `zko-account-api` 处理；桌面端调用同一服务的 `/desktop-auth` HTTPS 接口完成一次性 code + PKCE 换取会话。接口契约见 `docs/account-desktop-auth-contract.md`。

## 常见问题

- 页面显示 404：检查 Pages 是否选择 `main` 分支和 `/ (root)`，保存后再等待几分钟。
- 图片无法显示：检查路径、文件名和字母大小写；GitHub Pages 区分大小写。
- 仍看到旧内容：执行浏览器硬刷新后重试。
- 自定义域名配置不在本项目说明范围内。
