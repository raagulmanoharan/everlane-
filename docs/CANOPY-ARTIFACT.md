# Canopy shading artifact

Overlapping per-tree ground darkening could compound toward black, producing broad dark blobs on slopes. The visual ground multiplier is now clamped to 0.8, while the separate tree-cover value remains available for forest-floor material blending.

Three.js SSAOPass normally uses one solid override normal/depth material, ignoring the alpha mask on foliage sprites. On desktop, the application excludes canopy surfaces only from that AO depth/normal draw and restores them immediately afterward. Trunks, ground and buildings continue to contribute to ambient occlusion; the regular scene and shadow passes still render foliage.

The attached screenshot did not identify a seed or device. A same-seed desktop before/after comparison and a mobile-emulated close-up are recorded as rendering checks, rather than claiming exact reproduction of that specific view.
