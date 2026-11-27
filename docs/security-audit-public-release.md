# 「置身事内·青川」公网发布安全审查报告

**审查日期**：2026-11-18
**审查范围**：整个工作目录 `/Users/tianluyao/codex_demos/zhishenshinei`（假设场景：放到公网服务器对外发布）
**审查方式**：5 个独立审计角度并行进行（客户端注入 / 机密泄露 / 依赖供应链 / 发布内容与版权 / 部署配置），全程只读；关键结论已由主审逐一交叉验证（代码定位、git 对象、压缩实测）。

---

## 总体结论

**先说好消息：构建产物本身非常干净。** 审计确认 `index.html` 零外部请求、零埋码统计、零遥测外发、无 Service Worker、无 `eval`/`new Function`、无 URL 参数输入面、无混合内容风险、无密钥泄露、无构建机路径泄露；旧版的备份/导入功能有严格的白名单校验（`app/engine.js` 的 `validateState`），确认安全；内嵌原书文本仅 624 字（27 条短摘录，带出处标注），属合理引用量级，公开 `index.html` 不构成整书侵权。

**真正的风险几乎全部集中在「发布动作」本身**——最大的一条：如果按最常见的方式把整个项目目录 rsync/scp 上服务器，会一次性公开：受版权保护的整本书、你的个人游玩数据、113MB 的 git 开发历史（含可被还原的未发布构建）、130MB+ 的开发材料，而且 `.gitignore` 对这种上传方式完全无效。

---

## 一、高危问题（发布前必须解决）

### H1.【发布方式】整目录上传 = 一次性泄露全部敏感内容
- **位置**：工作目录根部的 `.git/`（113.37 MiB，402 个松散对象）、`置身事内.epub`（2.2MB）、`source/`（61 个文件，整书全文 207,969 字）、`.playwright-cli/`（含你的学习进度 JSON 与决策复盘 HTML）、`scripts/`、`model/`（64MB）、`civ/`（56MB）、`output/`（55MB）、`tools/blender2.dmg`（11MB）、`node_modules/`、`.npm-cache/`
- **问题**：
  1. **版权风险（最高优先）**：`置身事内.epub` 是上海人民出版社 2021 年版权图书；`source/` 是用 `scripts/extract_epub.py` 从中抽出的**全书纯文本**（59 节约 20.8 万字，含参考文献全文）。两者一旦进入 web 根目录，即成为公网可下载的整书盗版副本。
  2. **git 历史泄露**：`.git/` 里有 **89 个 unreachable blob**（曾 `git add` 后撤下的文件，含一个 18,048,303 字节的旧版 `index.html`、12.2MB GLB、8.9MB `.blend` 源工程）。攻击者用 git-dumper 可完整还原；已验证 GitHub 上**没有**这些内容（整书从未进过 git 历史），风险仅在「.git 目录跟着上服务器」这一步。
  3. **个人隐私**：`.playwright-cli/` 里有你本人真实游玩产生的学习进度与决策复盘导出文件（已确认其中无 cookie/token，属使用痕迹而非凭据）。
  4. **开发面暴露**：`civ/index.html` 是开发调试页（importmap 指向 `/model/node_modules/three`），`model/render.html` 有 GLB 下载按钮；一起上传会把 three.js 完整源码树、Blender 工程、渲染脚本全部公开。
- **修复**：发布目录用**白名单**——只放 `index.html`（可选加 `index-legacy.html` 与改写后的 README）。构建独立 `dist/`，绝不整目录 rsync；`.gitignore` 对 rsync 无效，不要依赖它。

### H2.【部署配置】全站无任何安全响应头（CSP 等）
- **位置**：六个 HTML 入口均无 CSP meta；仓库内也没有任何 nginx/Apache/OSS 配置
- **问题**：纯静态产物本身不带响应头。本项目 26 处 `innerHTML` 全靠 `esc()` 转义维持安全，缺少 CSP 兜底意味着：一旦存在（或未来引入）任何注入点，攻击脚本可不受限外发数据。对零外联的纯静态站，「用 CSP 把网络出口锁死」是投入产出比最高的一道防线。
- **修复**：见附录 A 的 nginx 配置。要点：`default-src 'none'` + `script-src 'unsafe-inline'`（单文件架构必需，无 eval 所以不需要 `unsafe-eval`）+ `img-src/connect-src` 允许 `data: blob:`（贴图管线）+ `frame-ancestors 'none'` + `X-Content-Type-Options` + `Referrer-Policy: no-referrer` + HSTS。进阶做法：构建时计算 4 个内联 `<script>` 的 SHA-256 改用哈希白名单，可去掉 `unsafe-inline`。

