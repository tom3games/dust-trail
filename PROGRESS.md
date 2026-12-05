# ダストトレイル（dust-trail）進捗
## 着手前に読んだ物（2026-12-05）
- ~/.claude/skills/bakage/SKILL.md（0〜6。3D の大作は 3d-pipeline.md を読んだ）
- ~/claude-config/skills/bakage/reference/game-rules.md（全部）
- ~/claude-config/memory/project-sky-bike.md、ideas/sky-bike.md（冒頭）
- feedback-wire-game-juice・feedback-quality-bar-high・feedback-touch-toggle-accelerator・feedback-no-flat-topdown
- ~/Desktop/tmk_hub/memory/semantic/knowledge-games.md（見出し）
- 土台の見本: shika-gyoretsu の index.html・base.css・common.js・support.js（読むだけ）
## 決めた事
- sky-bike の逆。失敗しない（必ず安全に着地）・止めない。走り回って飛ぶだけ。日没までの一走り
- バイクの3D・乗り手(Rider.glb)・音は sky-bike から写した（js/bikeview.js）。物理は新しい軽い物
## 段階
- 2026-12-05 土台: terrain.js(地形式)/props.js/world.js/fx.js、bikeview は sky-bike から写して光 2 個を外した。support.js の戻りリンクは新ルールの『他のゲームも遊ぶ』に
- 追加の決まり(2026-12-05 coordinator): X動画は正方形 1080x1080 のみ(~/Desktop/バカゲー動画/dust-trail-x-1080x1080.mp4)。横丁の build/verify/deploy は同時1本: 始める前に pgrep -fl "node src/build.mjs|node tools/verify" で空きを確認
- 読んだ: tmk_hub knowledge-games-3d.md(車の惰性・粒の帯・Snd を window に・初期状態から)
- v1 動く: 地形・バイク・ほこり・日没・めじるし8・図鑑・結果・X共有。verify 38/38。bot の曲がる向きの符号を直した（検査で発見）
- iOS sim(iPhone17Pro iOS18.7 UA): 通し OK 60fps pr1.6 エラー0、シミュレーター閉じた。og.png 作成。次: 公開・横丁登録
- 2026-12-05 公開: https://tom3games.com/play/dust-trail/ 。横丁に登録(games/alts/en/en-pages-c/verify READY/portal-content ja)。verify-game NG0・fit-check NG0・結果広告 why=ok(360x640/390x700/390x844)。portal の変更は未コミット(陶芸担当と同じファイルのため)
- 未対応: 韓国語・X用動画(正方形1080)・BGM・タッチ以外の実機確認
- ai_tells WARN3(ベタ影・線アイコン・記号)は図鑑アイコンとボタンで必要な物のみ
