# 第三方与字体

路人的日程和路线是项目里写的，不调用外部模型，也不把任何人的资料送出去。人物、路面、人行道、墙面、窗套、树、长椅、路灯和盆栽用的是下面这些可再分发的文件，都放在 `public/assets`，不从别人的网站临时拉。完整名单见 `public/assets/MANIFEST.json`。

这仍然不是照片，也不是整座真实城市。扫描模型和贴图只覆盖这条街上看得到的一层。

## 人物

Microsoft Rocketbox，MIT，版权 2020 Microsoft。许可全文在 `public/assets/legal/rocketbox-MIT.md`，上游仓库是 <https://github.com/microsoft/Microsoft-Rocketbox>。

仓库里的五个 glb 来自公开转换包 <https://huggingface.co/datasets/codepawl/rocketbox-avatars-glb>（meshopt + WebP），对应原始编号：

| 文件 | 模型 |
| --- | --- |
| `public/assets/people/business-male-01.glb` | m005 |
| `public/assets/people/business-female-01.glb` | f014 |
| `public/assets/people/gardener-male-01.glb` | m106 |
| `public/assets/people/delivery-male-01.glb` | m112 |
| `public/assets/people/chef-female-01.glb` | f110a |

这些文件没有动作片段。走路、坐下、看东西、做事是程序按 Bip01 骨骼转的，所以姿势比动作捕捉僵。载入失败时退回简化人体，并在画面上说明。

## 扫描模型和贴图

Poly Haven，CC0 1.0，<https://polyhaven.com/license>。用到的名字：

- 路面 `asphalt_03`（diff / nor / arm，1k）
- 人行道 `herringbone_concrete_tile`
- 砖墙 `brick_wall_02`，抹灰 `plastered_wall_05`
- 公园地面 `brown_mud_leaves_01`
- 立面套件 `modular_urban_apartments_facade` 的 `window_centered_large_02`、`door_centered_small_01`、`base_standard_01`、`cornice_standard_standard_01`
- 树 `quiver_tree_02`，简化后的 `public/assets/models/quiver-tree.glb`（约 2.4 万面）。这是箭袋树的扫描，不是梧桐，树冠也不像照片里的阔叶行道树
- 灌木 `shrub_03`，长椅 `painted_wooden_bench`，路灯 `street_lamp_01`，盆栽 `potted_plant_02`

## 仍然是程序几何

- 车。没有把许可说不清的车辆模型打进仓库。车身、玻璃和轮子还是盒子和圆柱。
- 车道虚线、斑马线、商店雨篷和招牌字。
- 楼的主体是一个有厚度的体块，窗和门是套件贴在表面上。商店里面不能走进去。社区活动室的墙用了抹灰贴图，地板仍是生成的木纹。
- 喷泉、园区小路和门口栏杆。
- 天空是 Three.js 的大气散射，不是实拍天空盒。

## 车辆为什么空着

找过公开的轿车 glb。能下到的文件要么是玩具比例，要么许可是“在我们有权的范围内”，要么来自没有具名作者、一次放出大量模型的新站点。这些都不算许可清楚，所以没有收进仓库。

## 字体

`public/fonts/CityHan.woff2` 是从本机已安装的 **Droid Sans Fallback**（`DroidSansFallbackFull.ttf`）裁出来的子集，只保留界面和招牌用到的字。上游字体以 Apache License 2.0 授权，全文见 `public/fonts/Apache-2.0.txt`。

“Droid”是 Google 的商标，只用来说明字体来源，不是本站的名字。产品名是「自由城市」。

裁字命令大致是：

```bash
pyftsubset DroidSansFallbackFull.ttf --text-file=scripts/font-chars.txt \
  --flavor=woff2 --output-file=public/fonts/CityHan.woff2
```

字体文件大约 38 KB。如果这个文件没有加载成功，页面会退回系统里的 Droid Sans Fallback，再退回无衬线字体。没有把 GPL 的文泉驿字体打进仓库。

## 代码依赖

运行和构建用到的库都在 `package.json` 里，随各自的开源许可证发布，主要包括：

- Three.js、React、Express、ws：MIT
- Vite、TypeScript、Vitest、Tailwind CSS、tsx：MIT
- Playwright（仅测试）：Apache-2.0

没有付费素材，也没有需要账号的在线服务。
