# Decision: Windows 高 DPI 下桌宠窗口尺寸漂移——移动/改大小改用显式 setBounds

Status: implemented

## Problem

Electron 的透明无框桌宠窗口在 Windows 高 DPI 下反复调用 `win.setPosition()` 会累积放大实际外框。
2026-12-04 在本机 Electron 45.6.1、125% 缩放下实测：窗口从 `240×260` 一路涨到 `1332×908`；
2026-12-20 用 Electron 45.1.0、强制 125% 缩放的隐藏窗口探针复现：初始 `240×262`，同坐标
`setPosition` 20 次后 `240×264`，递增 `setPosition` 20 次后 `260×284`；同样 20 次
`setBounds({x,y,width:240,height:260})` 保持 `240×260`。

宠物画布始终是固定的 `110` CSS px（按 zoom 放大），在放大后的透明窗口里居中，所以用户看到
“宠物看起来小、实际透明框占了半个屏幕甚至更大”。现有代码的两处路径都有这个问题：

1. `harness-integration/runtime-overrides/lib/render/window.mjs` 的 `wg:drag-window` 用
   `win.setPosition()`，且夹取范围取自 `getSize()`——窗口被撑大后可用移动范围反而缩小。
2. `harness-integration/desktop-entry.mjs` 的复位、恢复位置、改变大小和 `window.mjs` 的
   `createWindow` 仍依赖 `setPosition()`/`setSize()`；`createWindow` 创建 `150×150`，
   与导出的 `WINDOW_W=240`、`WINDOW_H=260` 和“与 integration-entry 的 240×260 保持一致”
   注释不符。基础 Electron 外壳 `desktop/lib/render/window.mjs` 也只有 `setPosition`。

## Decision

- 新增纯函数模块 `desktop/lib/render/bounds.mjs`：
  - `windowTargetSize(zoom, base)`：基准宽高 × zoom 后向上取整（基础壳 `150×150`，集成运行时
    `240×260`；`size=140` 时 `zoom=140/110` → `306×331`）。
  - `sizeMismatch(actual, target, tolerance=2)`：实际尺寸偏离目标 >2 DIP 才校正。
  - `dragBounds(position, target, delta, {workArea, marginX})`：返回**始终带目标宽高**的 bounds；
    集成运行时保留水平透明边距贴边（`marginX`），垂直整窗留在工作区。
- `harness-integration/runtime-overrides/lib/render/window.mjs`：
  - `createWindow` 直接使用 `WINDOW_W × WINDOW_H`（`240×260`）。
  - `wg:drag-window` 每次先用 `windowTargetSize(zoom)` 校正漂移（`setBounds` 显式宽高），再以
    `dragBounds` 的结果 `setBounds` 移动；不再调用 `setPosition`/`setSize`。
- `harness-integration/desktop-entry.mjs`：复位、恢复 `position.json`、改变 `size`（以旧窗口中心
  为锚点）全部改用目标尺寸的 `setBounds`，并经 `dragBounds` 夹回工作区；不再调用
  `setPosition`/`setSize`。
- 基础 `desktop/lib/render/window.mjs` 的拖动同样改为 `setBounds` + 目标尺寸校正
  （基准 `150×150`，按 zoom 缩放）。
- 测试 `tests/harness-window-bounds.test.mjs`：8 项，覆盖目标尺寸/夹取/漂移检测的纯函数，以及
  三处运行时代码的静态不变量（禁止 `setPosition`/`setSize` 移动窗口、必须有 `setBounds` 与
  `windowTargetSize`/`sizeMismatch`）。先红后绿：新增测试在实现前因模块不存在失败，实现后 8/8 通过。
- 取代检查：无重叠。既有 `decisions/implemented/bug-fix/2026-08-08-client-half-interaction-fixes.md`
  与拖拽终止记录处理的是页面内指针捕获/窗口拖动锁，不涉及窗口外框尺寸漂移。

## Alternatives considered

**只改 `createWindow` 的宽高常量。** 能修正初始 `150×150` 与 `240×260` 不一致，但拖动/复位仍用
`setPosition`，漂移会回来；探针已证明 `setBounds` 显式宽高才稳定。

**只升级 Electron 版本。** 45.6.1 与 45.1.0 都复现了同类漂移；不能依赖升级解决，且用户机器上的
Electron 版本由套件固定。

**只把窗口缩得更小/允许透明区点击穿透。** 改变的是可见尺寸或命中测试，外框仍会漂移；现有
`ignoreMouseEvents` 只处理点击穿透，不修窗口 bounds。

**在每个透明窗口上加持久定时器持续纠正。** 增加后台开销和时序复杂度；每次拖动/改大小/复位本身
就带着目标尺寸，直接 `setBounds` 即可阻断累积，不需要新轮询。

## Consequences

- Windows 高 DPI 下拖动、游走、复位和改大小不再让透明外框越变越大；实际外框按公式等于
  `ceil(240×size/110) × ceil(260×size/110)` DIP（基础壳为 `150×150 × zoom`）。
- 桌宠窗口仍按设计比宠物本体大（上方菜单/气泡、下方状态卡的透明边距）。在高缩放的小分辨率屏幕上
  默认 `size=140` 本来就占很大比例，用户可把 `size` 调到 `110` 或把系统缩放调回 100%；这与
  漂移 bug 是两回事。
- 漂移公差为 2 DIP：轻微取整抖动不会触发重复 `setBounds`，超过才校正；不新增定时器、不改变
  拖拽/贴边/游走交互语义。
- 已安装的旧 companion 不会自动获得修复；重新运行 `node harness-integration/install-runtime.mjs`
  或套件更新后生效。需要一台高 DPI Windows 机器做最终目视验收（拖拽/游走/贴边/复位各一次）。
