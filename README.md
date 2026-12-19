# MaTabApp

Guitar and piano songbook. Runs offline; songs stay on your device.

## Install
1. GitHub: create a public repository named `matabapp`.
2. Upload all the files of this folder.
3. Settings > Pages > Branch `main` > Save.
4. iPhone: open `https://YOUR-ACCOUNT.github.io/matabapp/` in Safari.
5. Share > Add to Home Screen.
6. Open it once from the icon, then it works offline.

## Update
1. Upload the changed files.
2. In `sw.js`, change `matabapp-1` to `matabapp-2`, and so on.

## Song format (ChordPro)
    {title: My song}
    {artist: Someone}
    {tempo: 90}
    {time: 4/4}
    {capo: 2}

    {comment: Verse 1}
    [G]Words with [D/F#:2]chords [Em:2]inside

- `[G]` lasts one bar by default.
- `[G:2]` lasts 2 beats.
- Tabs go between `{start_of_tab}` and `{end_of_tab}`.

## Backup
Songs are not in the repository. Use Backup in the app to save or move them.
