<div align="center">

# Polar Studio · 极地工作室

**一片能走进去的冰湖，一座可以亲手打光的剧场。**

An interactive Arctic portfolio by Zhao Yue. Step onto the lake, light a stage and meet the bear at the window.

[**进入冰湖 · Visit the studio**](https://939027901-ship-it.github.io/polar-studio/)　 /　 [**旋转模型 · Motion demo**](https://939027901-ship-it.github.io/polar-studio/lab/)　 /　 [离线版 · Download](https://github.com/939027901-ship-it/polar-studio/releases/latest)　 /　 [English](#english)

[![一只北极熊捧起鱼，抛向空中再用两只前掌接住。点击前往工作室观景窗。](docs/window.gif)](https://939027901-ship-it.github.io/polar-studio/#studio/window)

</div>

## 从窗外的熊开始

在[工作室的观景窗](https://939027901-ship-it.github.io/polar-studio/#studio/window)点一下望远镜，再点熊右手边的鱼篓。它会把鱼捧给你看。这时再点一下熊，它会临时加一段抛接。

想看清动作，可以打开[《北极熊的午餐》](https://939027901-ship-it.github.io/polar-studio/lab/)，把时间拖到 **4.63 秒**，转到侧面。此时鱼还在空中，熊掌已经张开，准备接住它。按逗号和句号键可以前后步进，每次 1/60 秒。

[![进入冰湖，走进雪山前的工作室](docs/lake.jpg)](https://939027901-ship-it.github.io/polar-studio/)

| 去哪里 | 可以试试 |
| --- | --- |
| [冰湖](https://939027901-ship-it.github.io/polar-studio/) | 按空格让熊跳起，观察脚下的裂纹、冰块翻转和入水后的倒影。 |
| [舞台近景](https://939027901-ship-it.github.io/polar-studio/#studio/stage) | 移动指针调度四盏灯，按住聚光，看看侧幕上的光怎样改变山的远近。 |
| [金标视觉库](https://939027901-ship-it.github.io/polar-studio/#atlas) | 从 335 个视觉要点里查找三分法和黄金分割，在同一张照片上切换网格。 |
| [舞美作品集](https://939027901-ship-it.github.io/polar-studio/#stage) | 从《农庄馆客人》开始，看同一座玻璃房子如何在正面光与逆光里变换空间。 |
| [影像典藏](https://939027901-ship-it.github.io/polar-studio/#gallery) | 试着搜索「建筑」或「人像」，点开画面查看光影分析与署名。 |

[![月亮、纱幕、四盏可调度的舞台灯和一条小船](docs/stage.jpg)](https://939027901-ship-it.github.io/polar-studio/#studio/stage)

## 拆开一个动作

| 细节 | 实现 | 可以验证什么 |
| --- | --- | --- |
| 把鱼抛起来 | [动作时间](src/supper.js) · [鱼与手掌](src/creel.js) | 抛接占用额外的两秒。鱼沿抛物线飞行，前掌有独立的回落和缓冲。 |
| 毛发跟随手臂 | [坐姿模型](src/visitorModel.js) · [毛发](src/pelt.js) | 用三角形和重心坐标记录毛根，动作变化时重新计算贴合点。 |
| 对上熊的视线 | [互动状态](src/floe.js) · [视窗投影](src/optics.js) | 在广角画面的边缘，点击位置也和渲染出来的鱼篓对齐。 |
| 一脚踩破冰 | [裂纹和冰片](src/icePieces.js) · [出入水](src/iceLead.js) | 裂纹和有厚度的冰片共用边界，碎片的形状与裂开的地方对应。 |
| 接住再咀嚼 | [颌部网格](src/expression.js) · [姿态测试](tools/verify-fishing.mjs) | 在关键姿态上检查上下唇、舌头及下颌的相对位置。 |

## 在自己电脑上运行

想直接体验，可以[下载单文件演示](https://github.com/939027901-ship-it/polar-studio/releases/download/v1.0.0/polar-studio-motion.html)，用浏览器打开。三维模型和动画都在文件里，约 3.5 MB。想以后回来对照源码，可以点右上角的 **Star** 收藏。

默认分支提供独立的北极熊动作演示、核心交互模块与测试。[完整网站](https://939027901-ship-it.github.io/polar-studio/)和大体积媒体保存在 [`gh-pages` 分支](https://github.com/939027901-ship-it/polar-studio/tree/gh-pages)。只下载演示时使用下面的命令。需要 Node.js 22 或更新版本、npm 和支持 WebGL 2 的浏览器。

```sh
git clone --single-branch --depth 1 https://github.com/939027901-ship-it/polar-studio.git
cd polar-studio
npm install
npm test
npm start
```

打开终端显示的地址。调节速度、拖动进度条或切换抛鱼、招手和捉迷藏。系统启用减少动态效果时，演示从静止姿态开始。

## English

I'm Zhao Yue. My background is in stage design and multimodal visual evaluation. This is a small experiment in how a character responds to a visitor.

Try the [window encounter](https://939027901-ship-it.github.io/polar-studio/#studio/window). Zoom in with the telescope, tap the basket, then tap the bear while it offers the fish. In the [standalone Three.js demo](https://939027901-ship-it.github.io/polar-studio/lab/), drag to orbit, slow playback to ¼ speed, or step through the catch with the comma and period keys. The controls support English and Chinese.

The [pose function](src/supper.js) inserts a two-second catch into a longer movement. The fish leaves the paws at 4.17 seconds and reaches its apex at 4.63. The [tests](tools/verify-window.mjs) also cover a late response, returning to the window and reduced motion.

For offline viewing, [download one self-contained HTML file](https://github.com/939027901-ship-it/polar-studio/releases/download/v1.0.0/polar-studio-motion.html) and open it in a browser with WebGL 2. To change the animation, use the commands above with Node.js 22+ and npm. The [published site](https://github.com/939027901-ship-it/polar-studio/tree/gh-pages) lives on a separate branch so the demo can be cloned without the media archive.

If you’d like to come back to this study, **Star** the repository. If a gesture behaves differently on your device, [tell me what you saw](https://github.com/939027901-ship-it/polar-studio/issues).

## Credits · 署名

Polar bear base mesh by [Mint](https://mint.gg/free-3d-models/polar-bear) under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Adapted for the pose, facial movement and fur in this project. [Three.js](assets/vendor/THREE-LICENSE.txt) is distributed under the MIT license.

[素材与组件](https://939027901-ship-it.github.io/polar-studio/assets/credits.txt) · [音乐](https://939027901-ship-it.github.io/polar-studio/assets/music/credits.txt) · [Wikimedia Commons](https://939027901-ship-it.github.io/polar-studio/assets/photography/commons.txt) · [Unsplash](https://939027901-ship-it.github.io/polar-studio/assets/photography/credits.txt)

© Zhao Yue. Original code, portfolio work and images retain their respective rights. Third-party material remains subject to its own terms.
