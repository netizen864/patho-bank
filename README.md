# 病理学刷题（各论）

纯静态的病理学选择题刷题网站：无框架、无构建、无依赖，直接用浏览器打开或用 GitHub Pages 托管即可。

在线地址：<https://netizen864.github.io/patho-bank/>

- 题库：袁帅《病理学题库》PDF 中各论第 5–13 章的中文选择题，共 **1217 题**
- 答案：以邹怡然 + 王心怡的《病理题库答案 修正版》为准（印刷答案 + 手写蓝笔订正）

## 功能

- **顺序刷题**：按章节（5–13 章）一题一题做，记住上次位置
- **随机抽题**：可选章节范围、题数（10 / 20 / 50 / 全部）
- **即时判分**：选完立刻显示对错、正确答案和简略解析
- **背题模式**：直接展示答案与解析，左右键翻题
- **错题本**：答错自动加入，答对自动移出，也可手动移出
- **收藏夹**：按 `F` 或点星标收藏
- **笔记**：每题可写笔记（`N` 展开），"笔记汇总"页可统一查看、筛选
- **搜索**：在题干和选项中搜关键词，命中高亮
- **统计**：各章进度、正确率、最近记录
- **订正对照**：列出修正版改答案 / 标注存疑的题目
- **设置**：隐藏存疑题、自动下一题、导出 / 导入进度（JSON 备份）、重置
- 所有答题记录、收藏、笔记都存在浏览器 `localStorage`，不上传任何服务器；换设备时用"导出 / 导入"迁移

### 快捷键（刷题页）

| 按键 | 作用 |
| --- | --- |
| `1`–`5` 或 `A`–`E` | 选择对应选项 |
| `←` / `→` | 上一题 / 下一题 |
| `Enter` / 空格 | 已作答时进入下一题 |
| `F` | 收藏 / 取消收藏 |
| `N` | 展开 / 收起笔记 |

背题模式：`→` / `空格` / `Enter` / `↓` 下一题，`←` / `↑` 上一题。

## 题库口径

| 项目 | 数量 |
| --- | --- |
| 收录题目（第 5–13 章，中文题） | 1217 |
| 按修正版改答案 | 20 |
| 修正版标注「存疑」 | 7（其中 3 题同时改了答案） |
| 修正版标注「删除」未收录 | 2（第 11 章第 77、78 题） |
| 答案分布 | A 245 · B 222 · C 234 · D 268 · E 248 |

各章题数：第 5 章 160、第 6 章 160、第 7 章 160、第 8 章 160、第 9 章 160、第 10 章 90、第 11 章 80、第 12 章 87、第 13 章 160。

关于第 10 章第 56 题：修正版手写把 B 改为 A 并画了问号，本站按修正版取 A，同时标为「存疑」
（教材认为慢性粒细胞性白血病脾肿大最显著），可在设置中选择隐藏存疑题。

完整的改答案 / 存疑清单见站内「订正」页，原始手写订正记录在 `tools/build_bank.py` 的 `CORRECTIONS`。

### 关于解析

每道题都配了 1–2 句简略解析，均为 **AI 生成，仅供参考**（页面上有明确标注）。
解析只在作答后（或背题模式）显示；存疑题的解析中会注明「修正版存疑」。
`tools/validate_explanations.py` 会校验覆盖率、长度、解析中提到的选项字母与最终答案是否一致。

## 目录结构

```
index.html              入口页（所有脚本用相对路径 + hash 路由，可放任意子目录）
css/style.css           样式（移动端优先）
js/store.js             本地存储（localStorage 读写、导入导出、重置）
js/ui.js                DOM 工具（textContent 建节点，防 XSS）
js/engine.js            出题池、判分、会话
js/views.js             各页面视图与交互
js/app.js               hash 路由与页面装配
data/bank.js            题库数据（window.PATHO_DATA = …，约 590 KB）
tools/build_bank.py     从 PDF 构建 data/bank.js（含修正版订正表、合并解析）
tools/revised_key.json  修正版印刷答案（OCR 后人工核对）
tools/export_explanation_inputs.py   导出待写解析的分批题目
tools/merge_explanations.py          合并 parts/*.json → chXX.json
tools/validate_explanations.py       校验解析
tools/explanations/     解析中间产物（input/、parts/、合并后的 chXX.json）
```

## 本地运行

任选其一：

```bash
# 方式一：起一个本地静态服务器
python3 -m http.server 8000
# 然后浏览器打开 http://127.0.0.1:8000

# 方式二：直接双击 index.html（file:// 协议也能用，含 localStorage）
```

## 部署到 GitHub Pages

1. 把本目录推到 GitHub 仓库的 `main` 分支（根目录即是网站根目录）。
2. 仓库 **Settings → Pages → Build and deployment → Source** 选 *Deploy from a branch*，分支选 `main`、目录选 `/ (root)`，保存。
3. 等一两分钟，访问 `https://<你的用户名>.github.io/<仓库名>/`。

站内全部是相对路径和 hash 路由（`#/practice?ch=5`），不需要任何构建步骤；`.nojekyll` 已就位，
避免 Jekyll 处理文件。想放到用户主页仓库（`<用户名>.github.io`）同样可用。

## 重建题库（可选）

需要 Python 3 和 PyMuPDF（`pip install pymupdf`）。`build_bank.py` 顶部写死了原题库 PDF 的本机路径，换机器时改一下即可。

```bash
python3 tools/build_bank.py                 # 重新生成 data/bank.js
python3 tools/export_explanation_inputs.py  # 导出分批题目到 tools/explanations/input/
# （按批写好解析，放进 tools/explanations/parts/chXX_bN.json）
python3 tools/merge_explanations.py         # 合并到 tools/explanations/chXX.json
python3 tools/validate_explanations.py      # 校验解析
python3 tools/build_bank.py                 # 再次构建，把解析合进 data/bank.js
```

## 声明

题库与答案整理自网络流传的复习资料，仅供个人学习复习使用；AI 解析可能存在错误，请以教材和老师课件为准。
