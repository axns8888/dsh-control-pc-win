# DSH 插件产品线视觉与命名约定

本仓库与同作者的 `dsh-multica-cli`、`dsh-mobile-plugin` 属于同一 DSH 插件产品线，遵循以下统一规则。

## 展示名与描述

- 展示名与描述只放在 `locale/zh.json`、`locale/en.json` 的 `meta.title` / `meta.description`，由 DSH 插件管理器读取；npm 包名与插件 ID 仅作技术标识，不承担界面翻译。
- 展示名采用「领域 + 能力」结构，与同产品线并列：
  - `dsh-multica-cli`：中文「Multica 智能体协作」／英文「Multica agent collaboration」
  - `dsh-control-windows`：中文「Windows 电脑操控」／英文「Windows computer control」
- 作者展示名统一为 Niko（npm 包作者字段保留账号标识 `axns6666`）。

## Logo 统一规范（LIMITLESS）

- 视觉基调参考 `dsh-mobile-plugin/icon.png`：**透明底、单色黑、无圆角底板、无渐变色块**，与 AXNS / DSH 插件产品线一致，在浅色与深色插件面板上都能干净呈现。
- 主符号：实心黑色交叉细线无限符号「∞」（母版 `icon-solid.svg` 单条闭合贝塞尔路径，中央真实交叉成结点，描边宽度 4.2/90，宽圆双环比例沿用编织版；不使用网状编织，也不是两个相切圆环），透明底、无圆角底板；由 Chrome 超采样渲染后经 `regen-limitless.py` 统一生成所有尺寸。
- 字标：下方字母间距拉开的「LIMITLESS」细体字样。
- 母版与生成：`assets/market/regen-limitless.py`（2048 超采样）生成 `icon-512.png`、`icon-white-512.png`、`icon-180.png` 与 `extension/icons/icon-{16,32,48,128}.png`；16/32/48 对编织网格做加粗处理避免小尺寸糊化，128/180 保留完整编织。禁止单独手改某一尺寸造成漂移。
- 浅色/深色场景分别选用 `icon-512.png`（黑）与 `icon-white-512.png`（白），均透明底。
