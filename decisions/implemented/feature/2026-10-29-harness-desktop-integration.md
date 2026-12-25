# Decision: Optional Harness desktop integration

Status: implemented

## Problem

The standalone desktop companion requires a separate launch step and does not provide a Harness-owned visibility setting. The default single-character pack also leaves the role button without an action.

## Decision

An optional package in `harness-integration` owns the desktop process, saves visibility and exposes controls through a settings section and sidebar button. The Windows installer copies the upstream desktop runtime, applies the integration overrides and installs a pinned Electron version. Runtime state remains outside the repository.

单角色鲸鱼娘使用「更换」切换表情。桌宠在本机保存选择，待机、喂食和玩耍共用这份选择。多角色包保留原角色选择器。新图集加载失败时沿用原动画。喂食、玩耍各发送一次原有互动请求，回复和成长记录仍归宿主管理。

射门期间主进程临时向两侧扩展透明窗口，角色起点保持不动。扩展期间暂停位置写入，结束、打断、重载或超时均收回球场。恢复尺寸沿用[窗口尺寸守卫](../bug-fix/2026-12-20-desktop-window-size-drift.md)的缩放目标。

取代检查：无重叠。The upstream web companion remains unchanged; this optional package adds host lifecycle ownership without replacing the upstream architecture.

## Alternatives considered

A separate desktop shortcut was initially used, but it requires an extra user action and does not provide unified Harness controls.

等待宿主动画状态切换会提前截断咀嚼和射门。桌宠用本地时间轴播放这两个动作，结束后接回宿主最新状态。持久化临时球场位置会让下次启动的桌宠偏离原位。

## Consequences

Both plugins must be enabled. The interaction artwork ships with the desktop runtime. Updating the runtime installs the new poses without changing the web companion.

验证覆盖五种表情与两种互动、重载、缺图回退、双向射门和窗口复原。Windows 高 DPI 下还需在屏幕两侧连续射门，确认透明区域保持鼠标穿透，重启后窗口位置和尺寸保持稳定。
