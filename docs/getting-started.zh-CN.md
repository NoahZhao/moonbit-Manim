# 入门：从源码到第一张动画帧

[返回 README](../README.md) · 下一篇：[第一个参数驱动动画](tutorial-trackers.zh-CN.md)

这篇指南先带你运行已有场景，再创建自己的场景入口。除获取仓库外，所有命令都在 `moonbit-Manim/` 根目录执行。

## 1. 按目标准备工具

| 目标 | 需要安装 | 是否需要 FFmpeg |
| --- | --- | --- |
| 在浏览器看效果 | 无，直接打开[展示站](https://noahzhao.github.io/moonbit-Manim/) | 否 |
| 本地预览已提交的网站 | Git、Node.js 22+ | 否 |
| 运行核心、生成 SVG | Git、MoonBit 工具链 | 否 |
| 导出 PNG 关键帧、重新编译公式 | 上述工具及 `npm ci` 安装的依赖 | 否 |
| 导出 MP4 | 上述工具、支持 `libx264` 的 FFmpeg | 是 |

MoonBit 可从[官方安装页](https://www.moonbitlang.com/download/)获取。仓库已验证 Moon `0.1.20261104` 和 moonc `v0.10.20+65efd5b93`；其他版本若遇到语法或工具参数差异，先核对 `moon version --all`。公式路径和浏览器引擎已提交，运行示例不需要 Python 或本地 TeX。

```sh
git clone https://github.com/NoahZhao/moonbit-Manim.git
cd moonbit-Manim
```

## 2. 先运行一个现成场景

有 MoonBit 即可执行：

```sh
moon check --target all --deny-warn
mkdir -p output
moon run src/cmd/demo --target native --deny-warn > output/foundation.svg
moon run src/cmd/create --target native --deny-warn > output/create.svg
```

用浏览器打开这两个文件。`foundation.svg` 是基础场景的阶段拼图，`create.svg` 是贝塞尔曲线从 0% 到 100% 的六格描绘过程。它们是静态 SVG，不会自动播放；引擎已把不同时刻的状态排成了对照图。

如果想先体验可播放、可拖动的版本：

```sh
npm run site:serve
```

打开 [http://127.0.0.1:4173/moonbit-Manim/](http://127.0.0.1:4173/moonbit-Manim/)，按 `Ctrl+C` 退出服务器。这一步不需要 `npm ci`，因为服务器使用 Node.js 内置模块，网站使用已提交的资产。

## 3. 创建自己的动画入口

在仓库中创建以下目录：

```sh
mkdir -p src/cmd/tutorial
```

将下列内容保存为 `src/cmd/tutorial/moon.pkg`：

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

将下列完整程序保存为 `src/cmd/tutorial/main.mbt`：

```moonbit
fn main raise {
  let camera = @render.Camera2D::new()
  let renderer = @render.SvgRenderer::new(camera, (index, svg) => {
    // 只输出第 90 帧，避免把多个 SVG 文档拼到同一个文件。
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

运行并打开产物：

```sh
mkdir -p output
moon run src/cmd/tutorial --target native --deny-warn > output/tutorial.svg
```

预期得到一张黑底、粉色描边并带半透明填充的中间形状。这是第 90 帧，即默认 60 FPS 下的第 1.5 秒：方形已经画完，正变成圆形。

### 代码中的四个角色

1. `Camera2D` 将数学坐标映射为像素，默认输出 1280×720，视野高度为 8 个世界单位，Y 轴向上。
2. `ObjectState` 描述几何路径、样式与变换；`scene.add` 将状态加入场景，返回对象句柄。
3. `scene.play` 依次推进时间，`create` 描绘轮廓，`transform` 变到目标状态，`fade_out` 完成后移除对象。
4. `SvgRenderer` 每帧调用一次回调。本例只打印选中的一帧，所以输出的是静态图。

尝试把 `90L` 改成 `30L`，看描边过程；改成 `120L`，看圆形开始淡出。帧号从 0 开始，这个 2.5 秒场景输出 0–149 帧；若选择 `150L`，回调不会命中，文件将为空。`play` 会提交精确终态，但不额外输出一张重复的终点帧。需要终态图时可在播放后调用 `@render.svg_frame(camera, scene.snapshot())` 并打印结果，同时关闭回调里的打印。

## 4. 从 SVG 走到关键帧与视频

仓库的导出器负责把 MoonBit 生成的 SVG 帧流光栅化和编码。先安装锁定的 Node.js 依赖：

```sh
npm ci

# 先导出已有教学案例的关键帧，无需 FFmpeg。
npm run lesson-stills

# 安装 FFmpeg 后，导出已有 CNN 案例的两段 MP4。
npm run cnn
```

关键帧位于 `output/lessons/`；CNN 视频为 `output/cnn/01-cnn.mp4` 和 `output/cnn/02-cnn-pooling.mp4`。`output/` 已被 Git 忽略，适合存放本地实验产物。

这里的命令导出仓库预设案例。刚写的 `src/cmd/tutorial` 只输出单张 SVG，不能直接作为视频导出器输入；自定义视频入口需要遵循 [JSONL 帧流与导出流程](demo-videos.md)，可参考 [`src/cmd/videos/main.mbt`](../src/cmd/videos/main.mbt) 和 [`stage.mbt`](../src/cmd/videos/stage.mbt)。

## 5. 常见问题

| 现象 | 处理方法 |
| --- | --- |
| 找不到 `moon` | 完成 MoonBit 安装，重新打开终端并检查 `moon version`；确认工具目录已加入 `PATH`。 |
| 找不到模块或入口 | 回到含 `moon.mod` 的仓库根目录；教程入口路径是 `src/cmd/tutorial`。独立项目的导入方式见 [README](../README.md#从-mooncakes-安装)。 |
| `output/…: No such file or directory` | Shell 重定向不会创建目录，先执行 `mkdir -p output`。 |
| SVG 为空或无法打开 | 确认命中的帧号在播放范围内，且只打印了一份 SVG；调试日志不要用 `println` 混入重定向输出。 |
| `Cannot find module 'sharp'` | 在仓库根目录执行 `npm ci`。 |
| 找不到 FFmpeg / 编码失败 | 检查 `ffmpeg -version` 和 `ffmpeg -encoders` 中是否包含 `libx264`，或用 `MOONMANIM_FFMPEG=/absolute/path/to/ffmpeg npm run cnn` 指定程序。 |
| 网站没有反映 MoonBit 修改 | 执行 `npm run site:build` 再刷新；预览服务器不会自动编译。新建命令行入口也不会自动加入网页交互列表。 |

接下来用[参数驱动动画教程](tutorial-trackers.zh-CN.md)学习如何让一个数值同时控制动点和投影线，再阅读[教学开发说明](teaching.zh-CN.md)编排公式。
