# RetroBubble · 古早 iPhone 风聊天主题

给自建 AI 恋人前端（或者任何聊天页面）用的一套怀旧主题，长得像 iOS 5 / 6 那一代：

- **果冻气泡**：上浅下深的渐变、顶上一道玻璃高光、带尾巴。15 种配色，也可以自己挑颜色、调透明度；深色气泡自动换白字。
- **括号动作描写**：`（揉了揉你的头发）` 这种会显示得淡一点，和说的话区分开。
- 蓝灰亮面导航栏、细条纹背景、圆角分组列表、黑色亮面 tab（带发光图标和红点）。
- 那时候的亮面按钮、分段控件、开关、action sheet。
- **滑动来解锁**的锁屏（会显示他最近的消息），还有旧式的输密码键盘。
- 聊天壁纸：默认 / 细条纹 / 亚麻 / 自己的照片；中文字体可以选黑体-简。

全部是 CSS 手画的，**没有用任何图片、图标或字体文件**。纯 HTML / CSS / JS，没有构建步骤，不需要服务器。

![锁屏 / 聊天 / 换了颜色和亚麻壁纸 / 组件](docs/screens.png)

**在线试玩**：https://sylvie0u0.github.io/RetroBubble/ （建议用手机打开）

> 灵感来自 X 上的博主 [Youyu0o](https://x.com/Youyu0o)。只是借了灵感，代码是自己写的。

---

## 试一下

不用装任何东西：下载这个仓库，双击 `index.html` 就能看。

想在手机上看的话，在这个文件夹里起一个小服务器，然后手机和电脑连同一个 Wi-Fi，打开 `http://电脑的IP:8000`：

```bash
python3 -m http.server 8000
```

- 打开时先看到锁屏：把左边的方块往右拖。
- **外观** tab：换气泡颜色（我的、他的分开选）、透明度、壁纸、字体、他的名字。设置存在这台设备的浏览器里。
- **组件** tab：按钮、列表、开关这些长什么样；还能看锁屏和输密码（`1234` 故意算错，可以看看输错时的抖动）。

## 文件

```
index.html        演示页（聊天 / 组件 / 外观三个 tab，加锁屏和输密码）
css/base.css      只管布局
css/retro.css     主题本身：颜色、质感、气泡、锁屏……
js/app.js         气泡配色计算、外观设置、锁屏滑动、演示聊天
docs/screens.png  README 里的截图
```

## 用进你自己的项目

1. **抄 `css/retro.css`**。它直接用类名，没加前缀；要和别的主题共存的话，给每条规则前面加上 `html[data-theme="retro"]` 之类的前缀。
2. **聊天结构**照这个来写（类名对上就能套上样式）：

   ```html
   <div class="msg me"><div class="body">早！<span class="action">（偷偷笑）</span></div><div class="meta">07:50</div></div>
   <div class="msg him"><div class="body">那我去楼下等你。</div></div>
   ```

   `.action` 是括号动作。`js/app.js` 里的 `withActions()` 会把段首、标点或空格后面的 `（…）` / `(…)` 包起来。

3. **气泡颜色**：把 `js/app.js` 里的 `BUBBLES`、`hexHsl()`、`bubbleVars()` 抄过去，然后：

   ```js
   const vars = { ...bubbleVars("me", "sakura"), ...bubbleVars("him", "#34478f", 90) };
   for (const [k, v] of Object.entries(vars)) document.documentElement.style.setProperty(k, v);
   ```

   第二个参数可以是配色名，也可以是 `#rrggbb`；第三个是透明度（30–100）。尾巴是按颜色现画的 SVG，所以任何颜色的尾巴都接得上。

4. **锁屏**：`index.html` 里 `#splash` 那一段，加上 `js/app.js` 里的 `splash` 和下面拖动的那一小段。`<head>` 里的小脚本会在第一帧就把锁屏盖上，免得先闪一下聊天内容。

## 说明

- 这是怀旧风格的仿制，和 Apple 没有任何关系。没有用 Apple 的图片、图标、字体文件或商标图形。"黑体-简"只是在 CSS 里写了字体名，手机上本来有才会用上。
- 只有浅色（那时候没有深色模式）。
- 括号前面紧贴着字的不算动作描写，比如 `他说(笑)`。

## 许可

[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)（署名-非商业性使用）：可以随便改、可以转发，但**要署名**、**不能商用**。

署名的写法，比如：

> RetroBubble by [Sylvie0u0](https://github.com/Sylvie0u0/RetroBubble)，CC BY-NC 4.0（有修改）

细节见 [LICENSE](LICENSE)。