---

## 二、中危问题

### M1.【客户端】新版存档校验被丢弃：存储型 XSS sink 已就绪 + 持久 DoS
- **位置**：`civ/chapter.js:15-16`（构建源头，同样内联进 `index.html:889-890`）；sink 在 `civ/chapter.js:199` / `index.html:1073`
- **问题**：加载 localStorage 存档（`qingchuan-civ-v1`）时只做了 `typeof === 'object'` 检查就把 `raw.labs` / `raw.records` 整体赋给 `state`：
  - `openLab()` 的模板串里 `value="${v[k]}"` **未转义**地插入存档值（同一行的 `esc(label)`、`esc(unit)` 都转义了，唯独这个值没有）→ 若存档被写入 `"><img src=x onerror=...>` 即从属性破出执行任意脚本。
  - `records.choice` 越界（如 99）会让 `s.options[99]` 为 undefined，**页面加载时**就抛 TypeError，整个章节脚本中断、存档持久化导致刷新也无法恢复（用户需手动清站点数据）。
  - 讽刺的是：旧版的 `validateState()`（`app/engine.js:20`，会逐项 clamp 数值、白名单化 choice）被 `build.py` 原样内联进了 `index.html:871`，但新版 chapter 脚本**从未调用它**——是个现成的死代码。
- **当前可利用性**：localStorage 仅同源可写，新版又没有导入功能，所以现在只是「半个 XSS」（sink 就绪、缺外部写入入口）。**但 README 已预告会做新版导入功能——届时此项直接升级为高危**（诱导用户导入恶意存档即可全链路 XSS）。
- **修复**：在 `civ/chapter.js` 加载存档处复刻旧版 `validateState` 逻辑——labs 逐项 `Number.isFinite` + clamp 到 `[min,max]`，records 校验 `0 ≤ choice < 3` 整数，quizzes 校验 0-2；并把启动 `render()` 包 try/catch，校验失败回退 `defaultState()`。

### M2.【带宽滥用】18MB 单文件未压缩传输
- **位置**：`index.html`（18,048,303 B，其中单行 16.3M 字符是 base64 GLB）
- **问题**：实测 `gzip -9` 压到 **8.47MB（约 47%）**——base64 包裹的高熵 GLB 压不动，文本部分能压。若服务器不开压缩：每次请求 18MB，被爬虫/恶意刷流量放大（1000 次/天 ≈ 18GB/天）；对 18MB 做动态 gzip 每请求还耗数百 ms CPU，易被打满。
- **修复**：构建时 `gzip -9 -k index.html` 产出 `.gz`，nginx 开 `gzip_static on`（零 CPU 直接发）；上 CDN 边缘缓存 + 单 IP 限速；入口 HTML 短缓存（`max-age=300 + s-maxage=86400`）。长期可考虑把 GLB 拆成独立 `immutable` 长缓存资源（会牺牲「单文件」卖点，自行权衡）。

### M3.【隐私·已发生】Git 提交历史公开了个人邮箱
- **位置**：公开仓库唯一 commit `f2bdfb0`：`tianluyao <jti6033@dingtalk.com>`（github.com/tianluyao328/zhishenshinei 任何人可见）
- **问题**：这不是「将要泄露」而是**已经发生**——DingTalk 个人邮箱已可被爬虫/邮箱收割脚本采集，并与 GitHub 用户名关联。
- **修复**：今后提交改用 GitHub noreply 地址（`ID+username@users.noreply.github.com`）；如需彻底移除用 `git filter-repo` 重写历史强推（注意旧 commit 可能已被 fork/缓存，邮箱应视为无法完全撤回）。

