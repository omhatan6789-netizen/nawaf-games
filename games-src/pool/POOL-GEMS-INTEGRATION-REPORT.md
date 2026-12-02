# Pool cues + gems integration

This archive is based on `nawaf-games-pool-integrated(3).zip`.

Merged:
- Updated cue catalogue and custom cue sprite renderer.
- New cue PNG assets and horror-girl sound effect.
- Updated pool sound engine, items shop, and PoolGame effects/rewards.
- Gems balance and unlocked-cue persistence/callbacks added to the existing App integration.

Preserved:
- Existing App room/WebSocket integration and `pool_` start parameter flow.
- Existing pool server, physics, preview component, and WebP table/background assets.
- Existing no-room-code/no-download UI integration; the update's legacy App.tsx was not copied.

Compatibility fix:
- Updated PoolGame image imports point to the existing `.webp` assets, not missing `.jpeg` files.

Validation:
- Checked that relative imports resolve to files in this archive.
- A full TypeScript/Vite build could not be completed in this environment because dependency installation timed out; `vite/client` was unavailable to `tsc`.
- This ZIP has not been deployed to Render or tested inside Telegram.
