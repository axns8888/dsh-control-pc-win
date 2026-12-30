# DSH 插件产品线视觉与命名约定

本仓库与同作者的 `dsh-multica-cli` 属于同一 DSH 插件产品线，遵循以下统一规则。

## 展示名与描述

- 展示名与描述只放在 `locale/zh.json`、`locale/en.json` 的 `meta.title` / `meta.description`，由 DSH 插件管理器读取；npm 包名与插件 ID 仅作技术标识，不承担界面翻译。
- 展示名采用「领域 + 能力」结构，与同产品线并列：
  - `dsh-multica-cli`：中文「Multica 智能体协作」／英文「Multica agent collaboration」
  - `dsh-control-windows`：中文「Windows 电脑操控」／英文「Windows computer control」
- 作者展示名统一为 Niko（npm 包作者字段保留账号标识 `axns6666`）。

## Logo 统一规范

- 母版：`assets/market/icon.svg`（90×90 视图，圆角矩形 `rx=20`）。
- 底色：DSH 蓝渐变 `#5a8cf5 → #2b55c4`，与 DSH 桌面端一致。
- 主体：白色显示器轮廓 + 白色指针（桌面/浏览器操控语义），描边 `#173f94`。
- 产品线标记：底部深蓝胶囊 `#173f94` + 白色「DSH」字样，表明同属 DSH 插件系列；同产品线其他插件可沿用同一胶囊与底色，仅替换中央主体图形。
- 衍生尺寸：`assets/market/icon-180.png`（插件市场/卡片）、`extension/icons/icon-{16,32,48,128}.png`（浏览器扩展），均由 `node assets/market/render-icon.mjs` 从母版渲染，禁止单独手改某一尺寸造成漂移。