### M4.【仓库卫生】.gitignore 缺口：一次 `git add -A` 就把 ~120MB 推上公开仓库
- **位置**：`.gitignore` 缺 `.npm-cache/`、`model/`、`civ/`、`index-legacy.html`、`tools/` 条目（已用 `git check-ignore` 实测确认全部未被忽略）；仓库本就有直接 add 大产物的习惯（218KB 的 `index.html` 已在库中）
- **问题**：`git ls-files -o --exclude-standard` 显示 `.npm-cache/_cacache`（10MB 包缓存）、`_logs`（含本机路径的调试日志）、`civ/**`（56MB）、`model/**`（64MB）全部处于「未跟踪未忽略」状态，一次 `git add -A && git push` 即全部推上 GitHub。
- **修复**：`.gitignore` 补 `.npm-cache/`，对 `civ/`、`model/`、`index-legacy.html`、`tools/` 逐项决策「跟踪或忽略」，不留未定义状态；npm 缓存移出项目目录。

### M5.【供应链】根目录依赖无锁定：esbuild 以「当时 latest」安装，构建期投毒面
- **位置**：根目录**无 package.json / 无 lockfile**，`node_modules/.package-lock.json` 只是安装产物（esbuild 0.28.2，`hasInstallScript: true`）；`node_modules/three` 是指向 `model/node_modules/three` 的**绝对路径 symlink**（`scripts/build.py:22-23` 会自动补建），`model/package.json` 用 `^0.180.0` 插入符范围
- **问题**：任何重装（新机器、CI、node_modules 清空）都会解析到当时最新版 esbuild——它带 postinstall 安装脚本，若新版被投毒（npm 生态近年多次发生），恶意代码在**构建机以当前用户权限执行**并混入对外发布的 18MB 产物，直达所有访客。three 经 `npm install`（非 `npm ci`）可静默漂移到 0.180.x 任意补丁版，下次构建无提示地打进产物。
- **修复**：根目录建立 `package.json`，esbuild 钉精确版本；提交 lockfile；统一 `npm ci`；把 three/esbuild 收进根目录统一管理、删掉 symlink 魔法（`build.py` 的「自动补 symlink」改为显式报错）。esbuild 0.28.2 与 three 0.180.0 较新，历史高危（如 esbuild CVE-2021-43406）已远在其后修复，且 `build.py` 只做离线 `--bundle --minify` 不启用 dev server，但建议发布前到 npm advisory 人工复核一次最新公告。

---

## 三、低危 / 提示

| # | 问题 | 位置 | 要点 |
|---|---|---|---|
| L1 | 15 个开发脚本硬编码本机绝对路径 | `scripts/browser-*.js`、`civ/shot-*.mjs`、`model/render_*.py` 等 | 暴露 macOS 用户名 `tianluyao`；不上传这些目录就无风险。修复：改 `import.meta.url` / `Path(__file__)` |
| L2 | `extract_epub.py` 无解压尺寸限制 | `scripts/extract_epub.py:5-15` | 无 zip 路径穿越（不按条目名写盘），但构造的解压炸弹 EPUB 可耗尽内存；当前输入是本地可信文件，仅作加固项 |
| L3 | 发布产物无完整性记录 | `scripts/build.py` | 建议构建末尾输出 `index.html` 的 SHA-256 随 release 记录，供分发核验 |
| L4 | README 引用了未提交的 `build_legacy.py` | `README.md` vs `git ls-files` | 公开仓库文档与内容不一致，克隆者无法复现 legacy 构建；要么提交要么删引用 |
| L5 | 单文件架构与严格 CSP 结构冲突 | `index.html` 4 个内联 script | 必须 `'unsafe-inline'`，但出口限制/frame-ancestors 仍全效；进阶：构建时算 4 个 script 的 SHA-256 哈希白名单 |
| L6 | 内联 three.js r180 无法接收上游补丁 | `index.html:1151-5127` | 优点是消除 CDN 劫持面；代价是 GLTFLoader 类漏洞只能等重新构建。建议订阅 three.js 安全公告 |
| L7 | headless Chrome 工具 `--no-sandbox` + 调试端口 | `model/check.mjs`、`civ/shot*.mjs` | 仅 127.0.0.1 本机开发面，不上传服务器即无风险；绝不要把带调试端口的流程搬上服务器 |
| L8 | `docs/realtime-3d-plan.md` 含本机环境描述 | `docs/realtime-3d-plan.md:38,87` | 仅「Apple M2」等性能测试环境描述，敏感度极低 |
| L9 | 18MB 构建产物每次重建都新增 git blob | git 仓库管理方式 | 大文件建议改用 GitHub Releases 分发，避免公开仓库无限膨胀 |
| L10 | 河谷 AI 生成图的工具条款 | `civ/assets/watershed-*` | 自述来自「内置 ImageGen」生成；建议核对生成工具使用条款。贴图 14 张与 README 所列 Poly Haven CC0 一一对应，Exif 未见异常 |

