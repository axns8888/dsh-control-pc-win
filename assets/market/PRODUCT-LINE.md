# DSH 插件产品线视觉与命名约定

本仓库与同作者的 `dsh-multica-cli` 属于同一 DSH 插件产品线，遵循以下统一规则。

## 展示名与描述

- 展示名与描述只放在 `locale/zh.json`、`locale/en.json` 的 `meta.title` / `meta.description`，由 DSH 插件管理器读取；npm 包名与插件 ID 仅作技术标识，不承担界面翻译。
- 展示名采用「领域 + 能力」结构，与同产品线并列：
  - `dsh-multica-cli`：中文「Multica 智能体协作」／英文「Multica agent collaboration」
  - `dsh-control-windows`：中文「Windows 电脑操控」／英文「Windows computer control」
- 作者展示名统一为 Niko（npm 包作者字段保留账号标识 `axns6666`）。

## Logo 统一规范（LIMITLESS 产品线）

- 展示名沿用「领域 + 能力」结构（如「Windows 电脑操控 / Windows computer control」），与「Multica 智能体协作」并列；产品线视觉品牌为 **LIMITLESS**。
- 母版：`assets/market/icon.svg`（完整版，90×90 视图，圆角矩形 `rx=20`）与 `assets/market/icon-small.svg`（16/32/48 小尺寸简化版）。
- 底色：深炭灰渐变 `#3b3b42 → #151518` + 中心柔光，参考用户提供的 LIMITLESS 视觉稿。
- 主体：白色无限编织双环（两条 28 股弧线交织，`#eef0f4`、透明度 `.72`），下方字母间距 `2.4` 的「LIMITLESS」字标。
- 小尺寸规则：16/32/48 使用简化粗线双环，避免细密编织糊成一团；128 与 180 使用完整母版。
- 衍生尺寸：`assets/market/icon-180.png`（插件市场/卡片）、`extension/icons/icon-{16,32,48,128}.png`（浏览器扩展），均由 `node assets/market/render-icon.mjs` 从母版渲染，母版由 `node assets/market/generate-icon.mjs` 生成，禁止单独手改某一尺寸造成漂移。
