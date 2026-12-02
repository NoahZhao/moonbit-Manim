# 课堂交付：把一个数学模型变成可使用的课程材料

[返回 README](../README.md) · [入门指南](getting-started.zh-CN.md) · [产品价值与商业化路线](product-value.zh-CN.md)

本流程面向要备课、审稿或向课程团队交付课件的作者。默认打包现有的割线与切线课程，也支持从[模板配置](course-authoring.zh-CN.md)创建矩阵、勾股定理和割线课程。交付目录包含完整的本地播放器和 MoonBit 浏览器引擎，不依赖在线展示站。

## 生成并验收

在仓库根目录执行，需 Node.js 22+：

```sh
npm ci
npm run lesson:pack
node output/lesson-pack/verify.cjs
```

生成过程无需 MoonBit、FFmpeg、TeX 或语音服务。它使用 `site/assets/engine.js` 渲染六个章节中点，用 sharp 生成 1280×720 PNG，并复制已有视频、旁白和字幕。修改 MoonBit 课程后应先按[课程指南](lessons.zh-CN.md)同步构建引擎和媒体；本命令不会编译或重新录制课程。

默认目录已经存在时，命令会拒绝覆盖。二次备课时可指定新的交付目录和材料标题：

```sh
npm run lesson:pack -- --out output/derivative-class-b --title "导数：从割线到切线"
```

`--title` 修改课件页面与材料标题，不会改变已有视频中的文字。要修改参数、章节、问题和教师说明，请按[模板创作教程](course-authoring.zh-CN.md)创建 JSON，再用 `npm run lesson:pack -- --course courses/my-matrix.json --out output/my-matrix` 打包。自定义课件没有自动生成的视频或旁白。

## 交付物与用途

| 文件 | 用途 |
| --- | --- |
| `index.html`、`assets/` | 离线播放器、引擎和课程数据，支持章节播放、参数探索和 SVG 导出 |
| `serve.cjs` | 可选的本地预览服务器，仅监听 127.0.0.1，无额外 npm 依赖 |
| `course.json` | 自定义课件的原始配置；内置课件不包含此文件 |
| `frames/01.svg` 至 `06.svg` | 可缩放矢量关键帧，用于出版或后续排版 |
| `frames/*.png` | 可插入幻灯片与讲义；割线 1280×720，矩阵和勾股定理 960×600 |
| `media/tangent.mp4` | 已有带旁白的视频；可离线播放 |
| `media/tangent.m4a`、`tangent.vtt` | 单独音轨与 WebVTT 字幕；字幕需播放器手动加载或平台接入 |
| `worksheet.md` | 发给学生的预测、观察与解释记录单 |
| `teacher-guide.md` | 教师课堂步骤与参考答案，建议单独保留 |
| `chapters.csv` | UTF-8 BOM 章节表，用表格软件检查时长和讲解顺序 |
| `lesson.json` | 课程参数、章节、旁白、关键帧的时间和数值状态，便于后续编写适配器 |
| `manifest.json`、`verify.cjs` | 版本与文件清单、SHA-256 校验，便于接收方发现漏件或传输损坏 |
| `licenses/` | 项目及公式矢量资产的许可与来源说明 |

默认割线课件有六张图，自定义课件每章一张；各图选取章节中点，不代表整段动画的所有状态。SVG/PNG 不含导出器额外叠加的视频标题；章节名称和说明保存在讲义、JSON 与 CSV 中。

## 在课堂上怎样用

1. 先播放视频或展示第一张图，让学生预测：固定 x，h 越小，割线斜率会怎样变化？
2. 发放记录单，打开其中的交互链接，切换自由探索。在 x=-1.5 时依次尝试 h=2、1、0.1、0，记录预测与观察。
3. 再固定 h=0，让学生比较 x=-2、0、2 处的切线，解释斜率的符号。
4. 用关键帧整理讨论结果。教师指南提供本例答案，也提醒观察一个例子不等于证明任意函数可导。

接收方直接打开 `index.html` 即可使用课件。页面、脚本、图片和媒体都来自交付目录，无需联网；Markdown 也可以作为普通文本查看。如果浏览器限制本地媒体或字幕，可运行 `node serve.cjs`，访问 `http://127.0.0.1:4174/`，按 `Ctrl+C` 退出。服务器与文件校验需要 Node.js 22+，都不需要 `npm ci`。端口被占用时可设置 `PORT=8080 node serve.cjs`。

## 内容团队怎样验收

先在独立目录运行 `node verify.cjs`，再检查标题、章节顺序、交互、图片和可选视频能否打开，以及学生单与教师答案是否分开发放。需要核对数学状态时，可以读取 `lesson.json` 的 `checkpoints[].values`，与对应 PNG/SVG 比较。

清单增加 `offlineInteractive: true` 与本地入口 `interactionUrl: "index.html"`，资源均参与文件校验。

清单的 `format` 为 `moonmanim-lesson-pack`，`version` 为 `1`。它是当前交付格式，尚未承诺为长期稳定的平台 SDK。`source.revision` 记录打包时的 Git 提交，`workingTreeDirty` 表示是否存在本地未提交改动；源码压缩包没有 Git 信息时两者为 `null`。`engineSha256` 标识本次实际用于渲染的浏览器引擎，不能据提交号假设它已经重新构建。

`files` 记录清单所列文件的相对路径、字节数和 SHA-256。它不校验清单自身，也不检查额外添加的文件；它用于检查交付完整性，不是数字签名或来源认证。同一引擎、素材、源码状态和标题在相同依赖环境中重复打包，可得到相同清单。

## 收集能验证产品价值的反馈

记录第一次备课耗时、再次改稿耗时、最终使用了哪些文件、哪些材料仍需手工制作，以及学生能否解释 x 与 h 的作用。先建立原有流程的对照记录，再判断是否减少重复工作。仓库的工程测试验证运行正确性，不等于已经证明学习效果或商业需求。
