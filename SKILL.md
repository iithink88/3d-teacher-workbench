---
name: 3d-teacher-workbench
display_name: 3D 教师工作台生成器
description: 从零生成一座可交互的 3D 教师工作台/3D 教室：学生用基础几何拼装、InstancedMesh 批量渲染，含五种课堂模式、七个功能入口、双侧信息面板、随机点名、考勤点评、档案抽屉、成绩分析。核心是把「先列功能清单→拆成7段链式→四块提示词→五轮迭代」的构建方法论固化成可执行流程。纯 Three.js、内置离线依赖、50人同屏不卡。当用户说「做个3D教师工作台/3D教室/伴师工作台/AI从零做3D工作台」「帮我把这个3D教室改造一下」「按7段法做一个3D教学场景」或想把班级管理做成可交互3D场景时使用。
type: skill
agent_created: true
---

# 3D 教师工作台生成器（3d-teacher-workbench）

从零构建一座**可交互的 3D 教师工作台**：一间教室、几十个坐在座位上的学生、讲台前的教师，配合五种课堂模式、七个功能入口、双侧信息面板和班主任常用工具（随机点名、考勤点评、档案抽屉、成绩分析）。

纯前端 Three.js r160，**依赖本地内置、无 CDN、无外部请求、file:// 单文件双击可开**。学生角色用基础几何拼装、批量用 InstancedMesh，50 人同屏不卡。

> **本技能的核心不是某段代码，而是一套可复用的构建方法论。** 代码脚手架（templates/ + scripts/）是这套方法论的落地成果与起点；当用户要「从零讲/学怎么做」时，讲方法论；当用户要「给我一个能用的」时，走脚手架生成再按需迭代。

## 何时使用

- 用户说「做个 3D 教师工作台 / 3D 教室 / 伴师工作台 / 会动的教室」「AI 从零做 3D 工作台」。
- 用户想学着用 AI 一步步做出 3D 教学场景，问「提示词怎么写」（→ 走方法论 + `references/prompt-playbook.md`）。
- 用户已有 3D 教室产物，要加功能 / 改表现（→ 走五轮迭代流程，绝不推倒重来）。
- 班主任想把班级管理（点名、考勤、档案、成绩）做成可交互的 3D 场景。

---

## 第一部分：构建方法论（回答「怎么从零做出来」）

这套方法来自对「AI 从零做 3D 工作台」实战的提炼，一句话核心：**别指望一句提示词出成品，要拆成一条链。**

### 铁律：先列功能清单，再动手

新手上来就说「做个 3D 教室」，AI 只能给个空壳。开工前必须先写一张**功能清单**当施工图纸。每张功能必须回答四件事：

| 字段 | 含义 | 示例 |
|---|---|---|
| 谁触发 | 哪个 UI / 事件引发 | 点击左侧「随机点名」按钮 |
| 什么行为 | 触发后发生什么 | 随机选一名学生，其 3D 模型高亮 + 站起，右侧面板显示姓名/档案 |
| 读哪个数据 | 依赖的数据字段 | `students[].name / .attendance / .score` |
| 怎么算做对 | 验收标准 | 不重复点到已到勤者；被点中者 0.3s 内高亮 |

功能清单模板见 `references/feature-checklist.md`。**没有清单不开工。**

### 7 段链式拆分（关键）

把大目标拆成 7 段，**前一段的输出是后一段的输入**，每段只解决一件事：

```
① 数据模型  →  ② 学生角色  →  ③ 教师角色  →  ④ 教室场景
     →  ⑤ 界面功能  →  ⑥ 动画表现  →  ⑦ 启动与打包
```

| 段 | 只解决 | 产物 |
|---|---|---|
| ① 数据 | 班级/学生/成绩/考勤结构长什么样 | `workbench.json` |
| ② 学生角色 | 一个人形怎么拼、怎么批量 | `buildStudent()` + InstancedMesh |
| ③ 教师角色 | 讲台前的教师形象 | `buildTeacher()` |
| ④ 教室场景 | 地板/墙/窗/黑板/课桌布局 | `buildClassroom()` |
| ⑤ 界面功能 | 五种模式、七个入口、双侧面板 | UI 层 + 事件绑定 |
| ⑥ 动画 | 呼吸/举手/点名/模式切换 | `animate()` 状态机 |
| ⑦ 启动 | 欢迎层、预览、单文件打包 | `index.html` + `pack_singlefile.py` |

**每段单独提示、单独验收，不要把 7 段塞进一条提示词。**

### 每条提示词必须有四块

| 块 | 作用 | 反面教材 |
|---|---|---|
| 给身份 | 「你是资深 Three.js 工程师」 | 不写身份，AI 用新手写法 |
| 划边界 | 「禁止外部模型、禁止 CDN、离线可用」 | 不划边界，AI 偷偷引 CDN |
| 说决策 | 「人物用基础几何拼装，头占身高 38%，批量用 InstancedMesh」 | 不说决策，AI 自由发挥造型 |
| 定验收 | 「50 人同屏不卡，无外部请求」 | 不验收，做完就算 |

四块模板与 7 段全文提示词见 `references/prompt-playbook.md`。

### 五轮追问式迭代

```
空教室 → 放角色 → 建数据 → 加功能 → 打磨表现
```

每轮**只改一个点**，把上一轮成品贴回去让它接着改，**绝不推倒重来**。每轮结尾对照该段的验收标准检查一次。

---

## 第二部分：脚手架工作流（回答「给我一个能用的」）

### 用法 A：直接生成（默认）

