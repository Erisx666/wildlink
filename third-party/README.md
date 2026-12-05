# Murmuration study: sources and licenses

The separation/alignment/cohesion distance-weighting in `murmuration-core.js` is adapted from Three.js `examples/webgl_gpgpu_birds.html` (mrdoob/three.js, MIT). The original GPU neighbourhood scan is replaced with a CPU spatial grid; predator repulsion is replaced with a delayed mouse-leader path. The ribbon field, sparse point rendering, interface and colour treatments are original WildLink work.

Source reviewed 2026-12-05: https://github.com/mrdoob/three.js/blob/dev/examples/webgl_gpgpu_birds.html
License: [three-LICENSE.txt](three-LICENSE.txt)

The original genart-ops skill (0xDarkMatter/claude-mods, MIT) was used as a creative coding guide, covering flow fields, seeded generation and WebGL shader structure. It is a development aid, not a runtime dependency.
https://github.com/0xDarkMatter/claude-mods/tree/main/skills/genart-ops

This is an artistic simulation of a flock, not reconstructed positions or measured behaviour of real birds. No external assets, accounts, telemetry or runtime network calls are needed by the standalone study.
