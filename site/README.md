# Soundings landing page

The web page for [Soundings](https://github.com/dhruva137/soundings), a free Windows app that shows what fills a PC.

Live at: https://soundout.vercel.app

It is plain HTML, CSS and JavaScript. There is nothing to build, and the page loads nothing from other sites.

## What is real and what is not

- The disk map in the page works, but its drive is made up. Every name and size is in `drive.js`.
- The ring layout, the colours and the colour rules follow the app's own code in version 0.2.0 (`src/sunburst.js` and `src/core.js`). The marked line beside the map and the zoom animation belong to this page, not to the app.
- The page describes version 0.2.0, the latest public release. The privacy section comes from reading that version's source.
- The statement that the installer is unsigned comes from its file header, which has no signature entry. The checksum is the one published with the release.

## Run it

From the root of the repository:

```
python -m http.server 4791 --directory site
```

Then open http://localhost:4791. Opening `index.html` straight from the disk will not work, because browsers block JavaScript modules there.

## Put it online

On Vercel, set the root directory to `site`, choose "Other" as the framework, and leave the build command and output directory empty. `vercel.json` only adds security headers.

The app's build does not read this folder. Tauri takes the app's window from `src/`.

## When a new version of the app comes out

Search `index.html` for `0.2.0` and for the checksum, then update the download links, size, date and any feature or privacy text that changed.

## Limits

- The Shortlist button only changes the page. It cannot open File Explorer.
- The map needs JavaScript. The rest of the page does not.

## Licence

MIT, the same as the app (see `LICENSE` in the root of the repository). The Barlow font in `fonts/` has its own licence, the SIL Open Font License, in `fonts/OFL.txt`.
