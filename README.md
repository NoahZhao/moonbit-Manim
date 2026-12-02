<div align="center">

# MoonManim

### 一次制作，可讲解、可交互、可交付的数学课程

用 MoonBit 编写的数学课程与动画引擎：让教师、课程团队和教育平台复用同一份数学模型，生成交互实验、视频和课堂材料，减少多份内容分别维护的工作。

[![Mooncakes v0.1.0](https://img.shields.io/badge/Mooncakes-v0.1.0-3169E0)](https://mooncakes.io/docs/NoahZhao/moonmanim@0.1.0)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

[在线展示站](https://noahzhao.github.io/moonbit-Manim/) · [Mooncakes / API 文档](https://mooncakes.io/docs/NoahZhao/moonmanim@0.1.0) · [能力矩阵](https://noahzhao.github.io/moonbit-Manim/features.html) · [架构说明](docs/architecture.zh-CN.md)

<br>

<img src="site/assets/demos/cnn.webp" alt="CNN 卷积核在输入网格上滑动并生成特征图" width="760">

<sub>同一个场景可以解释几何、导数，也可以解释 CNN 的感受野与特征图。</sub>

</div>

## 现在能解决什么问题

| 使用者 | 实际任务 | 现在可以拿到的结果 |
| --- | --- | --- |
| 教师与助教 | 讲清割线如何趋近切线，组织预测与参数实验 | 可暂停并接管参数的课程、学生记录单、教师参考答案、六章关键帧 |
| 课程与教材团队 | 同一个知识点同时准备视频、插图和网页互动 | SVG / PNG、视频、字幕、章节与参数数据，数学变化逻辑集中维护 |
| 算法培训讲师 | 解释卷积、ReLU 和池化的中间过程 | 已有逐步演示视频与可修改的 MoonBit 场景源码 |
| 教育平台开发者 | 评估数学互动内容的接入与交付 | 静态网页示例、JSON 字符串浏览器桥接、带版本和文件校验值的课程资源包；正式 LMS 适配仍待开发 |

### 先交付一份真正能用的课件

```sh
npm ci
npm run lesson:pack
node output/lesson-pack/verify.cjs
```

`output/lesson-pack/` 包含交互播放器、MoonBit 浏览器引擎、六组 SVG/PNG 关键帧、视频与字幕、学生记录单、教师指南及章节数据。打开其中的 `index.html` 即可离线交互；如浏览器限制本地媒体，运行 `node output/lesson-pack/serve.cjs`，再访问 `http://127.0.0.1:4174/`。整个课件不依赖外部网络。打包不要求 MoonBit 或 FFmpeg，且不会覆盖已有交付目录。

完整操作与验收见[课堂交付教程](docs/classroom-delivery.zh-CN.md)。接收方只需浏览器；本地服务器和文件校验工具需要 Node.js 22+。

### 用模板制作自己的课程

```sh
npm run course:new -- --template matrix --out courses/my-matrix.json
# 编辑 JSON 中的标题、参数、章节目标与课堂问题，再校验和打包：
npm run course:check -- courses/my-matrix.json
npm run lesson:pack -- --course courses/my-matrix.json --out output/my-matrix
```

现有模板为 `tangent`（割线与切线）、`matrix`（矩阵变换）、`pythagoras`（面积重排）。课程的绝对时间采样、参数校验与图形仍由 MoonBit 执行。修改模板课程不必重新编译引擎；自定义课程使用可配置时间线，不复用原有视频和旁白。详见[模板创作教程](docs/course-authoring.zh-CN.md)。

## 未来商业价值在哪里

项目的商业化方向是围绕课程模型提供**课程内容定制、数字教材集成、机构部署和持续维护服务**。同一模型的多种输出、可检查的参数状态和可追溯的交付包，可以为这些服务提供技术基础。

先以教师和课程团队的小规模试用验证备课、改稿和交付成本，再评估模板产品、平台 SDK 与托管服务。开源内核继续采用 MIT；付费产品、账号计费、LMS 适配、学习分析和服务等级承诺尚未实现，商业需求和付费意愿也仍需验证。具体用户、交付物、验证指标和分阶段路线见[实用价值与商业化路线](docs/product-value.zh-CN.md)。

## 文档与教程

第一次使用建议按「入门 → 参数动画 → 教学场景」的顺序阅读。教程中的命令默认在仓库根目录执行。

| 你想做什么 | 从这里开始 |
| --- | --- |
| 直接拿现有课程备课、发放材料与验收交付 | [课堂交付教程](docs/classroom-delivery.zh-CN.md) |
| 用 JSON 配置自己的章节、参数与课堂问题 | [模板创作教程](docs/course-authoring.zh-CN.md) |
| 了解用户价值、未来付费方向和验证路线 | [实用价值与商业化路线](docs/product-value.zh-CN.md) |
| 本地预览、生成第一张 SVG、理解依赖 | [入门指南](docs/getting-started.zh-CN.md) |
| 自己写场景，让参数带动点和辅助线 | [教程：第一个参数驱动动画](docs/tutorial-trackers.zh-CN.md) |
| 编排公式推导、坐标系和面积证明 | [教学开发说明](docs/teaching.zh-CN.md) |
| 理解 Updater 依赖、时间和生命周期 | [动态几何说明](docs/dynamics.zh-CN.md) |
| 让视频、章节和网页交互共用课程 | [课程指南](docs/lessons.zh-CN.md) |
| 导出视频或更新展示站 | [视频导出](docs/demo-videos.md) · [网站维护](docs/website.zh-CN.md) |
| 了解模块职责和设计取舍 | [架构说明](docs/architecture.zh-CN.md) |
| 复现核心性能基准与 60/120 Hz 播放检查 | [性能与流畅度](docs/performance.zh-CN.md) |

## 从 Mooncakes 安装

**`NoahZhao/moonmanim@0.1.0` 已发布。** 在已有 MoonBit 项目的根目录中添加引擎依赖：

```sh
moon add NoahZhao/moonmanim@0.1.0
```

在动画入口包的 `cmd/main/moon.pkg` 中导入需要的子包：

```moonbit
import {
  "NoahZhao/moonmanim/animation",
  "NoahZhao/moonmanim/geometry",
  "NoahZhao/moonmanim/mobject",
  "NoahZhao/moonmanim/render",
  "NoahZhao/moonmanim/scene",
}

pkgtype(kind: "executable")
```

将下方的[动画示例](#用代码写一个动画)保存为 `cmd/main/main.mbt`，然后运行：

```sh
mkdir -p output
moon run cmd/main --target native > output/animation.svg
```

打开 `output/animation.svg`，即可看到方形变成圆形过程中的一帧。完整公共接口见 [v0.1.0 API 文档](https://mooncakes.io/docs/NoahZhao/moonmanim@0.1.0)；离线视频导出使用仓库中的 Node.js 与 FFmpeg 工具，见[源码运行步骤](#五分钟运行一个场景)。

## 为什么这个项目有意义

静态图片能展示结论，却很难展示“结论是怎样产生的”。数学课堂、算法课程和科研报告真正需要的，是一条可以暂停、跳转、修改参数并重新验证的过程。

MoonManim 把这条过程保存成有结构的数据：几何对象、公式符号、参数轨道、动画时间和渲染输出彼此分离。结果不再是一段只能播放的媒体，而是可以继续探索的计算模型。

这也是 MoonManim 与 Manim 的核心差异：项目不追求 Python API 兼容层，而是以 MoonBit 为第一语言，重新设计一个静态类型、跨后端、可验证的数学动画核心。

## 先看结果

| 入口 | 读者可以看到什么 |
| --- | --- |
| [交互实验](https://noahzhao.github.io/moonbit-Manim/#playground) | 六个可以直接拖动参数的数学项目：矩阵、贝塞尔曲线、勾股定理、割线与切线、利萨如曲线、轮廓变形 |
| [能力矩阵](https://noahzhao.github.io/moonbit-Manim/features.html) | 20 项能力的实现状态、证据入口和当前边界 |
| [CNN 卷积演示](https://noahzhao.github.io/moonbit-Manim/assets/demos/cnn.mp4) | 5×5 输入网格、3×3 卷积核、感受野滑动和 3×3 特征图，10.45 秒无声视频 |
| [CNN 激活与池化](https://noahzhao.github.io/moonbit-Manim/assets/demos/cnn-pooling.mp4) | 显示有符号响应经 ReLU 归零，再由 2×2 最大池化生成特征图 |
| [黎曼和与定积分](https://noahzhao.github.io/moonbit-Manim/assets/demos/riemann.mp4) | 4、16、32 个矩形连续细分逼近曲线下面积，并连接到精确积分 8/3 |
| [3D 旋转立方体](https://noahzhao.github.io/moonbit-Manim/assets/demos/space.mp4) | 在 MoonBit 中保留 Vec3 空间坐标，绕双轴旋转并用透视投影生成 SVG 线框 |
| [割线与切线课程](https://noahzhao.github.io/moonbit-Manim/?scene=tangent#playground) | 六个讲解章节；暂停视频后可以接管参数，自由探索，再回到同一时间线 |

站点是静态 GitHub Pages，不需要登录，也不需要在浏览器中安装 MoonBit。所有展示资源都已经提交到 `site/`，打开网页即可体验。

## 三项核心创新

### 1. 一份课程，两个出口：视频与交互共享同一时间线

割线课程不是“先做视频、再手写一个网页版本”。课程模型中的参数、章节、目标状态和时间边界由 MoonBit 定义：

```text
Lesson + ValueTracker + Updater
              │
              ├── 浏览器：实时 SVG、参数拖动、章节跳转
              └── 视频：逐帧求值、字幕/书签、H.264 导出
```

因此，视频第 12 秒对应网页中的同一个参数状态；修订课程时，不需要维护两套运动逻辑。这是内容生产和数字教材都需要的“单一事实来源”。

### 2. 数学对象不是像素：公式和几何拥有语义身份

公式由可拆分的 TeX 部分组成，几何由路径、轮廓和控制点组成。公式项可以按语义 key 匹配，保留对象身份后移动、变色和转场；路径可以按弧长测量、截取和变形。

这让动画能够解释“哪个符号变成了哪个符号”“哪个局部区域产生了这个特征”，而不是只把上一张图片淡出、下一张图片淡入。

对应实现：[Formula](src/text/formula.mbt) · [PathMeasure](src/geometry/measure.mbt) · [PathMorph](src/geometry/path.mbt)

### 3. 动态几何有可检查的执行契约

`ValueTracker` 和 `Updater` 通过显式依赖构成有向无环图。每一帧按固定顺序执行：

```text
采样动画 → 更新声明过依赖的几何 → 渲染冻结 Frame
```

场景会拒绝跨场景句柄、循环依赖、并行动画冲突和非有限数值；时间使用有理帧率向上量化。结果可以做逐帧比较，网页和原生检查点已经用 1e-7 像素容差进行一致性验证。

对应实现：[Scene](src/scene/scene.mbt) · [Updater](src/scene/updater.mbt) · [FrameRate](src/timeline/clock.mbt)

## 从几何到算法：一个 CNN 示例

CNN 不是一个与引擎无关的插图，而是用相同的场景运行器生成的算法过程：

1. 显示 5×5 输入激活图；
2. 把 3×3 kernel 放到局部感受野；
3. 沿行列滑动窗口；
4. 每次局部乘加完成后，点亮输出特征图对应位置。

```text
输入激活图       局部感受野 / 卷积核        输出特征图
┌─────────┐          ┌───┐                  ┌─────┐
│ 5 × 5   │   ───→   │3×3│   ───→           │ 3×3 │
└─────────┘          └───┘                  └─────┘
```

场景源码在 [`src/cmd/videos/scenes.mbt`](src/cmd/videos/scenes.mbt)，生成命令为：

```sh
npm run cnn
```

这个案例说明引擎的用途不局限于几何证明：只要过程可以被表达为对象、状态和时间，就能制作成可观察的算法讲解。

## 当前能力快照

| 主题 | 已验证能力 | 状态 |
| --- | --- | --- |
| 几何 | 三次贝塞尔路径、弧长测量、部分路径、坐标平面、函数采样、轮廓变形 | 已验证 |
| 动画 | Create、Write、Transform、Shift、Rotate、Fade、ApplyAffine、并行与错峰编排 | 已验证 |
| 数学表达 | TeX → 矢量路径、语义公式项、公式转场、教学场景和面积证明 | 已验证 |
| 空间几何 | Vec3 旋转、透视投影、面法向可见性、隐藏线与深度样式 | 实验中 |
| 运行时 | Native、JavaScript、Wasm、Wasm-GC、SVG 后端、流式视频导出 | 已验证 |
| 课程 | 章节时间线、参数目标、视频接续、字幕与旁白轨道 | 部分已验证 |
| 下一层架构 | 数学语义场景图、Scene IR、增量求值、可替换 TTS Provider | 实验中 / 计划中 |

完整状态、源码入口和证据链接见[能力矩阵](https://noahzhao.github.io/moonbit-Manim/features.html)。

## 架构：同一核心，多个输出

```mermaid
flowchart LR
    A[数学模型 / 公式 / 参数] --> B[MoonBit Scene]
    B --> C[确定性时间线]
    C --> D[冻结 Frame]
    D --> E[SVG Renderer]
    D --> F[JSONL Frame Stream]
    E --> G[浏览器交互]
    F --> H[sharp + FFmpeg]
    H --> I[MP4 / WebP]
```

核心依赖方向保持单向：

```text
math → geometry → mobject → animation
                         ↘ scene → timeline / render
                         ↘ text / teaching / lesson
```

渲染器只接收冻结的 `Frame`，不依赖浏览器 DOM，也不持有原生图形指针。浏览器和视频导出器因此可以共享同一个场景模型，同时保持各自的输出策略。

## 五分钟运行一个场景

已验证工具链：Moon 0.1.20261104、moonc v0.10.20+65efd5b93、Node.js 22+、FFmpeg（视频导出需要）。

只生成 SVG 时只需 MoonBit；预览已提交的网站只需 Node.js。首次安装、完整操作步骤和报错排查见[入门指南](docs/getting-started.zh-CN.md)。

```sh
# 1. 获取仓库
git clone https://github.com/NoahZhao/moonbit-Manim.git
cd moonbit-Manim

# 2. 安装构建脚本依赖
npm ci

# 3. 检查和测试 MoonBit 核心
moon check --target all --deny-warn
moon test --target all --deny-warn

# 4. 生成一个 SVG 基础场景
mkdir -p output
moon run src/cmd/demo --target native --deny-warn > output/foundation.svg

# 5. 生成 CNN 视频
npm run cnn
```

常用命令：

```sh
make check             # 格式与全目标检查
make test              # 调试 / native release 测试
npm run site:build     # 编译浏览器 MoonBit 引擎并更新 site/assets/engine.js
npm run site:check     # 检查网页入口、引擎输出和所有静态资源
npm run site:serve     # 本地预览 GitHub Pages
```

如果只想看线上效果，直接打开[展示站](https://noahzhao.github.io/moonbit-Manim/)即可。

## 用代码写一个动画

下面的场景不依赖浏览器，也不依赖 Python。`Scene` 负责时间，`ObjectState` 保存对象状态，Renderer 决定输出格式。

```moonbit
fn main raise {
  let camera = @render.Camera2D::new()
  let renderer = @render.SvgRenderer::new(camera, (index, svg) => {
    // 输出 1.5 秒处的一帧 SVG（默认 60 FPS）。
    if index == 90L { println(svg) }
  })
  let scene = @scene.Scene::new(renderer)
  let square = scene.add(
    @mobject.ObjectState::shape(@geometry.square(2.0)),
  )
  let circle = @mobject.ObjectState::shape(
    @geometry.circle(1.0),
    style={
      ..@mobject.Style::default(),
      stroke: @mobject.Color::pink(),
      fill: @mobject.Color::pink(),
      fill_opacity: 0.3,
    },
  )
  scene.play([@animation.create(square)], duration=1.0)
  scene.play([@animation.transform(square, circle)], duration=1.0)
  scene.play([@animation.fade_out(square)], duration=0.5)
}
```

## 质量与可复现性

- **100 项 MoonBit 测试**：覆盖几何精度、弧长与切线方向、对象生命周期、动画时钟、Updater 依赖、公式项匹配、课程边界、模板采样、缓存失效和探索隔离。
- **流畅度与性能**：共享层级按帧复用变换，弧长反解使用带区间保护的 Newton 迭代；网页与离线课件按屏幕刷新更新 SVG，并复用路径和拖拽节点。基准与验证方法见[性能说明](docs/performance.zh-CN.md)。
- **跨端检查**：原生适配器与已提交的浏览器 JavaScript 在课程检查点比较章节、参数和 SVG 坐标。
- **逐帧导出检查**：视频导出器检查帧序号、帧数、尺寸、结束记录和编码器退出状态。
- **静态部署**：GitHub Pages 直接发布已编译资产，不要求线上安装 MoonBit；每次 `site/` 变更由 GitHub Actions 检查后部署。

运行完整检查：

```sh
moon fmt --check
moon test --target all --deny-warn
moon test --target native --release --deny-warn
npm run site:check
npm run lesson:check
npm run lesson:pack:check
npm run course:test
```

## 项目结构

```text
src/math/          Vec3、Affine2、有限值工具
src/geometry/      贝塞尔路径、边界、弧长、部分路径、变形
src/mobject/       Color、Style、ObjectState、Store
src/animation/     动画描述符、缓动、无状态采样
src/scene/         场景运行器、ValueTracker、Updater、依赖排序
src/text/          TeX 资产、公式布局、语义项匹配
src/lesson/        课程参数、章节、绝对时间采样
src/cmd/videos/    基础视频与 CNN 算法演示
src/cmd/dynamics/  割线、切线和动态几何课程
src/cmd/web/       浏览器交互与 JavaScript 桥接
site/              GitHub Pages 静态站点与已编译资源
scripts/           TeX、视频、旁白和站点构建工具
docs/              架构、课程、网站和视频说明
```

## 路线图与边界

已经交付的重点是二维几何、公式动画、动态依赖、课程时间线和跨端静态输出。下一步会优先完善：

1. 数学语义场景图：连接公式符号、几何对象和讲解意图；
2. Scene IR 与增量求值：支撑可视化编辑、跨端执行和大型交互场景；
3. 可替换旁白 Provider：让本地 TTS、云端 TTS 和真人录音共享同一时间线；
4. 移动相机、动态数值标签、更完整的公式布局与字形匹配。

当前尚未提供完整 Manim 兼容层、运行时 TeX 编译、完整 Mesh / GPU 三维后端、通用 SVG 导入或正式的引擎内媒体编码。`Perspective3D` 已能为空间案例提供可复用的 Vec3 旋转与透视投影；视频目前由独立的 Node/sharp + FFmpeg 适配器完成，这些边界会在能力矩阵中持续更新。

## 参与项目

欢迎提交数学教学案例、几何构造、渲染后端、测试用例和文档改进。一个好的贡献应当同时说明：

1. 数学对象或教学目标是什么；
2. 场景状态如何随时间变化；
3. 如何在 native 与 browser / SVG 输出中验证结果。

请先阅读 [架构说明](docs/architecture.zh-CN.md)、[教学开发说明](docs/teaching.zh-CN.md) 和[动态几何说明](docs/dynamics.zh-CN.md)，再提交 Issue 或 Pull Request。

## 许可证

MoonManim 原创代码采用 [MIT 许可证](LICENSE)。公式资产使用 MathJax 生成，第三方许可证与来源见 [assets/tex/NOTICE.md](assets/tex/NOTICE.md) 和 [MathJax 许可证](assets/tex/MATHJAX-LICENSE.txt)。
