# 项目权威协作文档（二开插件品牌重塑与独立发布）

新会话**必须先读本文档**和权威 Timeline 树，再执行任何改名、提交、推送或发版操作。本文是本项目唯一的进度、计划与禁区权威来源。

> 状态说明：主线 Timeline 树 `tree-405c7ef453b1e898` 因会话中期工具不可用，节点状态停留在裁决阶段；**实际进度一律以本文档第五节为准**。

> 操作偏好：文件与命令操作尽量使用 PowerShell 7（`pwsh.exe`）与绝对路径，并合并为尽量少的步骤；本项目文档的最新描述必须符合二开后的实际版本与口径，上游源项目内容可保留但须标明为历史，当前权威口径以本文档为准。仅 `scripts/build-native.ps1` 重建 .NET Framework 原生组件时例外，仍需系统 Windows PowerShell 5.1（预编译动态库已入库，常规发布无需重建）。

## 一、权威标识与当前状态

| 项目 | 值 |
| --- | --- |
| 主线权威 Timeline | `tree-405c7ef453b1e898`（二开插件品牌重塑与独立发布） |
| 已完结 Timeline | `tree-8bd1d88c4e314e65`（双仓库与分支约定初始化） |
| 当前开发主线 | `tc-1.0`（上游基线 `base-1.0` 跟踪 `github/main`；历史分支 `main` 跟踪 `gitee/main`） |
| 基线提交与标签 | `a40e1f0`；本地无标签；上游最新标签 `v0.7.3` |
| 当前二开提交 | `tc-1.0` 的 HEAD（品牌重塑 + 自有扩展身份 + 发布脚本 + 文档口径），已同步推送 GitHub 与 Gitee；`main` 与 `base-1.0` 仍在 `a40e1f0` |
| 上游派生来源 | `Yu-tao-Li/dsh-computer-use-win` |
| 最终仓库名与包名 | `dsh-control-windows`（本地目录仍为 `D:\Coding\Axns6666\dsh-control-pc-win`） |
| 本地远端现状 | `github` → `https://github.com/axns8888/dsh-control-windows.git`；`gitee` → `https://gitee.com/axns6666/dsh-control-windows.git`（用户已改名，本地地址已同步并 fetch 验证通过） |

**工作区状态**：干净；视口能力、品牌重塑与自有扩展身份均已提交并推送在 `tc-1.0`。

**扩展私钥位置**：`C:\Users\nikos\.dsh\dsh-control-windows-extension-private.pem`（仓库外保存，勿提交；用于在保持同一扩展标识的前提下后续更新）。

**本轮功能与 ACL 状态**：`0.1.0` 已在官方 npm 发布（`latest=0.1.0`）。随后新增两项二开能力：配置界面「默认打开尺寸」（`browserViewportDefaultEnabled/Width/Height`，默认关闭）与浏览器扩展精确 HTTP(S) 站点授权（支持 `http`、`localhost`、`127.0.0.1`、`192.168.*` 与内网域名），相关测试与 `check:pack` 通过；已按 `dsh-multica-cli` 产品线约定完成 `0.1.1` 展示名（「Windows 电脑操控 / Windows computer control」）、`locale/*.json` 描述、统一 LIMITLESS 产品线图标（参考 `dsh-mobile-plugin/icon.png` 的透明底单色风格，实心黑色无限符号「∞」与 LIMITLESS 字标）与 CHANGELOG，升至 `0.1.1` 并已发布；随后按用户指定图片替换为红色「∞ + V」图标并升至 `0.1.2` 已发布；`0.1.3` 补上包根 `icon.png`（`icon` 字段与 `./icon` 导出）供 DSH 插件管理器显示新图标，并在 DSH 内置设置页（`client/src/main.js`）补齐「目标视口能力（设备级）」与「默认打开尺寸/宽度/高度」；`0.1.4` 在该分组集成 DevFlow 风格 8 个常用尺寸比例图例（点击即设为默认打开尺寸）；`0.1.5` 配套浏览器扩展 `0.2.2` 在「受信精确站点」增加「添加当前页面」按钮并对齐精确 HTTP(S) 校验；`0.1.6` 配套扩展 `0.2.3` 新增第四档全局「完全信任」（所有站点免二次确认，含密码提交、删除、跨站跳转）与「永久授信」（全部受信站点可选），已发布；`0.1.7` 修复扩展重载后已有标签页在浏览器通道中的发现与标识漂移恢复，已发布；`0.1.8` 配套扩展 `0.2.4` 修复窄侧栏顶栏标题与连接状态被挤压截断的问题；`0.1.9` 区分用户浏览器共享窗口与独立虚拟窗口的默认视口处理，共享窗口返回 `shared_window_preserved` 并保留原窗口尺寸与管理员标签，独立窗口保持 `applied_verified` 严格契约，已通过真实 Edge 扩展实机验收并由人工登录发布到 npm；随后补齐 CI 历史债务（20/20 作业全绿）、安装器最低运行时版本 `0.1.0` 与扩展更新弹窗对 `0.2.4` 的兼容，`0.1.10` 已按 `scripts/release.ps1` 人工登录发布到 npm `latest`，官方源与镜像源均已收敛，正式包双路径真实浏览器用例与 `viewport.cjs verify` 通过，CI 20/20 全绿。配套浏览器扩展现为 `0.2.4`（Chrome / Edge 标识 `lmggmipojkcogaflkojmpciaacecdkfh`、Firefox `dsh-control-windows@local`，仅本地开发者模式加载，不上架商店）。ACL 只读核对：`C:\Users\nikos\.dsh\dsh-control-windows` 所有者为当前用户，四条规则全部继承自父目录，其中 `CodexSandboxUsers:(I)(OI)(CI)(RX)` 触发 `[DSHCW-ACL]` 阻止注册 `com.dsh.control_windows`；**已按原插件内置方式执行**：`scripts/init-extension-storage.ps1 -Mode ResetExisting -ConfirmExplicit -Root 'C:\Users\nikos\.dsh\dsh-control-windows'`，执行后该目录仅保留 `SYSTEM`、`Administrators`、`nikos` 的 `(OI)(CI)(F)`，已移除继承的 `CodexSandboxUsers`；父目录 `.dsh` 与 AppData 未改动。

