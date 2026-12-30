# Piso render checksums

Written by scripts/render-piso.cjs at the end of every run; do not edit by hand.
lib/theme/piso.test.ts fails if a committed render no longer matches its md5, or if the
--coin token of app/globals.css is not the average below, so re-run the script after any
change to the treatment and commit this file with the renders.

- `0f49380a9e73d39a8aef22b352764268` public/piso/coin-56.webp
- `bf16fa864f27f2a2da58605062695ff5` public/piso/coin-112.webp
- `0343cbc5430a553ad34508e7d75242b3` public/piso/coin-168.webp

The photograph's average silver: rgb(107, 118, 120), which is --coin: oklch(0.5573 0.0136 209.8)
