# Screenshots

The screenshots show the real Nodus Harmonia desktop application in **English**. They are taken by [`scripts/screenshots.mjs`](../../scripts/screenshots.mjs) from a throwaway profile:

- The pupil and their six weeks of practice are invented.
- The piano is simulated and plays through the same path as a real one.
- No AI provider was contacted; the tutor is shown before a session is requested.

To take them again:

```sh
npm run build
node scripts/screenshots.mjs             # all of them
node scripts/screenshots.mjs home piano  # only some
```

The covers in the pictures are reproductions of works from Wikimedia Commons. Title, author, licence and page of each are listed in [`art.json`](../../public/library/art.json) and in the page of each piece in the app.
