# 模板化课程创作

[返回 README](../README.md) · [离线课件交付](classroom-delivery.zh-CN.md)

课程作者可以修改 JSON 配置中的标题、参数、章节和讲义，不需要为每次改稿重新编写或编译 MoonBit。配置由 MoonBit 的 `Lesson` 校验和采样，数学画面使用现有的场景实现；播放器只负责输入、时钟和显示。

## 1. 从一个模板开始

首次使用，在仓库根目录执行 `npm ci`，然后：

```sh
npm run course:new -- --template matrix --out courses/my-matrix.json --title "剪切与行列式"
```

模板创建需要 Node.js 22+，使用仓库已提交的引擎，不要求安装 MoonBit。目标文件已存在时拒绝覆盖。

| 模板名 | 数学模型 | 可调参数及引擎允许范围 |
| --- | --- | --- |
| `tangent` | 固定函数 f(x)=x²/4 上的割线与切线 | `x`：-3–3，`h`：0–2 |
| `matrix` | 剪切、纵向缩放和旋转作用于网格及单位正方形 | `shear`：-1.5–1.5，`scale`：-1.5–2，`angle`：-90–90 度，`progress`：0–1 |
| `pythagoras` | 四个全等三角形的面积重排 | `a`、`b`：0.5–4，`progress`：0–1 |

参数 `progress` 是几何变换或重排的完成比例，与播放器的课程进度不同。课程章节通过目标值驱动这些参数。模板用于复用这些固定模型，不执行任意函数表达式或用户代码；新增模型需要扩展 MoonBit 场景。

## 2. 修改配置

使用文本编辑器打开生成的 JSON。顶层字段如下：

| 字段 | 用途 |
| --- | --- |
| `version` | 配置版本，当前为 1 |
| `id` | 课程标识，以小写字母开头，可含小写字母、数字和连字符，最多 64 字符 |
| `template` | 上表中的模板名；换模板时建议重新创建文件 |
| `title`、`description` | 课程标题与简介，作为普通文本显示 |
| `parameters` | 参数的 `key`、`label`、`initial`、`min`、`max`、`step`、`unit` |
| `chapters` | 顺序章节，每章包含 `title`、`caption`、`duration` 与 `targets` |
| `worksheet` | 学生课堂问题的字符串数组 |
| `teacherNotes` | 教师参考说明的字符串数组 |

保留所有模板参数及其 key，可以修改标签、初始值和步长，或缩小允许范围。初始值和章节目标必须在声明范围内；数值必须有限，范围必须非空，步长必须大于零且不超过范围宽度。

例如，文件中的一个完整章节可以修改为以下内容（这不是完整课程配置）：

```json
{
  "title": "先观察剪切",
  "caption": "固定纵向缩放为 1，观察面积是否变化。",
  "duration": 5,
  "targets": [
    { "key": "progress", "value": 1, "easing": "linear" }
  ]
}
```

`duration` 单位为秒，必须大于零。缓动仅支持 `linear` 和 `smooth`；每章未指定的参数保持上一章终值。`targets: []` 表示停留讲解。章节边界属于下一章，最终端点属于最后一章；任意跳转都根据绝对时间计算，不依赖之前播放过哪些章节。

课程最多 128 章，总时长不超过一小时；问题与教师说明各最多 32 条，序列化配置不超过 256K 字符。JSON 不支持注释，字段名拼写错误、缺失参数、重复目标或越界值会被校验拒绝。

## 3. 校验并生成离线课件

```sh
npm run course:check -- courses/my-matrix.json
npm run lesson:pack -- --course courses/my-matrix.json --out output/my-matrix
node output/my-matrix/verify.cjs
```

打开 `output/my-matrix/index.html` 即可使用；浏览器限制本地文件时，运行 `node output/my-matrix/serve.cjs`，打开输出的本地地址。播放器支持播放、暂停、进度跳转、参数接管、返回讲解、重置与 SVG 导出。

打包会生成每章中点的 SVG/PNG、学生单、教师指南、章节 CSV 和课程 JSON，同时保存原始配置为 `course.json`。修改原始配置后，指定新的 `--out` 重新打包。直接修改交付包内的 `course.json` 不会更新已经生成的播放器数据、图片或校验值。

自定义课件不复制内置割线视频、音频或字幕，以免章节改动后出现不一致。它使用课程时钟播放，可离线运行；自动视频与旁白生成目前仍走原有开发流程。

## 4. 发布前审校

逐章检查标题、讲解、参数终值和课堂问题；验证自由探索后能回到相同的暂停位置，并用教师说明核对数学解释。勾股定理动画应以两个端点的面积构造作为解释依据，中间移动状态不承诺始终无重叠。

新配置与模板可以作为源码提交 Git；生成的 `output/` 由仓库忽略，适合课件分发或内部交接。自动测试验证模板和交付流程，不替代课程内容审校。
