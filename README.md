# PIGLO Product Studio

PIGLO 智能画笔清洗设备的交互展示。浏览器使用 Three.js 直接加载分件 GLB。包括晨曦白与曜影黑两种配色、可连续调节的爆炸视图、内部视图、八个组件热点、五种材料和五个相机预设，以及可逐段查看的画笔清洗与倒仓演示。

[打开在线展示](https://jjzhang0.github.io/26BPA_PIGLO_TECH/) · [观看清洗循环](https://jjzhang0.github.io/26BPA_PIGLO_TECH/#cycle)

## 运行

需要 Node.js 20.19+（20.x）或 22.12+ 及 npm。在本目录运行以下命令。

```sh
npm ci
npm run dev
```

打开终端显示的本机地址，通常为 http://127.0.0.1:5173/ 。启动后，本站的模型、图片和渲染库均由本地服务器提供。桌面与移动浏览器需要支持 WebGL 2。若图形上下文不可用，页面提供工作室渲染图及 GLB 下载入口。

```sh
npm run build
npm run preview
```

生产构建位于 `dist/`。资源使用相对路径，可将该目录托管在静态服务器的根目录或子目录。

## GitHub Pages

仓库使用 GitHub Actions 发布静态站点。推送到 `main` 会执行 `npm ci` 和 `npm run build`，并将 `dist/` 部署到 Pages。也可以在 Actions 中手动运行 **Deploy PIGLO to Pages**。

## 清洗与倾倒演示

在本地网站打开 `/#cycle`，或选择 **Cleaning cycle**。演示按 24 秒压缩时间播放，可暂停、重播、拖动时间轴，或点选 Insert / Wash / Settle / Extract / Empty 查看相应的动作。可随时切换群青、赭红或翠绿，比较笔尖、洗液和最终色块的变化。选择减少动态效果的设备会先显示暂停画面。

1. 带颜料的画笔穿过上方环形清水仓的中央通孔，笔尖进入下层工作水。
2. 下置叶轮转动，笔尖褪色，颜料从笔毛周围扩散。上层独立水体保持清澈。
3. 搅动减弱，较重的颜料颗粒向下移动，在底部集色抽屉内堆积。
4. 抽屉从机身左端滑出，抬起并倾倒；色块落入外部收集杯，空抽屉随后归位。单独查看维护动作可以直接打开 `/#empty-drawer`。

演示使用可复现的粒子轨迹和着色变化。24 秒是展示时长，真实颜料的悬浮、沉降速度和分离效果仍需实物测试。收集杯与画笔为网页演示道具。

## 浏览与操作

- 在模型区域拖动旋转，滚轮或双指捏合缩放。相机栏可以切换正面、顶部、侧面、斜视和内部视角；右侧圆形箭头恢复初始镜头。键盘焦点在画布上时，可用方向键旋转，用加减键缩放。
- 选择 **Exploded view** 播放分解过程。进度条可在任意阶段停住或反向移动；**Assembled** 将组件复位。标注位置跟随各自的模型节点。
- **Hotspots** 显示可点击的检查点。点击模型部件、标注或下方组件列表会聚焦并显示说明。选择内部组件时，外壳打开。点击画布空白处或关闭组件可退出检查。
- 在 **Smart rotary control** 中选择 **Turn dial**，预览旋钮的三个角度与灯环状态。
- **Materials** 可逐一查看 ABS、PC、PP、铝合金及硅胶，选中的材料会在相关零件上高亮。PP 和密封件会打开内部视图。
- **Product finish** 色样和 **Color collection** 展示卡均可切换实时配色。自动旋转可在底栏开启，操作完成并静置后继续。系统偏好减少动态效果时，镜头和装配切换立即完成。

## 资产与模型比例

| 路径 | 内容 |
| --- | --- |
| `public/models/piglo.glb` | 独立零件、材料与层级齐全的交互模型 |
| `assets/blender/piglo.blend` | Blender 4.3.2 可编辑源文件 |
| `scripts/generate_piglo.py` | 从参数化几何重建模型并导出 GLB |
| `scripts/render_studio.py` | 从 Blender 源模型重绘主图、特写、配色与材质样片 |
| `public/images/` | 14 张本地 WebP，含上层清水仓、下置叶轮剖面和抽出集色仓特写 |
| `src/viewer.js` | 渲染、轨道相机、分解动画、选取、材质和投影标注 |
| `src/cleaning-cycle.js`、`src/cycle-panel.js` | 画笔、颜料扩散与沉降、抽屉倾倒、进度和颜料色选控件 |
| `src/catalog.js` | 部件、材质、功能说明 |
| `src/main.js`、`src/styles.css` | 页面、交互状态与响应式布局 |

模型按参考图取相对比例，宽 × 深 × 高约为 **4.578 × 2.045 × 2.631**，单位为任意建模单位。Blender 中 Z 向上、−Y 向前，GLB 导出后 Y 向上、+Z 向前。

`PIGLO_ROOT` 包含 13 个组件组。上层环形清水仓（`Water_Reservoir`）、下层洗液（`Wash_Zone`）、下置叶轮（`Lower_Agitator`）和底部集色抽屉（`Sedimentation_Tank`）分别建模。上下液体使用独立材质。抽屉面板、指扣、托盘和五色沉积共同移动，沿 −X 方向抽出 1.85 个建模单位后完全脱离机身。实时演示在网页中驱动这些节点，并加入画笔、粒子与收集杯。

内部组件为概念设计。PP 无纺滤材是待测试的候选材料，旋钮档位为交互演示状态。比例、容量、清洗性能及水路结构需结合实际工程设计和测试确认。

## 重建模型与渲染

运行网站只需前端依赖。修改模型时，使用 Blender 4.3.2 或兼容版本，在项目目录执行以下命令。生成操作会更新同名模型文件，编辑过的源模型请先另存。

```sh
blender --background --factory-startup --python-exit-code 1 --python scripts/generate_piglo.py
blender --background assets/blender/piglo.blend --python-exit-code 1 --python scripts/render_studio.py
```

如只重绘旋钮特写，可在第二条命令末尾附加 `-- detail-control`。macOS 可使用已安装的 Blender 应用包中 `Contents/MacOS/Blender` 可执行文件的完整路径。