1. **整理数据**：从上下文或询问中收集班级信息，按 `templates/workbench.example.json` 结构写成 `workbench.json`（见下方数据结构）。用户是班主任且有现成班级数据时优先复用（如 七年级3班 49 人）。
2. **运行生成器**：
   ```bash
   PY="C:/Users/lenovo/.workbuddy/binaries/python/envs/default/Scripts/python.exe"
   "$PY" "$HOME/.workbuddy/skills/3d-teacher-workbench/scripts/generate.py" \
     --profile <workbench.json 路径> --out <产出目录>
   ```
   生成器复制内置 `three.module.js` 与 `app.js`，把 JSON 内联进 `index.html`。
3. **预览**：进入产出目录 `python -m http.server 8000` → 浏览器打开 `http://localhost:8000`。
4. **单文件分享**（可选）：用 `pack_singlefile.py` 打成自包含 HTML，双击即开。

### 用法 B：talk-through 教学

用户要「学怎么做 / 提示词怎么写」时，不要直接甩成品。按第一部分的 7 段 + 五轮迭代逐段讲，每段配 `references/prompt-playbook.md` 里对应的提示词，讲完一段再展示该段在脚手架 `app.js` 中的实现位置。

### 用法 C：迭代已有产物

用户在已有 3D 教室上提改动时，先定位改动属于哪一段（数据/角色/场景/功能/动画/启动），只改该段对应文件与函数，改完跑一次该段验收。禁止整体重写。

---

## 数据结构（workbench.json）

```json
{
  "className": "七年级3班",
  "school": "XX中学",
  "subject": "七年级信息科技",
  "welcome": "欢迎来到 240 班 3D 工作台",
  "mode": "lecture",
  "modes": [
    {"id":"lecture","name":"讲授","icon":"📖","desc":"教师讲解，学生听讲"},
    {"id":"selfstudy","name":"自习","icon":"✍️","desc":"安静自习"},
    {"id":"discussion","name":"小组讨论","icon":"💬","desc":"分组交流"},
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
    {"id":"01","name":"张三","row":1,"col":1,"gender":"M",
     "attendance":"present","score":88,
     "tags":["积极发言"],"note":"擅长电脑操作"}
  ],
  "teacher": {"name":"示例老师","title":"班主任 · 信息科技"}
}
```

- `students[].row/.col` 决定座位：`row` 从 1 起（前→后），`col` 从 1 起（左→右）。
- `students[].attendance`：`present | late | absent | leave`（到勤/迟到/缺勤/请假），决定头顶状态色。
- 生成器按 `students` 数量自动排布，20~50 人都能撑满教室。

## 功能清单（七入口 × 五模式）

| 入口 | 谁触发 | 行为 | 读数据 | 做对标准 |
|---|---|---|---|---|
| 随机点名 | 点头像按钮/按 R | 随机学生站起高亮，右侧出档案 | `students[]` | 不重复、0.3s 内高亮 |
| 考勤点评 | 点入口 | 切到考勤视图，头顶显示状态色 | `.attendance` | 颜色与状态一一对应 |
| 档案抽屉 | 点学生 | 右侧抽屉滑出该生档案 | `.tags/.note/.score` | 抽屉内容与选中学生一致 |
| 成绩分析 | 点入口 | 显示分数分布/均分/条形图 | `.score` | 统计与原始分一致 |
| 课堂模式 | 点模式/按 1-5 | 切换 5 种模式，改变姿态/动画/氛围 | `modes` | 模式互斥、切换有过渡 |
| 座位表 | 点入口 | 俯视 2D 座位网格 | `.row/.col/.name` | 与 3D 布局一致 |
| 数据看板 | 点入口 | 汇总出勤率/均分/人数 | 全部 | 数字随数据实时变化 |

## 操作说明（交付时写给用户）

- 电脑：`W/A/S/D` 或方向键移动视角 · 鼠标拖拽旋转 · 点击学生看档案 · `R` 随机点名 · `1~5` 切模式
- 手机：左侧摇杆移动 · 右侧拖拽转视角 · 点击学生/按钮操作
- 双侧面板：左侧功能入口 + 模式切换，右侧学生档案 / 分析结果

## 文件结构

```
3d-teacher-workbench/
├─ SKILL.md
├─ scripts/generate.py          # 生成器（workbench.json → 站点）
├─ scripts/pack_singlefile.py   # 打包成自包含单文件 HTML
├─ templates/
│  ├─ index.html               # 外壳：欢迎层 + 双侧面板 + 功能入口
│  ├─ app.js                   # 3D 引擎（7段链式实现都在这里）
│  └─ workbench.example.json   # 示例数据（七年级3班 49人）
├─ references/
│  ├─ prompt-playbook.md       # 四块提示词 + 7段全文模板 + 五轮迭代话术
│  └─ feature-checklist.md     # 功能清单模板 + 验收清单
└─ vendor/three.module.js      # 内置 Three.js r160（离线）
```

## 踩坑 / 注意

- ES Module 必须走 http 打开，不能直接双击 `index.html`（file:// 拦截）→ 用 `--serve` 或 `python -m http.server`；要「发给别人双击」就用 `pack_singlefile.py`。
- 学生批量渲染必须用 InstancedMesh + instanceColor，逐个 Mesh 在 50 人时会掉帧。
- 头占身高 38% 是「看起来像人」的关键比例，别改成写实比例否则基础几何拼出来会很怪。
- 迭代时把上一轮成品贴回给 AI，不要重新描述整个需求——这是五轮迭代法的灵魂。
- 无外部请求是硬验收：不许引 CDN 字体/贴图/模型，海报类纹理一律用 canvas 现场生成。