## 二、目标与范围

把上游插件彻底改写为**全新独立品牌插件**，原插件由用户卸载；只维护自己的二开仓库，通过自有 GitHub 仓库的动作流程发布到 npm，Gitee 作为国内镜像与改写版本托管。

旧标识规模（改名前的全仓统计，用于评估工作量）：`wincu/WCU_/wcu-` 约 14928 处 / 420 文件；`dsh-computer-use-win` 约 1068 处 / 123 文件；`windows_computer_use_` 约 1008 处 / 188 文件；`cuwin/CUWin` 约 343 处 / 62 文件；`windows-computer-use` 约 140 处 / 41 文件；`com.dsh.computer_use` 约 69 处 / 28 文件。

## 三、命名映射表（裁决后填写，填写前不得批量替换）

| 旧标识 | 新标识 | 状态 |
| --- | --- | --- |
| 中文品牌名与英文标识 | 英文标识 `dsh-control-windows`；中文描述统一用「电脑操控」，不另造品牌词 | 已裁决 |
| npm 包名与 `package.json` 名称 | `dsh-control-windows`，首版 `0.1.0`，作者 `axns6666` | 已裁决 |
| DSH 适配器标识 `mcp-dsh-computer-use-win` | `mcp-dsh-control-windows` | 已裁决 |
| 长形式标识（目录、路由、包、MCP 服务名） | `dsh-computer-use-win` → `dsh-control-windows`；`windows_computer_use_` → `dsh_control_windows_` | 已裁决 |
| 短形式标识（斜杠命令、命令行、环境变量、配置键） | `wincu` → `dshcw`、`WCU_` → `DSHCW_`、`wcu-` → `dshcw-`；`mcp__wincu__` → `mcp__dshcw__`、`/wincu` → `/dshcw` | 已裁决，`dshcw` 为 `dsh-control-windows` 首字母短派生 |
| 界面显示名 `CUWin` / `cuwin` | `dsh-control-windows`（中文界面「电脑操控插件」） | 已裁决 |
| 数据目录 `dsh-computer-use-win/experience`、`.../test-cases` | `dsh-control-windows/experience`、`dsh-control-windows/test-cases`（不留兼容） | 已裁决 |
| HTTP 路由前缀 `/dsh-computer-use-win/api/` | `/dsh-control-windows/api/` | 已裁决 |
| 原生消息宿主与 `com.dsh.computer_use` | `com.dsh.control_windows.dshcw` 与 `com.dsh.control_windows`（全部重建，白名单按自有扩展标识生成） | 已完成 |
| 浏览器扩展身份 | 自有 RSA 密钥生成的新标识 `lmggmipojkcogaflkojmpciaacecdkfh`（Chrome / Edge）、`dsh-control-windows@local`（Firefox）；不沿用上游商店标识，不上架商店，仅开发者模式本地加载 | 已裁决 |
| 上游历史 Issue/PR 链接与致谢、许可证声明 | **保留原链接与署名**，不改写历史事实 | 固定 |
| 本地远端地址 | 已同步为 `dsh-control-windows` 两条地址 | 已完成 |
| 工作区视口改动 | 纳入二开首个提交 | 已裁决 |

## 四、多级工作分解结构

### 一级阶段 P0：裁决与基线冻结
- **W0.1 集中裁决开放项**
  - D0.1.1 裁决新品牌名与 npm 包名【阻塞，人工】
  - D0.1.2 裁决替换深度与兼容边界【阻塞，人工】
  - D0.1.3 裁决版本起点【阻塞，人工】
  - D0.1.4 裁决未提交二开改动处置【阻塞，人工】
  - D0.1.5 裁决新远端地址【阻塞，人工】
  - D0.1.6 裁决浏览器商店与原生宿主【阻塞，人工】
- **W0.2 冻结基线并建立命名映射表**（依赖 W0.1）
  - T0.2.1 编写命名映射与禁改清单
  - T0.2.2 更新权威文档与本地远端

