# Season 3 Level 9 texture sources and licenses

Fetched 2026-11-18 (Asia/Shanghai) for local, offline use in the 逃离地球 level. The game does not load these files from the original hosts at runtime. No paid assets, no logins, and no photographs of real people were used.

## NASA materials

NASA media are generally not subject to copyright in the United States. NASA must be credited as the source, NASA logos/insignia are not used, and this use does not imply NASA endorsement. See:
- https://www.nasa.gov/nasa-brand-center/images-and-media/

### Earth color (Blue Marble land surface, shallow water, and shaded topography)

- Work: NASA Visible Earth item 57752, February 11, 2002. Credit: NASA Goddard Space Flight Center, image by Reto Stöckli (land surface, shallow water, clouds); enhancements by Robert Simmon; additional data USGS EROS (topography), USGS Flagstaff (Antarctica).
- Official item: https://visibleearth.nasa.gov/images/57752/blue-marble-land-surface-shallow-ocean-and-shaded-topography
- Official 2048px JPEG host `eoimages.gsfc.nasa.gov` timed out from this machine, so the file below is the 2048×1024 Public Domain (PD-USGov-NASA) derivative stored on Wikimedia Commons as File:Land_shallow_topo_alpha_2048.png, itself derived from NASA’s Blue Marble mosaic (File:Land_shallow_topo_2048.jpg / Visible Earth 57752). Commons lists Artist: NASA; derivative work by Martin Kraus; License: Public domain.
- Download URL: https://upload.wikimedia.org/wikipedia/commons/2/25/Land_shallow_topo_alpha_2048.png
- Local file: earth-land-shallow-topo-2048.png
- Note: this derivative stores oceans as alpha. At runtime the game composites it over a deep-ocean gradient so sea and ice caps stay visible. That ocean fill is a local composite, not an official NASA ocean-color product.
- The official cloud mosaic (Visible Earth 57747, `cloud_combined_2048.jpg`) was not reachable from the same host, and no modest official equivalent was obtained. Clouds are a procedural layer and are not a NASA cloud map.

### Moon color (LRO / CGI Moon Kit)

- Work: NASA Scientific Visualization Studio, CGI Moon Kit (item 4720). Color map adapted from the Hapke Normalized LROC WAC mosaic; credit NASA’s Scientific Visualization Studio, visualizer Ernie Wright (STC), scientist Noah Petro (NASA/GSFC).
- Official page: https://svs.gsfc.nasa.gov/4720
- Official file used: https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_2k.jpg (2048×1024 JPEG preview of the 2019 color map, longitude 0° at center).
- Local file: moon-lroc-color-2k.jpg
- A small bump map is derived at runtime from this color map’s luminance as a shading aid only. It is not official LOLA elevation data. The 4/16/64 pixels-per-degree displacement TIFFs were not downloaded.

## Poly Haven materials (CC0 1.0)

All Poly Haven assets are licensed CC0 1.0 Universal: https://polyhaven.com/license and https://creativecommons.org/publicdomain/zero/1.0/ — no attribution is required; credit is recorded here anyway. 1K JPEG (or 1K HDR) maps were downloaded from the official `dl.polyhaven.org` URLs and are used unchanged. Normal maps are the OpenGL (`nor_gl`) convention. Color/diffuse maps are sRGB; normal, roughness, and HDR data are treated as linear.

