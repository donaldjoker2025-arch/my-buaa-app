# 北航生医工 / 医工交叉“择导”利器

![Total Visits](./public/visits-badge.svg)

> **非官方项目 | 开源公益 | 信息聚合** 面向北京航空航天大学生物与医学工程学院、医学科学与工程学院相关导师与师资信息查询的静态前端项目。项目聚焦“公开可核验”的择导辅助：优先整理学院官网、北航教师主页等公开来源，并在不引入主观排名的前提下，提供检索、方向筛选、资料完整度提示和轻量决策辅助。

[在线系统](https://donaldjoker2025-arch.github.io/my-buaa-app/)

## 项目目标

本项目不替代学院官网、当年招生目录或导师本人确认，目标是把分散的公开页面整理成一个更适合前期缩小范围的工作台：

* 先按学院、方向、关键词快速缩小候选范围
* 再按主页、邮箱、招生线索和资料完整度继续核验
* 最后回到官网和导师主页完成正式确认

## 功能概览

正式版包含七个模块，分别是导师索引、星云图谱、匹配测试、学术成果、择导实验室、培养方向、来源与反馈。

### 导师索引

* 工作台式首页，展示导师/师资记录、方向索引、公开邮箱和招生线索概况
* 支持按姓名、学院、方向分类、邮箱和关键词检索
* 每位导师提供方向标签、联系方式状态、硕导/博导标签、资料完整度和来源入口

### 匹配测试与研究方向星图（v0.2.0）

* 6 道 BMETI 科研兴趣题，支持返回上一题、重做并在本机续答。
* 根据公开方向标签提供最多 6 位建议了解的导师。相同答案和数据得到相同结果，匹配档位仅描述方向重合度。
* 星图用节点大小展示方向覆盖人数，可用方向列表、搜索或节点进入导师索引。

### 学术成果

* 从学院个人页整理论文、专利和著作线索，可按学院、年份、成果类别和关键词筛选。
* 导师详情和成果索引可互相跳转。成果条目附个人页来源，已公开的 DOI 可直接打开。
* 索引只覆盖公开主页中可辨认的条目。专利的申请、授权和有效性需要另外核实。

### 择导实验室

* 支持基于 `topicTags` 和官方方向词做兴趣画像
* 提供“只看有公开邮箱 / 优先招生线索 / 优先资料完整”等偏好开关
* 输出 `高度相关 / 可继续看 / 信息待补` 三档候选，不做绝对分数排名
* 支持最多 4 位导师横向对比，并按“可立即联系 / 建议先看主页 / 建议先补证据”分组下一步动作
* 支持本地待联系清单，便于多次访问时继续筛选

### 培养方向与来源核验

* 保留生物力学、生物医学材料、细胞与组织工程等官方方向入口
* 汇总学院官网、教师主页、招生通知等来源链接
* 提供联系导师前的核验清单和基础建议

### 社区补充

* 支持在浏览器本地暂存“待审核”的学生补充信息
* 仅 `src/communityNotes.js` 中人工审核后的条目会真正展示

## 数据来源

现行目录从[生物与医学工程学院师资目录](https://bme.buaa.edu.cn/szdw/qtjs.htm)、[医学科学与工程学院师资目录](https://ygy.buaa.edu.cn/szdw/qtjs.htm)和相应的个人主页提取。2027 年招生线索来自[博士招生资格名单](https://bme.buaa.edu.cn/info/1184/8572.htm)和[推免直博名单](https://bme.buaa.edu.cn/info/1184/8283.htm)。两个学院中同名条目保留各自来源。无法无歧义匹配的姓名会进入复核报告。历史资料通过导师索引的开关查看，默认不进入现行索引及匹配结果。

## 技术栈

* React 19
* Vite
* ESLint
* GitHub Pages

## 项目结构

```text
.
├─ src/
│  ├─ App.jsx                  # 主页面与核心交互逻辑
│  ├─ index.css                # 全局样式
│  ├─ officialDirectory.json   # 现行目录和招生线索
│  ├─ supervisorDetails.js     # 历史师资资料
│  └─ communityNotes.js        # 已审核社区补充
├─ scripts/
│  ├─ generate-supervisor-details.mjs
│  ├─ refresh-official-data.mjs
│  ├─ audit-supervisor-directions.mjs
│  ├─ supervisor-manual-overrides.js
│  └─ deploy-gh-pages.mjs
├─ public/                     # 学术成果快照及静态资源
└─ vite.config.js
```

## 本地开发

### 环境要求

* Node.js 22.22.2 或更新的 22.x（与 CI 一致）
* 使用所选 Node.js 随附的 npm

### 安装依赖

```bash
npm ci
```

### 启动开发环境

```bash
npm run dev
```

### 构建生产包

```bash
npm run build
```

### 代码检查

```bash
npm run lint
npm test
npm run audit:directions
npm run audit:official
npm audit
```

## 常用脚本

* `npm run dev`：启动本地开发服务器
* `npm run build`：构建生产版本
* `npm run preview`：本地预览构建结果
* `npm run lint`：运行 ESLint
* `npm test`：运行检索、测验、存储、访问量和本地 PostgreSQL 迁移测试
* `npm run generate:details`：重新抓取并生成 `src/supervisorDetails.js`
* `npm run audit:directions`：审查方向与导师索引的一致性
* `npm run deploy:release -- <版本号>`：手动发布一个带版本号的 GitHub Pages 归档版本
* `npm run deploy:stable`：手动更新稳定版线上入口

## 数据维护约定

### 现行师资和成果快照

使用 `npm run refresh:official -- --check` 只抓取和校验，使用 `npm run refresh:official` 生成有实际变化的候选快照。若要只记录一次无变化的核验日期，可以追加 `--record-check`。当前发布读取 `src/officialDirectory.json` 和 `public/academic-works.json`，复核报告位于 `.codex-cache/official-review.json`。旧 `generate:details` 命令只维护历史资料。

GitHub Actions 每周一北京时间 09:17 运行，也可以手动运行。数据发生变化时，工作流附上复核报告和差异，并为通过校验的候选数据开审核 PR。官网页面失败、身份校验异常或某学院的名单、方向、邮箱或某类成果覆盖率明显下降时，工作流保留现行快照。维护者应先核对差异，再合并 PR。首次推送后需确认仓库允许 GitHub Actions 创建 PR。若权限受限，运行产物仍提供报告和补丁。

招生公告换届时，先在 `src/officialSources.js` 审核并替换公告来源，然后本地试跑。姓名与学院或邮箱有冲突时，先由人工核对公告，不给相关教师自动挂招生标签。

### 社区补充审核

* 前端用户提交的信息只会保存在浏览器本地，不会自动进入仓库
* 只有人工审核后，才应将可信内容写入 `src/communityNotes.js`
* 社区补充不参与自动匹配排序，只作为补充展示信息

### 本地数据与访问统计

* 测验答案、实验室偏好、对比台、待联系名单和待审补充保存在当前浏览器。刷新后可继续使用，清除站点数据会一并移除。
* 访问图和 README 徽章按北京时间读取已有的 Supabase 访问计数。服务不可用时，导师查询仍可使用。
* 内测反馈通过 GitHub Issues 公开发布。不要在公开帖子里填写个人联系方式或其他隐私信息。

### 更新 Supabase 访问计数表

导师名单和公开资料保存在仓库中。Supabase 只保存按日聚合的访问计数。

1. 在备份或测试项目中，用 Supabase SQL Editor 运行 [supabase-setup.sql](./supabase-setup.sql)。脚本在一个事务内执行，可重复运行并保留历史记录。若发现历史计数为空或为负数，脚本会回滚，先核验数据再重试。
2. 先推送并确认 v0.2 部署到站点，再由数据库管理员在生产项目运行同一脚本。脚本会收回旧 `increment_visit(date)` 函数的公开调用权限，保留新函数。匿名和登录用户可读计数，只能通过新函数累加北京时间当天的计数。
3. 迁移后用新浏览器会话打开正式站点，展开首页统计，确认今日计数可读并能通过新函数更新。该统计会按浏览器会话尽量去重，仅供参考，不具备服务端防刷能力。

## 发布、版本管理与回退

当前发布采用“双轨”方式，既保证日常更新自动化，也保留可回退的归档版本：

* 稳定版地址：`https://donaldjoker2025-arch.github.io/my-buaa-app/`
* 历史归档地址：`https://donaldjoker2025-arch.github.io/my-buaa-app/releases/<版本号>/`

### 自动化发布规则

仓库已配置 GitHub Actions 工作流：

* `push main`：自动构建并更新稳定版站点
* `push release-* tag`：自动构建并发布一个归档版

也就是说，日常改动只需要：

```bash
git push origin main
```

稳定版网页会在 Actions 通过检查并发布后更新。确认线上导师索引、学术成果和访问统计可用，再创建归档 tag。

发布检查包含代码检查、回归测试、数据审计和浏览器回归。可在本地复现浏览器检查：

```bash
npm run build
npx playwright-core install chromium
npm run test:browser
```

如果本机已有 Microsoft Edge，可通过 `BUAA_BROWSER_CHANNEL=msedge` 运行同一流程。

### 推荐发布流程

如果某一版你希望长期保留归档，推荐这样做：

```bash
git tag release-v0.2.0
git push origin release-v0.2.0
```

推送这个 tag 后，GitHub Actions 会自动把这一版发布到：

```text
https://donaldjoker2025-arch.github.io/my-buaa-app/releases/release-v0.2.0/
```

### 手动发布作为兜底

如果 GitHub Actions 暂时不可用，仍然可以手动执行：

```bash
npm run deploy:stable
npm run deploy:release -- 2026-06-10-lab-v1
```

### 为什么这样做

* `deploy:release` 会把构建产物发布到 `gh-pages` 分支下的 `releases/<版本号>/`
* `deploy:stable` 只更新稳定版根路径，同时保留历史归档目录
* `main` 仍然只保存源码，网页展示内容通过自动构建同步到 GitHub Pages
* 出现问题时，可以切回旧 tag 或旧提交后重新 push / deploy 完成回退

### 回退建议

如果稳定版出现问题，建议按以下方式处理：

1. 定位上一个可用 tag 或提交
2. 切回对应代码状态
3. 重新推送到 `main`，或手动执行 `npm run deploy:stable`

这样可以在不删除历史归档的前提下恢复线上稳定版本。

## 维护原则

* 优先展示公开可核验信息，不补充无法直接确认的主观评价
* 不做导师“强排名”，只做信息组织和轻量决策辅助
* 同名教师、跨学院任职、兼职导师等情况必须保守处理
* 招生资格、名额、方向变化等信息以当年学院通知为准

## 💖 赞助与支持

本项目由个人开发者独立维护。如果你觉得这个项目在择导过程中帮助到了你，欢迎请作者喝杯咖啡 ☕️，这将是我持续更新的最大动力！

<div align="center">
  <img src="./public/wechat-pay.jpg" width="200" alt="微信赞助" style="margin-right: 20px;">
  <img src="./public/ali-pay.jpg" width="200" alt="支付宝赞助">
</div>

## 免责声明

学院官网页面可能迁移，同名教师、跨学院任职、兼职导师等情况也可能导致旧资料失效。页面中未由公开来源直接确认的信息不应展示，最终请始终以学院官网、北航教师个人主页和当年招生通知为准。
