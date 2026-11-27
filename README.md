# 3D 教师工作台生成器

一个能把班级数据变成 **可交互 3D 教室工作台** 的 WorkBuddy 技能。

> 内部含一间 3D 教室、49 个座位上的学生、讲台教师；配五种课堂模式、七个功能入口（随机点名 / 考勤点评 / 档案抽屉 / 成绩分析 / 课堂模式 / 座位表 / 数据看板）和双侧信息面板。
> 纯 Three.js、依赖内置离线、无 CDN、单文件双击可用。

> 📦 本分享版已脱敏：示例中的学校名、班级、教师与学生姓名均为虚构占位，请替换成你自己的数据。

## 🖼️ DEMO

![3D 教师工作台演示](assets/demo.png)

> 上图为脱敏演示版（示例中学 · 七年级3班 · 同学01~49）。
> 想直接体验？[下载单文件演示成品](assets/3D教师工作台-演示成品.html)，双击即可在 Chrome / Edge 打开，无需安装。

---

## 一、安装（30 秒）

### 方式 A：解压到用户技能目录（推荐）
1. 把本压缩包解压。
2. 将解压出的 `3d-teacher-workbench` **整个文件夹**放到：

   | 系统 | 路径 |
   |---|---|
   | Windows | `C:\Users\你的用户名\.workbuddy\skills\` |
   | macOS / Linux | `~/.workbuddy/skills/` |

3. 重启 WorkBuddy，或直接在对话里说一句「做个 3D 教师工作台」，技能会自动加载。

最终目录结构应是：
```
~/.workbuddy/skills/3d-teacher-workbench/
├─ SKILL.md
├─ README.md
├─ scripts/  templates/  references/  vendor/
```

### 方式 B：只在某个项目里用
放到项目的 `.workbuddy/skills/` 下即可（仅该项目可用）。

> 环境要求：需要 Python 3（生成脚本写文件用）。Windows 用户可用 WorkBuddy 自带的 Python；
> 生成的网页用 Chrome / Edge 打开即可，无需安装任何前端工具。

---

## 二、怎么用

### 用法 1：让 AI 直接生成（最省事）
在 WorkBuddy 里说：
- 「用 3d-teacher-workbench 给我做个 3D 教师工作台」
- 「按 3D 工作台技能，把我班 45 人做成 3D 教室」

AI 会收集班级信息、写 `workbench.json`、调用生成器、给你预览链接。

### 用法 2：自己改数据重新生成
1. 复制 `templates/workbench.example.json` 为 `workbench.json`。
2. 按你的班级改字段（`students` 是最核心的，见下）。
3. 运行生成器（把 `PY` 换成你的 Python 路径）：
   ```bash
   PY="C:/Users/你的用户名/.workbuddy/binaries/python/envs/default/Scripts/python.exe"
   "$PY" "$HOME/.workbuddy/skills/3d-teacher-workbench/scripts/generate.py" \
     --profile ./workbench.json --out ./我的班级3D工作台
   ```
4. 预览：进入产出目录执行 `python -m http.server 8000`，浏览器打开 `http://localhost:8000`。

### 用法 3：想发给别人双击就玩
```bash
"$PY" "$HOME/.workbuddy/skills/3d-teacher-workbench/scripts/pack_singlefile.py" \
  --src ./我的班级3D工作台 --out ./我的班级3D工作台-单文件.html
```
产出的单个 HTML 自包含全部代码与 Three.js，微信 / U 盘发给别人，双击就能打开。

---

## 三、数据怎么填（workbench.json）