### 一级阶段 P1：身份与包元数据重塑
- **W1.1 包与发布配置**
  - T1.1.1 改写包清单与锁文件
  - T1.1.2 改写插件补丁标识
  - T1.1.3 适配持续集成与发布工作流
  - T1.1.4 改写发布清单与收录样例
- **W1.2 命名常量与路径定义**
  - T1.2.1 建立统一标识常量模块
  - T1.2.2 确定数据目录与接口前缀

### 一级阶段 P2：代码全量替换
- **W2.1 核心后端与工具定义**
  - T2.1.1 替换工具名与目录常量
  - T2.1.2 替换配置键与设置页接口
  - T2.1.3 替换存储路径与经验索引
  - T2.1.4 替换提示词与本地化文案
- **W2.2 客户端、扩展与原生组件**
  - T2.2.1 替换独立客户端与设置页
  - T2.2.2 核对并替换浏览器扩展
  - T2.2.3 核对原生消息宿主与清单

### 一级阶段 P3：测试与文档重塑
- **W3.1 测试夹具与契约断言**
  - T3.1.1 替换测试中的旧标识
  - T3.1.2 适配端到端与 CI 分组
- **W3.2 公开文档与发布材料**
  - T3.2.1 替换中英文文档
  - T3.2.2 更新链接与截图清单

### 一级阶段 P4：验证与首次独立发布
- **W4.1 静态与实装验证**
  - T4.1.1 残留扫描与一致性检查
  - T4.1.2 运行构建与契约回归
  - T4.1.3 隔离 DSH 配置实装验收
- **W4.2 npm 发布与双仓同步**
  - T4.2.1 配置新包可信发布
  - T4.2.2 打标并验证线上包
  - T4.2.3 同步 Gitee 并更新权威记录

## 五、已做 / 未做 / 要做 / 禁区

- **已做**：双远端与 `base-1.0` / `tc-1.0` 分支初始化；规模盘点与多级工作分解结构建立；六项命名裁决与仓库名确认；映射表落地。
- **已做（P0～P3）**：全仓改名最终定案为 `dsh-control-windows` / `dshcw`，完成四轮替换（446 + 48 + 54 + 460 个文件）、6 个物理文件重命名；包身份与版本为 `dsh-control-windows@0.1.0`、适配器 `mcp-dsh-control-windows`、工具前缀 `dsh_control_windows_*`、斜杠命令 `/dshcw`、环境变量 `DSHCW_*`、原生宿主 `com.dsh.control_windows*`；客户端与原生组件已重建，工具上下文统计已刷新。
- **验证结果**：`check:pack`、`selftest`、`mcp-test`、`profile-resolution` 与 12 项品牌相关契约测试全部通过（`ui-copy`、`diagnostics`、`browser-policy`、`browser-firefox-extension`、`catalog-contract`、`settings-schema`、`settings-matrix`、`data-dirs-contract`、`data-paths`、`source-encoding`、`protocol-validation`、`schema-compatibility`）；完整套件剩余失败均为环境问题（Electron 二进制下载中断、Node 26 权限模型变化、私有测试站不可用），非改名引起。
- **已提交（本次追加）**：扩展身份改为自有密钥与本地安装方案，标识 `lmggmipojkcogaflkojmpciaacecdkfh`（Chrome / Edge）与 `dsh-control-windows@local`（Firefox），商店上架全部关闭，白名单、文档与测试已同步，打包与 10 项扩展/契约测试通过。
- **已推送**：`tc-1.0` 已同步推送 GitHub 与 Gitee。已复用参考项目 `D:\Coding\Axns8888\my-dsh-plugin\dsh-multica-cli\scripts\release.ps1` 的安全流程，适配为本项目单一发行入口 `scripts/release.ps1`（`scripts/publish-npm.ps1` 为兼容转交入口）；27 篇项目文档已统一加上二开版最新口径横幅并修正当前安装说明，上游内容明确标为历史。
- **未做（P4）**：隔离 DSH 配置实装验收；npm 可信发布配置、打标与发布尚未执行；不上架浏览器商店，官网沿用上游历史链接仅作参考。
- **要做**：用户运行 `pwsh.exe -NoProfile -ExecutionPolicy Bypass -File 'D:\Coding\Axns6666\dsh-control-pc-win\scripts\release.ps1'` 完成首版发布 → 浏览器二次验证并配置 npm 可信发布 → 实装验收与浏览器扩展本地加载联调 → 回填本文件状态。
- **禁区**：
  1. 裁决未确认前，不得执行全仓批量替换，不得推送或打标。
  2. 不得在 `base-1.0` 上做业务改写，不得向 `github` 强推，不得改写 `gitee` 历史。
  3. 不得沿用上游商店扩展标识或私钥；不得抹除上游致谢与许可证声明；本地安装不依赖商店上架。
  4. npm 包名不得沿用 `dsh-computer-use-win`（上游占用）或已废弃的 `dsh-control-pc-win`。
  5. 用户未明确授权前不得执行 `npm publish` 或推送发版标签。