---

## 四、已确认安全的方面（正面结论）

| 检查项 | 结论 |
|---|---|
| 硬编码密钥/令牌/私钥/数据库连接串 | **全仓零命中**（含 `.git` 全部 402 个对象、`.playwright-cli`、`.npm-cache`）。index.html 中 55 处 "AKIA" 均为内联 base64 模型数据的假阳性（π 片段等） |
| index.html 外部网络请求 | **零真实外链**（仅 W3C 命名空间字符串）；零统计/埋码/字体下载；README「单文件全内联」声明**属实** |
| 隐私外发 | **零遥测**：用户决策数据只存 localStorage，不出浏览器 |
| URL 参数 / postMessage / `javascript:` / eval / `new Function` / `document.write` | **全部为 0**；新版完全不读 location |
| 旧版备份/导入功能 | **逐行确认安全**：`file.size>2MB` 拒绝 → `JSON.parse` → `validateState` 强校验（choice 白名单 0-2、labs 逐项 clamp、bookmarks 校验场景 id）才写入；复盘导出全转义 |
| 版权合规（index.html 本体） | 内嵌原书文本仅 **624 字 / 23 片段 / 最长 48 字**（全书 207,969 字的 ~0.3%），27 条 QUOTES 摘录平均 27 字、均带出处标注 → **合理引用量级，无整书侵权风险** |
| GitHub 已公开内容 | 16 个跟踪文件全部干净：无 epub、无整书、无密钥（HEAD 版 index.html 为 218KB 旧构建，同样只含 624 字摘录） |
| 构建工具链 | `build.py` 等全部脚本**无网络下载、无任意命令执行、无凭证读取**；`safe_js` 正确转义 `</script`；`check.mjs` 会自检无外部资源残留 |
| 产物泄露构建机信息 | index.html 中 `/Users/`、`tianluyao`、`sourceMappingURL`、`debugger` 全部 **0 处** |
| Service Worker / 混合内容 | 无 SW（无缓存投毒面）；无 http:// 资源引用，HTTPS 发布无混合内容阻断 |

---

## 五、发布前行动清单（按优先级）

1. **只发布白名单内容**：建独立 `dist/`，只放 `index.html`（可选 `index-legacy.html` + 面向玩家改写的 README）。绝不 rsync 整目录。`置身事内.epub`、`source/`、`.git/`、`.playwright-cli/`、`scripts/`、`model/`、`civ/`、`output/`、`tools/`、`node_modules/`、`.npm-cache/` 全部排除。
2. **上安全响应头**（附录 A 配置）：CSP 锁死网络出口 + nosniff + frame-ancestors + HSTS；nginx 站点根屏蔽 `/\.`、`.git`、`node_modules` 等路径作兜底；`autoindex off`。
3. **预压缩**：`gzip -9 -k index.html` + `gzip_static on`，18MB → 8.5MB 传输、零 CPU；配 CDN 缓存 + 单 IP 限速。
4. **修存档校验**：`civ/chapter.js:11-18` 复刻 `app/engine.js:20` 的 `validateState`（labs clamp、records/quizzes 白名单），`render()` 加 try/catch 回退。改源头 chapter.js，改完重新 `python3 scripts/build.py` + `node scripts/check.mjs`。
5. **钉死依赖**：根目录建 `package.json`（esbuild 精确版本）+ 提交 lockfile + `npm ci`；three 收进根目录统一管理，删除 symlink。
6. **补 `.gitignore`**：加 `.npm-cache/`；对 `civ/`、`model/`、`index-legacy.html`、`tools/` 逐项决策，消除「未跟踪未忽略」状态。
7. **换 git 邮箱**：改用 GitHub noreply 地址；评估是否 `git filter-repo` 重写历史。
8. **记录产物哈希**：构建流程末尾输出 index.html 的 SHA-256，对外分发时附带校验值。
9. 发布前用 `git ls-files` + 上传清单复核一次最终发布内容。

