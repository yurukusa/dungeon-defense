# Dungeon Defense Game - Claude Instructions

## Project Overview
PWA放置系ダンジョンディフェンスゲーム

## Goals
- 5日以内にGoogle Play Store申請
- ミニマム機能でリリース優先
- 収益化: 広告 (AdMob)

## Core Features (MVP)
1. 3x3グリッドにモンスター配置
2. 勇者が自動で攻めてくる
3. 倒すとゴールド獲得
4. ゴールドでモンスター購入
5. 放置でもゴールド蓄積

## Tech Stack
- Frontend: HTML/CSS/JavaScript (Vanilla or React)
- PWA: manifest.json + service worker
- Build: Vite
- Deploy: Vercel or Netlify

## Rules for Claude
- 日本語でコメントを書く
- コードは短くシンプルに
- 機能追加より動くものを優先
- 毎回ビルドが通るか確認する
- テストは後回しでOK

## File Structure
```
dungeon-game/
├── index.html
├── src/
│   ├── main.js
│   ├── game.js
│   └── style.css
├── public/
│   └── icons/
├── manifest.json
└── vite.config.js
```

## Don'ts
- TypeScriptは使わない（シンプルに）
- 複雑なフレームワークは避ける
- 過度な最適化はしない
- 英語のUIは避ける（日本語で）
