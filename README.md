# 雾港回声 · 03:17

[手机或电脑直接试玩](https://lihui88-a11y.github.io/fogbound-0317/)　·　[下载 Android 试玩包](https://github.com/lihui88-A11Y/fogbound-0317/releases/download/v1.0.0/fogbound-0317.apk)

![月光下的雾港灯塔与木栈桥](docs/cover.png)

十七年前，江遥的母亲熄灭了灯塔，随后失踪。拆塔前夜，一盘旧磁带在夹墙里被发现。此刻，一艘满载工人的船正在岔口等她开灯。

《雾港回声》是一款中文第一人称 3D 悬疑解谜游戏。本次发布的序章有三个机关、一次引航抉择、两个可重玩的结局和一段隐藏尾声。

## 如何游玩

用支持 WebGL 2 的浏览器打开试玩链接。画面会随手机横竖屏调整。初次联网加载并完成缓存后，可以离线重开。进度只保存在当前浏览器或应用里。

- **iPhone**　使用 Safari 打开，也可以通过分享菜单添加到主屏幕。当前版本提供网页应用，未提供原生 IPA。
- **Android**　可用 Chrome 试玩，或从本仓库的 Releases 下载离线 APK。测试包使用本地测试签名，需要支持 WebGL 2 的 Android System WebView。
- **电脑**　用键鼠控制，或直接点击任务自动前往。

| 动作 | 手机 | 电脑 |
| --- | --- | --- |
| 移动与环视 | 左下摇杆，滑动场景 | WASD，拖动画面 |
| 寻路 | 点击左上任务或金色菱形 | 空格 |
| 检查设备 | 靠近后点互动 | E |
| 读取纸船 | 靠近后点拾取 | F |
| 查看日志与暂停 | 右上角书本和暂停键 | J、Esc |

纸船记录了江遥的童年。想听完整的故事，可以在离开栈桥前先找第一艘。所有声音线索也有文字提示，静音仍可通关。

## 运行与构建

需要 Node.js 22.12 或更新版本和 npm。

```sh
npm ci
npm test
npm run dev
```

运行 `npm run build` 生成可独立托管的 `dist/`，再用 `npm run preview` 本地预览。生产包按内容生成离线缓存版本，部署到 HTTPS 后使用。GitHub Pages 的静态文件位于 `gh-pages` 分支。

如需打包安卓应用，在 JDK 17、Android SDK Platform 35、Build Tools、zip、unzip、OpenSSL 可用且已设置 `ANDROID_HOME` 的环境中执行以下命令。

```sh
npm run build
bash scripts/build-android.sh
```

产物位于 `android/build/fogbound-0317.apk`。脚本在本机单独生成并保留测试签名。不同签名的 APK 无法直接覆盖安装，请保管好自己的签名文件。

## 项目说明

- `src/story.js` 维护剧本、引航规则和机关判定。含结局剧透。
- `src/main.js` 负责输入、镜头、存档与场景切换。`src/walk.js` 负责移动、碰撞与 A* 寻路。
- 灯塔、海面、极光、植被、纸船和渡船由 Three.js 几何体与着色器实时绘制。交互音效用 Web Audio 生成。
- [Three.js](public/three-license.txt) 使用 MIT 许可。标题为 [Ma Shan Zheng](public/fonts/ma-shan-zheng.txt) 的四字子集，遵循 SIL OFL 1.1。

本作中的海图、潮位、钟讯及引航规则均为虚构的解谜设定。
