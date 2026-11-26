# src — 球面六边形网格

| 文件 | 作用 |
|---|---|
| `hexsphere.js` | 纯 JS，无依赖：`icosphere`、`tangentFrame`、`buildCells`、`emitHex`、`buildPlanetGeometry`。返回合并好的 `Float32Array` |
| `planet.vert` | 顶点着色器：海面径向正弦位移，算 `vTop = step(0.7, dot(normal, position))` |
| `planet.frag` | 片元着色器：陆地按高程四段配色，侧壁取沙色压暗；海面按菲涅耳边缘提亮 |
| `vendor/` | 上游原文，只作对照，不参与运行 |

`planet.vert` 与 `planet.frag` 跟 `demo/index.html` 里的 `VS`、`FS` 常量是同一份文本，改一处要同步另一处。

## 缓冲布局

每顶点 7 个 float，28 字节：

| 偏移 | 属性 | 类型 | 含义 |
|---|---|---|---|
| 0 | `aPos` | vec3 | 世界坐标，单位球半径附近 |
| 12 | `aNor` | vec3 | 面法线，逐三角形展开，因此是平的 |
| 24 | `aType` | float | 0 海面，1 陆地 |

绘制只有一句：

```js
gl.drawArrays(gl.TRIANGLES, 0, vertexCount);
```

顶点按三角形展开（不共享索引），所以没有索引缓冲，也没有 `ELEMENT_ARRAY_BUFFER`。代价是顶点数约为共享写法的 2 到 3 倍，换来的是平面着色与稳定的顶/侧判定。

## 几何从哪来

1. 十二面体不对，是二十面体：12 个顶点、20 个面，每面按行数 `rows` 打三角网格，顶点归一化到单位球。
2. 每个顶点收集它所属的面，取这些面的重心（同样归一化），按切平面角度排序，得到一块 5 边形或 6 边形的二维轮廓。
3. 轮廓沿径向挤出：顶盖扇形 + 一圈侧壁，底半径与顶半径分开给，海面格压到 0.988 到 0.994，陆地格从 0.9988 长到 `1 + 高度`。
4. 所有三角形写进同一个数组。海面与陆地在同一缓冲里，靠 `aType` 分开着色，所以还是 1 次绘制。

高度来自 `fbm(center * 5, 4)`，与上游一致；海陆判据是 `fbm(center * 2.1, 3) > ocean`。

## 与上游的三个差异

| 上游 | 本条目 | 为什么 |
|---|---|---|
| `THREE.IcosahedronGeometry(1, detail)` | 手写 `icosphere(rows)`，同样按行细分 | demo 不能引 three.js；网格拓扑与顶点数（10·d²+2）对齐 |
| `ExtrudeGeometry` + `mergeGeometries` | `emitHex` 直接写三角形 | 省掉 Shape 与三角化，构建期更快；少了 bevel，本来也没开 |
| `material.onBeforeCompile` 注入 three 的 chunk | 独立 `#version 300 es` 着色器 | 没有 three 的 shader chunk 可注入，逻辑照搬：同一个正弦波、同一个四段配色 |

## 移植到 three.js 时

`buildCells` 与 `fbm` 可以直接用。`buildPlanetGeometry` 的输出可以塞进 `BufferGeometry` 的 `position`、`normal`、`type` 三个属性，但要注意 three 的 `mergeGeometries` 要求属性集合一致，且构建期是同步的，在点击事件里重建会掉帧。

`onBeforeCompile` 的注入点依赖 `#include <begin_vertex>` 与 `#include <color_fragment>` 两个 chunk 名。three 改版时这两个名字如果变，替换会静默失败：着色器照样编译通过，海面却不再起伏。