---

## 附录 A：nginx 加固配置（适配本项目单文件架构）

```nginx
limit_req_zone $binary_remote_addr zone=qc_page:10m rate=5r/m;

# HTTP -> HTTPS 强制跳转
server {
    listen 80; listen [::]:80;
    server_name example.com;
    return 301 https://example.com$request_uri;
}

server {
    listen 443 ssl; listen [::]:443 ssl;
    http2 on;
    server_name example.com;

    root /var/www/qingchuan;      # 只放 dist 产物：index.html(+ index-legacy.html)
    index index.html;
    autoindex off;
    server_tokens off;

    ssl_certificate     /etc/letsencrypt/live/example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 1d;

    # 安全响应头：CSP 出口锁死（data:/blob: 供贴图管线，无 eval 故不需 unsafe-eval）
    add_header Content-Security-Policy "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' data: blob:; font-src 'self' data:; media-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header Referrer-Policy "no-referrer" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=(), fullscreen=(), xr-spatial-tracking=()" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    # 兜底屏蔽敏感路径（防整目录误传事故）
    location ~ /\.(?!well-known) { access_log off; log_not_found off; return 404; }
    location ~* /(\.git|\.env|node_modules|\.playwright-cli|source|scripts|output|docs|model|civ|app)(/|$) { return 404; }

    # 入口 HTML：限速 + 短缓存（单文件即全站版本，长了更新推不出去）
    location = /index.html {
        limit_req zone=qc_page burst=2 nodelay;
        add_header Cache-Control "public, max-age=300, s-maxage=86400, must-revalidate" always;
    }
    location = / { add_header Cache-Control "public, max-age=300, must-revalidate" always; }

    # 预压缩优先：构建机 gzip -9 -k index.html → index.html.gz，命中零 CPU
    gzip_static on;
    gzip on;                       # 动态兜底
    gzip_comp_level 6;
    gzip_min_length 1024;
    gzip_types text/html text/css application/javascript application/json image/svg+xml;
    gzip_vary on;

    client_max_body_size 10k;      # 纯静态站，无上传
    if ($request_method !~ ^(GET|HEAD)$) { return 405; }
}
```

**GitHub Pages 方案差异**：无法自定义响应头（CSP 只能用 `<meta>` 兜底，不支持 frame-ancestors/HSTS），但只发布 git 跟踪内容、`.gitignore` 生效，**天然规避 H1 的大部分风险**——若不愿自管服务器，GitHub Pages 是本项目的低风险选项。
**OSS/CDN 方案差异**：响应头在 CDN「边缘配置」里设置；务必**关闭 bucket 公开 ListObjects**，用私有 bucket + CDN 回源鉴权。

---

## 附录 B：审计方法与可信度说明

- 5 份审计均只读进行，未修改任何项目文件。
- 主审对以下关键断言做了独立复核，全部属实：根目录无 package.json/lockfile；`.gitignore` 未覆盖 `.npm-cache`/`civ`/`model`/`tools`/`index-legacy.html`（`git check-ignore` 实测）；`build_legacy.py` 未被 git 跟踪；`node_modules/three` 为绝对路径 symlink；git 提交邮箱 `jti6033@dingtalk.com`；`.git` 113.37 MiB / 89 个 unreachable blob；公开仓库 HEAD 的 `index.html` 为 218,025 B（本地新版 18MB 未推送）；`civ/chapter.js:15-16` 弱校验与 `:199` 未转义 `value="${v[k]}"` sink。
- 已知局限：esbuild 0.28.2 与 three 0.180.0 的最新 CVE 状态建议发布前到 npm advisory / GitHub Advisory Database 人工复核一次；`output/` 截图内容依据生成脚本与同批 DOM 快照交叉验证；GitHub 远程仓库当前可见性受网络限制未在线复核，按「公开仓库」前提评估。
