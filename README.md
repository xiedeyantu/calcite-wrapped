# Calcite Wrapped 2026

Apache Calcite 贡献者年度回顾。英文界面，支持按 GitHub 用户名检索、切换月度图例、展开完整审阅排行、查看成就规则、复制链接和导出 1440 × 2560 PNG。

![从 GitHub Actions 到浏览器的静态发布架构](docs/architecture.svg)

[查看架构图 SVG 源码](docs/architecture.svg)

## 本地预览

使用 Node.js 22 或更高版本。构建脚本只用 Node 内置模块，浏览器依赖已随项目提供。

```sh
node --test test/*.test.mjs
node scripts/build.mjs
```

直接打开 [dist/index.html](dist/index.html)。未抓取数据时会展示六位虚构贡献者并标记 Demo data。试用 `alexchen` 的完整年报和 `kaiwan` 的纯审阅年报。示例 PR 仅供演示。

网页经 HTTP 或 HTTPS 提供时，二维码与分享链接都使用实际站点路径和 `?user=用户名`。本地文件链接只在本机有效。为避免将本机目录写进海报，直接打开 HTML 时示例二维码指向项目主页，真实数据的二维码指向贡献者的 GitHub PR 列表。

## 抓取正式数据

向进程提供有权读取公开仓库的 `GH_TOKEN` 或 `GITHUB_TOKEN`。已经登录 GitHub CLI 时，可以运行下面的命令。

```sh
GH_TOKEN="$(gh auth token)" node scripts/collect.mjs
node scripts/build.mjs --production
```

抓取成功后会原子替换 `public/data/2026.json`。文件按 GitHub 登录名索引，包含月份数组、主要审阅者、成就 ID 和首个合入 PR。正式构建把数据嵌入 HTML，还会提供 `dist/data/2026.json`。令牌、评论原文和提交详情不会写入网页。正式头像来自 GitHub 头像服务，加载失败时显示晶体图标。

## GitHub Pages

1. 在目标仓库的 Settings → Pages → Build and deployment 中选择 GitHub Actions。参见 [GitHub 的自定义 Pages 工作流说明](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。
2. 仓库默认分支使用 main。[工作流](.github/workflows/pages.yml)支持 main 更新、手动运行和每周一 03:17 UTC 自动运行。若仓库令牌没有跨仓库读取权限，可在 Actions secrets 中配置只读的 `CALCITE_TOKEN`。
3. 在 Actions 查看部署任务输出的 Pages 地址。切换用户时仅更新查询参数，子目录部署无需设置域名。抓取或测试失败时工作流会停止，避免以演示数据覆盖已发布版本。

## 统计口径

- 使用 UTC 自然年。仅使用 `apache/calcite` 在 2026 年合入的 PR，未合入以及关闭但未标记为 merged 的 PR 不在范围内。搜索结果超过 [GitHub 单次搜索的 1,000 条上限](https://docs.github.com/en/graphql/reference/search#search) 时按日期二分。文件、评论、标签、审阅和提交各自补齐分页。
- 合入量、增删行数和首个 PR 按合入日期统计。Contributor since 使用仓库全部历史中最早的合入年份。没有合入记录的审阅者显示 PR reviewer。
- 审阅活动包含正式 review、合入操作和有明确批准或修改建议的评论。评论用英文关键词启发式识别，可能漏算或误判。排除机器人、作者本人和合入后的活动。同一人对同一 PR 最多计一次，按其当年首次有效活动归月。只审阅未在当年合入的 PR 不计入本报告。
- 审阅排行显示该作者当年合入的 PR 在合入前的参与者，包含跨年的历史审阅，非正式批准名单。活跃月份取当年合入月份和有效审阅月份的并集。
- First Brick 需要至少一次合入。JIRA Hunter 需要标题包含标准 `[CALCITE-数字]`。Optimizer Wizard 对应 `core/src/main/java/org/apache/calcite/rel/rules/`，SQL Parser Master 对应 `core/src/main/codegen/` 或 `babel/`。
- Bug Squasher 检查 GitHub bug 标签和标题对应的 JIRA 类型。JIRA 不可用时记录警告并对余下问题仅使用标签。Night Owl 需要本人在当年合入的 PR 中于 UTC 00:00 至 05:00 前署名提交。第七枚 Code Guardian 需要审阅至少 10 个不同的 PR。

## 素材与依赖

像素山景、徽章和示例头像位于 `public/art`。图标选自 Lucide 0.544.0。`public/vendor` 包含 Inter、Jersey 10、qrcode-generator 1.4.4、html-to-image 1.11.13 及其许可文件。构建时许可随站点发布到 `dist/licenses`。