```json
{
  "className": "七年级3班",
  "school": "示例中学",
  "subject": "信息科技",
  "welcome": "欢迎来到 3D 智能工作台",
  "mode": "lecture",
  "modes": [
    {"id":"lecture","name":"讲授","icon":"📖","desc":"教师讲解"},
    {"id":"selfstudy","name":"自习","icon":"✍️","desc":"安静自习"},
    {"id":"discussion","name":"讨论","icon":"💬","desc":"分组交流"},
    {"id":"quiz","name":"测验","icon":"📝","desc":"随堂测验"},
    {"id":"free","name":"活动","icon":"🎯","desc":"自由活动"}
  ],
  "features": [
    {"id":"rollcall","name":"随机点名","icon":"🎲"},
    {"id":"attendance","name":"考勤点评","icon":"✅"},
    {"id":"archive","name":"档案抽屉","icon":"🗂️"},
    {"id":"score","name":"成绩分析","icon":"📊"},
    {"id":"mode","name":"课堂模式","icon":"🔀"},
    {"id":"seating","name":"座位表","icon":"🪑"},
    {"id":"dashboard","name":"数据看板","icon":"📈"}
  ],
  "students": [
    {"id":"01","name":"同学01","row":1,"col":1,"gender":"M",
     "attendance":"present","score":88,
     "tags":["积极发言"],"note":"擅长电脑操作"}
  ],
  "teacher": {"name":"示例老师","title":"班主任 · 信息科技"}
}
```

字段说明：

| 字段 | 含义 | 取值 / 注意 |
|---|---|---|
| `students[].row` | 排号 | 从 1 起，前 → 后 |
| `students[].col` | 列号 | 从 1 起，左 → 右；最大列数自动决定教室宽度 |
| `students[].attendance` | 考勤 | `present` 到勤 / `late` 迟到 / `absent` 缺勤 / `leave` 请假 |
| `students[].score` | 成绩 | 数字，用于成绩分析与均分 |
| `students[].gender` | 性别 | `M` 男 / `F` 女（决定校服色） |
| `students[].tags` / `note` | 标签与评语 | 显示在学生档案抽屉 |

支持 20~50 人；学生数量变化后教室会自动排布座位。

---

## 四、操作说明（学生/老师怎么用）

| 操作 | 电脑 | 手机 |
|---|---|---|
| 转视角 | 鼠标拖拽 | 右半屏拖拽 |
| 缩放 | 滚轮 | — |
| 看学生档案 | 点击学生模型 | 点击学生模型 |
| 随机点名 | 按 `R` 或点左栏 | 点左栏「随机点名」 |
| 切换模式 | 按 `1`~`5` 或点底部模式条 | 点底部模式条 |
| 关面板 | `Esc` 或点右上角 ✕ | 点右上角 ✕ |

---

## 五、这个技能的教学价值（为什么这样设计）

技能把「AI 从零做 3D 工作台」的方法论固化了下来，见 `references/prompt-playbook.md`：

1. **功能清单当施工图**：每个功能写清「谁触发 / 什么行为 / 读哪个数据 / 怎么算做对」。
2. **7 段链式拆分**：数据 → 学生 → 教师 → 场景 → 界面 → 动画 → 启动，一段一段来。
3. **四块提示词**：给身份 / 划边界 / 说决策 / 定验收，缺一块 AI 就自由发挥。
4. **五轮迭代**：空教室 → 放角色 → 建数据 → 加功能 → 打磨表现，每轮只改一点、贴回上一轮成品。

想学「提示词怎么写」就把 `references/prompt-playbook.md` 里的模板逐段发给 AI，边做边讲。

---

## 六、文件结构

```
3d-teacher-workbench/
├─ SKILL.md                       技能说明（AI 读这个）
├─ README.md                      本文件（人读这个）
├─ scripts/
│  ├─ generate.py                 生成器：JSON → 站点
│  └─ pack_singlefile.py          打包器：站点 → 单文件 HTML
├─ templates/
│  ├─ index.html                  网页外壳（双侧面板/功能入口）
│  ├─ app.js                      3D 引擎（7 段链式实现）
│  └─ workbench.example.json      脱敏示例数据
├─ references/
│  ├─ prompt-playbook.md          四块提示词 + 7 段全文 + 五轮迭代
│  └─ feature-checklist.md        功能清单模板 + 验收清单
└─ vendor/three.module.js         内置 Three.js r160（离线）
```

## 七、已知边界

- 生成的多文件站点用 ES Module，需经 http 打开（不能直接双击 `index.html`）；要双击就用单文件打包。
- 无后端：数据写在 JSON 里，刷新后不保存点名/考勤的临时操作（适合展示与演示，非真实教务系统）。
- 建议用最新版 Chrome / Edge；过旧浏览器可能不支持 blobURL 动态 import。
- 学生模型是基础几何拼装的低多边形风格，非写实人像。
