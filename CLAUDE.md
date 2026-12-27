# 野帳 — Fieldnotes（切り絵版）作業メモ

## TOPの切り抜きに出す「ひとこと」
- 地点や景色を登録するときに、持ち主が「ひとことは、〇〇」と日本語で言ったら、それを**短くておしゃれな英語**に訳す。
- 訳した文は、`pinned-data.js` の該当する記録（`records`）または景色（`scenery`）に `cutText` として書く。
  - 例: `"cutText": "A little piece of heaven"`
- TOPで写真を囲って切り抜くと、その写真の枠のそばに `cutText` が白い文字で出る（`kirie.js` の `labelShape`）。
  - `cutText` がないときは、地点は名前、景色は説明か座標が出る。
- 地図ページから書き出しても `cutText` は消えない（`map.html` が引き継ぐ）。
