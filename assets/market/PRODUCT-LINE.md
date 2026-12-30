# DSH 插件产品线视觉与命名约定

本仓库与同作者的 `dsh-multica-cli`、`dsh-mobile-plugin` 属于同一 DSH 插件产品线，遵循以下统一规则。

## 展示名与描述

- 展示名与描述只放在 `locale/zh.json`、`locale/en.json` 的 `meta.title` / `meta.description`，由 DSH 插件管理器读取；npm 包名与插件 ID 仅作技术标识，不承担界面翻译。
- 展示名采用「领域 + 能力」结构：
  - `dsh-multica-cli`：中文「Multica 智能体协作」／英文「Multica agent collaboration」
  - `dsh-control-windows`：中文「Windows 电脑操控」／英文「Windows computer control」
- 作者展示名统一为 Niko（npm 包作者字段保留账号标识 `axns6666`）。

## Logo 规范

- 主符号：用户指定的红色「∞ + V」图形，原图提取红色主体（主色 `#FE003E`），去掉棋盘格背景与右下角水印，透明底、不加字标、不重绘、不改形状。
- 母版：`assets/market/icon-mark.png`；由 `assets/market/regen-limitless.py` 统一合成 `icon-512.png`、`icon-180.png` 与 `extension/icons/icon-{16,32,48,128}.png`，禁止单独手改某一尺寸。
- 外部参考原图仅用于提取，不随包发布。
