# 教程：第一个参数驱动动画

[返回 README](../README.md) · 上一篇：[入门指南](getting-started.zh-CN.md) · API 细节：[动态几何说明](dynamics.zh-CN.md)

目标：让一个点沿 `y=x²/4` 移动，并让竖直投影线随点更新。这个例子展示「参数 → 动点 → 辅助线」的依赖关系，适合改造成函数、导数或轨迹课程。

## 1. 准备入口包

先按入门指南获取仓库并安装 MoonBit。在仓库根目录创建 `src/cmd/tutorial/`，将 `moon.pkg` 替换为以下内容（增加 `math`，本例不需要直接导入 `animation`）：

```moonbit
import {
  "NoahZhao/moonmanim/geometry",
  "NoahZhao/moonmanim/math",
  "NoahZhao/moonmanim/mobject",
  "NoahZhao/moonmanim/render",
  "NoahZhao/moonmanim/scene",
}

pkgtype(kind: "executable")
```

## 2. 写出完整场景

将 `src/cmd/tutorial/main.mbt` 替换为：

```moonbit
fn main raise {
  let camera = @render.Camera2D::new(frame_height=4.0)
  let renderer = @render.SvgRenderer::new(camera, (index, svg) => {
    // 0.75 秒：x = -1，y = 0.25。
    if index == 45L { println(svg) }
  })
  let scene = @scene.Scene::new(renderer)

  // 世界坐标中的水平参考轴。
  ignore(scene.add(@mobject.ObjectState::shape(
    @geometry.line(@math.Vec3::new(-3.0, 0.0), @math.Vec3::new(3.0, 0.0)),
  )))

  let x = scene.add_tracker(-2.0)
  let point = scene.add(@mobject.ObjectState::shape(
    @geometry.circle(0.08),
    style={
      ..@mobject.Style::default(),
      stroke: @mobject.Color::pink(),
      fill: @mobject.Color::pink(),
      fill_opacity: 1.0,
    },
  ))
  scene.set_updater(point, (context, state) => {
    let value = context.get_value(x)
    {
      ..state,
      transform: @math.Affine2::translation(value, value * value / 4.0),
    }
  }, trackers=[x])

  let guide = scene.add(@mobject.ObjectState::shape(
    @geometry.line(@math.Vec3::zero(), @math.Vec3::zero()),
  ))
  scene.set_updater(guide, (context, state) => {
    let p = context.world_transform(point).apply(@math.Vec3::zero())
    {
      ..state,
      path: Some(@geometry.line(@math.Vec3::new(p.x, 0.0), p)),
    }
  }, depends_on=[point])

  scene.play([], values=[@scene.value_to(x, 2.0, easing=Linear)], duration=3.0)
}
```

运行：

```sh
mkdir -p output
moon run src/cmd/tutorial --target native --deny-warn > output/tracker.svg
```

打开 `output/tracker.svg`，应看到水平参考轴、位于 `(-1, 0.25)` 的粉色点，以及连接该点与横轴的竖线。本例没有绘制整条抛物线；抛物线关系由点的位置公式定义。

## 3. 理解一帧怎样产生

```text
value_to 采样 x
       ↓
point 的 Updater：计算 (x, x²/4)
       ↓
guide 的 Updater：读取 point 的世界位置
       ↓
SvgRenderer：输出这一帧
```

`trackers=[x]` 声明动点读取的参数，`depends_on=[point]` 声明辅助线读取的对象。场景按依赖求值，所以辅助线使用的是同一帧的动点位置。读取未声明的依赖会报错；不要仅在闭包里捕获句柄而省略声明。

这里的 `state` 是对象的局部状态，`world_transform` 则包含父组变换。即使以后把点放进移动的组，辅助线仍能读取它的世界坐标。

## 4. 做三个小实验

### 对照不同时刻

将回调中的 `45L` 依次改为 `0L`、`90L`、`135L`，分别输出到不同文件。因为指定了线性缓动，点的坐标应为：

| 帧号 | 时间 / 秒 | x | y |
| --- | --- | --- | --- |
| 0 | 0 | -2 | 1 |
| 45 | 0.75 | -1 | 0.25 |
| 90 | 1.5 | 0 | 0 |
| 135 | 2.25 | 1 | 0.25 |

在第 90 帧，点落在横轴上，投影线长度为零，这是正确结果。去掉 `easing=Linear` 会使用默认的 Smooth，运动会平滑起停，中间时刻的数值也随之改变。

### 改成往返运动

在原有 `scene.play` 后追加：

```moonbit
scene.play([], values=[@scene.value_to(x, -2.0, easing=Linear)], duration=3.0)
```

时间线变成 6 秒，帧号连续递增。把输出条件改成 `225L`，即可观察第 3.75 秒的返回过程，此时 `x=1`、`y=0.25`。只有添加了第二段播放，才会有第 225 帧。

### 直接设置参数并输出静态图

若需要类似网页滑块的即时更新，将完整程序最后的 `scene.play` 替换为：

```moonbit
scene.set_value(x, 1.5)
scene.update()
println(@render.svg_frame(camera, scene.snapshot()))
```

预期点位于 `(1.5, 0.5625)`。`set_value` 只改参数，`update` 才运行更新器；它不推进时间，也不调用渲染回调，因此这里显式渲染快照。重复设置不同参数即可生成不同静态状态。

## 5. 扩展到教学场景

想加入函数曲线与刻度，可继续学习 [`NumberPlane`](../src/coordinates/plane.mbt) 和[坐标与矩阵动画](teaching.zh-CN.md#坐标与矩阵动画)。想加入割线，在此基础上增加第二个参数 `h`，用 `(x, f(x))` 与 `(x+h, f(x+h))` 构造直线，并为 `h=0` 提供导数表达式，避免除零；完整实现见[割线课程](../src/lessons/tangent/tangent.mbt)。

需要任意拖动进度或跳转章节时，阅读[课程指南](lessons.zh-CN.md)：使用绝对时间采样参数，并让更新器从参数重建几何。本教程的 `Scene.play` 按顺序执行，不提供通用倒放或随机跳转。