| Local file | Asset | Authors | Source page | Official URL | SHA-256 | bytes |
|---|---|---|---|---|---|---|
| `asphalt-diff.jpg` | Clean Asphalt (diffuse) | Dimitrios Savva | https://polyhaven.com/a/clean_asphalt | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/clean_asphalt/clean_asphalt_diff_1k.jpg | `ddf9224e9cfa3eb2998d9097e4cd34bd3630c85e0e6798e5a0a000415a684083` | 697630 |
| `asphalt-nor.jpg` | Clean Asphalt (normal GL) | Dimitrios Savva | https://polyhaven.com/a/clean_asphalt | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/clean_asphalt/clean_asphalt_nor_gl_1k.jpg | `99cdf6b6f0b8a319d206e1d561bf2a5d9933d8d33e1d685f8e25388101d21310` | 776360 |
| `asphalt-rough.jpg` | Clean Asphalt (roughness) | Dimitrios Savva | https://polyhaven.com/a/clean_asphalt | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/clean_asphalt/clean_asphalt_rough_1k.jpg | `2280be133c104eb04370b625ebcc7f6709d2173b43ae2cd15a0074c26f492bf9` | 641634 |
| `concrete-diff.jpg` | Concrete Floor 01 (diffuse) | Rob Tuytel | https://polyhaven.com/a/concrete_floor_01 | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_01/concrete_floor_01_diff_1k.jpg | `db7c800f1464359b5f359fc743e82ac51b34e014fdfd53844f4af34bb1949229` | 755740 |
| `concrete-nor.jpg` | Concrete Floor 01 (normal GL) | Rob Tuytel | https://polyhaven.com/a/concrete_floor_01 | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_01/concrete_floor_01_nor_gl_1k.jpg | `28be1f6fa82eeab137c84954bf7ea0f5d8a4434352d01c29f15e20926eb7227e` | 909898 |
| `concrete-rough.jpg` | Concrete Floor 01 (roughness) | Rob Tuytel | https://polyhaven.com/a/concrete_floor_01 | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_01/concrete_floor_01_rough_1k.jpg | `f5239e1c6db5f0ddb4c2397e881a5938ab511386aab19a23c20d40f4ab2c181b` | 354529 |
| `wall-diff.jpg` | Concrete Wall 009 (diffuse) | Charlotte Baglioni | https://polyhaven.com/a/concrete_wall_009 | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_wall_009/concrete_wall_009_diff_1k.jpg | `59811fad71658323462287b072eef22ebb857c13bba63eeff34842a4d4dba8fe` | 626688 |
| `wall-nor.jpg` | Concrete Wall 009 (normal GL) | Charlotte Baglioni | https://polyhaven.com/a/concrete_wall_009 | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_wall_009/concrete_wall_009_nor_gl_1k.jpg | `0caa2f8681b5c81de775d32deb6ad0644e9f943015faf42e1e7cccfbd6c5c04f` | 518536 |
| `wall-rough.jpg` | Concrete Wall 009 (roughness) | Charlotte Baglioni | https://polyhaven.com/a/concrete_wall_009 | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_wall_009/concrete_wall_009_rough_1k.jpg | `109424f91c6c385b7c2b5791e2d9f8c9d082d9d5665dae42c35df96410ea05d1` | 766943 |
| `brick-diff.jpg` | Brick Wall 001 (diffuse) | Rob Tuytel (Processing), Dimitrios Savva (Photography) | https://polyhaven.com/a/brick_wall_001 | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/brick_wall_001/brick_wall_001_diffuse_1k.jpg | `6a1233ec0186703de830354d89f122991e61e67fb67e0846c7eaf6c5aefea902` | 574381 |
| `brick-nor.jpg` | Brick Wall 001 (normal GL) | Rob Tuytel (Processing), Dimitrios Savva (Photography) | https://polyhaven.com/a/brick_wall_001 | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/brick_wall_001/brick_wall_001_nor_gl_1k.jpg | `8afbe3919308b168a6b7235fe7b930f670cfffa1a34de39ee790d55c9d7bda09` | 295279 |
| `brick-rough.jpg` | Brick Wall 001 (roughness) | Rob Tuytel (Processing), Dimitrios Savva (Photography) | https://polyhaven.com/a/brick_wall_001 | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/brick_wall_001/brick_wall_001_rough_1k.jpg | `a23342b02e6c5af106aaece16130aa9153a801cb1a84d5f3e0d06ce248677f38` | 211093 |
| `metal-diff.jpg` | Metal Plate (diffuse) | Rob Tuytel | https://polyhaven.com/a/metal_plate | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate/metal_plate_diff_1k.jpg | `c6b6739eac2c75ccc898e753d7833df24eafbdb9aa92fb6eabfb92abd1a680a5` | 692234 |
| `metal-nor.jpg` | Metal Plate (normal GL) | Rob Tuytel | https://polyhaven.com/a/metal_plate | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate/metal_plate_nor_gl_1k.jpg | `994f851a84d52b51e97906021a1b7070ee6eac9a789fef041132268de47d8e6b` | 770307 |
| `metal-rough.jpg` | Metal Plate (roughness) | Rob Tuytel | https://polyhaven.com/a/metal_plate | https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate/metal_plate_rough_1k.jpg | `756308485ce742a52831453c296452f48cf0adead7d85adfffd34c08dce23ec1` | 775206 |
| `dikhololo-night-1k.hdr` | Dikhololo Night 1K HDRI | Greg Zaal | https://polyhaven.com/a/dikhololo_night | https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/dikhololo_night_1k.hdr | `6861489f983cdc0c22435b781a3487171bd25f25f9cc52c46ac402d48e08249e` | 1745132 |

### Local hash: `earth-land-shallow-topo-2048.png`
- SHA-256: `8b7f1c375be1c6992cc64292e509e9666d6d67c594a06cd58504a3a21ec3c0cd`
- Bytes: 1654013
- NASA Blue Marble derivative

### Local hash: `moon-lroc-color-2k.jpg`
- SHA-256: `f7130a1822681fa7512d7dcfd40db8c10b9ba4f06777910348698260ed7a2170`
- Bytes: 457942
- NASA SVS CGI Moon Kit 2k color

The `dikhololo-night-1k.hdr` file MD5 is `4a760813214ec4d97da8e1739bb616a5`, matching the official Poly Haven API `files/dikhololo_night` 1K HDR checksum.

## Other code

- `lib/RGBELoader.js` is the r160 `examples/jsm/loaders/RGBELoader.js` from the Three.js project (MIT), matching `lib/three.module.js` revision 160. Official source: https://github.com/mrdoob/three.js/blob/r160/examples/jsm/loaders/RGBELoader.js — the import was changed locally from `three` to `./three.module.js` so it loads with this repo’s module path. No other logic was changed.

## Gaps

- Official NASA cloud mosaic was not obtained; clouds are procedural.
- Official LOLA displacement maps were not obtained; moon bump is a luminance derivative.
- Earth oceans in the stored PNG are alpha and are filled locally at runtime.
- Characters, trains, cars, shops, and lava are original procedural models with these materials, not photogrammetry or photographs of real people.
