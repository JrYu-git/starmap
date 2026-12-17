# 星图并行开发

先在本机集成目录执行 `python3 team/flow.py status`。这里记录三个工作区的实际路径、分支和任务。领任务前检查工作台编号、涉及的接口和复验条件。一个任务使用一个独立分支，集成后的共同版本只发一次。

## 本机的三个目录

|用途|工作区|待命分支|
|---|---|---|
|集成、审阅、候选|~/.codex/worktrees/starmap-integration/starmap|team/integration|
|Codex|~/.codex/worktrees/starmap-codex/starmap|team/codex|
|DS|~/.codex/worktrees/starmap-ds/starmap|team/ds|

两个开发者使用独立目录，禁止在对方的目录直接编辑、切换或清理。用集成目录里的工具发起操作，它会在相应的工作区创建任务分支。每个目录同时只领取一项，其他任务可以继续排队。同一功能和数据结构有依赖时先约定读写字段和合并顺序。

本次协作基于远端 main 的 9ec05b2。本机另一条 main 为 49b10fe，两处同名游戏标签的提交不同。游戏与随舰源文件已核对相同，部分旧演示和协作文件有差异。保留原分支和同名标签。选择基线时使用提交号。不要把旧 main 整条并进新分支，不做强推或同名标签覆盖。

## DS 或 Codex 领取一项

以下以 6 号任务为命令示例。仅在已决定处理这一项时执行。每次用自己的任务编号和实际证据。

```sh
cd "$HOME/.codex/worktrees/starmap-integration/starmap"
python3 team/flow.py status
python3 team/flow.py start 6 ds
cd "$HOME/.codex/worktrees/starmap-ds/starmap"
git status -sb
```

确认分支为 task/ds-6 后才编辑。Codex 同理，将 ds 换成 codex。自定义任务追加 `--title "标题"`。1 至 30 沿用原始体检编号，9001 和 9002 为初始工具建设记录。新的并行任务从同一工作台分配唯一编号。保留原程序接口，不自行改版本、打发布标签或推送 main。随舰资源按 HANDOFF.md 从源文件刷新至新文件，审阅后再集成。

先复现问题，再修复。只暂存本任务的文件。提交前 `git diff --cached --check`，执行 `python3 team/check.py`，验证对应任务。有意改变历史时附上新旧结果和设计理由。以 `[#6] 简述改动` 格式提交。完成后回集成目录，执行如下命令，替换示例文字。

```sh
python3 team/flow.py ready 6 --proof "复测输入、实际结果、影响和未测范围"
```

同一任务补交后重新执行 ready。工作区必须干净。需让出目录时先完成本地提交，再用 `park 6` 暂存。`resume 6` 会恢复原分支。任务分支仍保留。共享记录用文件锁串行更新，跨目录重复领取会被拒绝。

## 集成人合并与验收

1. 核对两个任务的送验提交号与依赖。示例为 `python3 team/flow.py candidate 5 6`。可只选一项。命令按列出的顺序用 Git 三方合并，先验证候选的独立 network.html。出现冲突、运行错误或校验失败时，集成分支和两个开发目录保持原样。需解决冲突时在任务分支整合依赖、人工审阅、重新提交和送验。不能直接在正式入口覆盖整份 HTML。
2. 默认对比当前集成基线的八个校验码。历史有意变化时，先审阅新旧校验码，确认规则获准后才重跑并加 `--reason "变更依据"`。该参数只允许历史差异，回放与领地自检仍须通过。
3. 用 `git diff team/integration candidate/提交号` 查阅最终差异。可用 `git show candidate/提交号:network.html > "$(mktemp -d)/candidate.html"` 提取预览。游戏改动还需按任务条件在候选上复测，自动自检不能覆盖逻辑冲突。随舰变更另跑 HANDOFF.md 中的 check-flight。
4. 确认后执行 `python3 team/flow.py accept 候选的12位提交号`。命令复核送验版本、工作区和集成起点，只允许快进 team/integration，保留任务分支和候选分支。待命工作区返回空闲。已集成和已发布分开记录。

## 工作台数据与恢复

原始 30 项保留在离线页面。浏览器中的个人笔记和决策仍靠原 JSON 备份。团队认领、送验、候选及集成凭据存在同一个 Git 公用目录的 `starmap-team/board.json`。用 `git rev-parse --path-format=absolute --git-common-dir` 定位。不要提交这份本机数据，里面含目录和个人填写的文字。备份时保留工作台 JSON、共享记录和 Git 分支。只向可信同事提供脱敏后的交接信息。

工作台从旁边的 starmap-team.js 读取只读快照。每次流程命令更新快照，原生 Git 操作后用 status 刷新，再到页面读取。页面提供领取、送验、候选和验收命令。由本机开发者执行，网页不能直接写入 Git。迁移前请保留相邻文件及原路径。快照写入失败时先检查共享记录和 Git 实际分支，恢复路径后用 status 重新生成。不要重复初始化。

重新部署时从同一已确认的提交准备三个独立工作区和待命分支，使用 Git 2.38 以上、Python 3.9 以上、macOS 或 Linux 与 Chrome。依赖 POSIX 文件锁。需要时用 STARMAP_CHROME 指定浏览器可执行文件。用 `python3 team/flow.py init --integration 集成目录 --codex 开发目录一 --ds 开发目录二 --desk 工作台HTML路径` 初始化一次。仅限同一台机器上共享 Git 公用目录的工作区。

## 远端与发布

本机队列不连接 GitHub。远端协作使用每个任务自己的远端分支、PR 和独立审阅，先确认远端起点。仓库附带 PR 模板与检查工作流，在实际上传并启用 Actions 后才会运行。没有配置远端保护规则。多机之间的本地队列不会自动互通。

正式发布需单独授权。先核对最新 origin/main，将已审阅候选通过 PR 集成，集中维护版本号、变更记录和唯一新标签。同批次任务共享一个版本。需要回退时在独立任务上做反向提交，重新走候选验收，保留旧提交和历史标签。
