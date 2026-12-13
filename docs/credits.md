# Lantern Worlds credits

## Surfaces and distant scenery

The architecture, fittings, props, terrain, plants and lighthouse are original geometry constructed in TypeScript. A photographic environment provides the sky and distant coastline. The ocean, basin, deck, lighthouse and foreground rocks have geometry in the scene.

The [Poly Haven CC0 license](https://polyhaven.com/license) covers the following source assets. The texture maps were converted from 1K JPEG to WebP for distribution. Normal maps use OpenGL orientation. The packed ARM channels contain occlusion, roughness and metallic data. Shaders combine the scanned maps with world-space wear, grouting, water and painted markings.

| Local file prefix | Source |
| --- | --- |
| coast.hdr | [White Cliff Top, 2K Radiance HDR](https://polyhaven.com/a/white_cliff_top) |
| wall | [Concrete Layers](https://polyhaven.com/a/concrete_layers) |
| floor | [Concrete Wall 006](https://polyhaven.com/a/concrete_wall_006) |
| wood | [Old Wood Floor](https://polyhaven.com/a/old_wood_floor) |
| rock | [Coast Rocks 02, surface maps](https://polyhaven.com/a/coast_rocks_02) |
| grass | [Sparse Grass](https://polyhaven.com/a/sparse_grass) |
| wear | [Painted Concrete](https://polyhaven.com/a/painted_concrete) |
| crack | [Cracked Concrete](https://polyhaven.com/a/cracked_concrete) |

The station bake script in examples/tide/bake.ts generates the lighting binary.

## Akane Shrine

The forest terrain, trees, lanterns, approach, pagoda, gates and prayer hall are built in code. The sky and three texture sets under `examples/grove` use [Poly Haven's CC0 assets](https://polyhaven.com/license). The woods and paving also reuse the station's wood and concrete sets. The sky is rotated and graded in the material.

| Local file prefix | Source |
| --- | --- |
| sky.hdr | [Qwantani Sunset (Pure Sky)](https://polyhaven.com/a/qwantani_sunset_puresky) |
| bark2 | [Bark Brown 02](https://polyhaven.com/a/bark_brown_02) |
| moss | [Mossy Rock](https://polyhaven.com/a/mossy_rock) |
| forest | [Forest Floor](https://polyhaven.com/a/forest_floor) |

## Sound

Lantern’s menu effects come from short bursts of filtered noise, shaped into wooden taps, brush sweeps, and thuds. They require no external sound files.

The engine’s embedded sound data contains edited CC0 field recordings and sound effects. The engine selects randomized contacts and varies playback speed, early reflections, level and stereo position. Wind, movement friction and ventilation are filtered noise. The engine synthesizes the coin, bell, sleeve and clap effects during the shrine offering.

- [Stone and sand steps by Fantozzi, edited by qubodup](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone)
- [Wood, stone, leaves and gravel by TinyWorlds](https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud)
- [Splashes by ezwa, edited by qubodup](https://opengameart.org/content/6-short-water-splashes)
- [Forest bird calls by pauliuw](https://opengameart.org/content/forest-bird-sounds)
- [River ambience by RandomMind](https://opengameart.org/content/sea-and-river-wave-sounds)

## Travel atlas

The two-island ink illustration in the travel menu was created with the built-in image generator. The action icons are original SVG. Canvas code generates the masks for ink, paper and brushwork.

## Runtime

Lantern and Three.js use the MIT license. Anton, Oswald and Manrope use the SIL Open Font License. The build includes their full license texts alongside these credits. These third-party licenses apply only to their respective components.
