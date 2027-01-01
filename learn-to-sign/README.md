# Learn to sign

ASL basics: 136 signs, the alphabet and numbers, as a web page and a Google TV app.

- `web/`: the web page. Looking up and checking signs with Claude only works inside claude.ai.
- `tv/`: the TV app's source.
- `Learn-to-sign-TV.apk`: the TV app, ready to install.
- `signs/extra.json`: signs added after the app was made. The TV reads this file from `main`.

## Adding signs

Add a lesson to the end of `signs/extra.json`, run `npm test`, and merge to `main`. The TV checks when it opens and every six hours, and keeps what it found for offline use. Each lesson gets its own day after the numbers week. Don't rename a lesson once it's out, because the TV would treat it as a new one.

A step is `[right hand, left hand, seconds]`. The left hand can be `0` (not used) or `"m"` (mirrors the right). A hand is `[shape, x, y, z, part, fingers point, palm faces]`.

A sign can also have `"brows": "up"`, `"down"` or `"relaxed"`. Without it, question words get down and everything else relaxed.

## Updating the TV app

TVs download `tv-update.json` from `main` and switch to it while the home screen is idle, so most changes need no reinstall. After changing anything in `tv/assets/`:

1. Raise the number in `tv/assets/version.js`. TVs ignore an update that isn't higher than what they have.
2. Run `node tv/make-update.js`, then `npm test`, and merge to `main`.

If an update fails to start, the TV goes back to the version that came with the install. Changes to `AndroidManifest.xml`, `res/` or `src/` need a new install.

Anyone who can change `main` can change the app on the TV.

## Building the TV app

`KEYSTORE=/path/to/tv.keystore KEYSTORE_PASS=... sh tv/build.sh`

The signing key is not in this repo and shouldn't be added. Updates only install over the old app when signed with the same key.

## Good to know

The signs were checked against written descriptions, not by a fluent signer.

Some hand drawings are adapted from handsign-multilingual (BSD licence, notice in `web/hands.js`). The TV font is Rubik (`tv/assets/Rubik-LICENSE.txt`).
