import './style.css'
import { state, monsters, placeMonster, processBattle, calculateIdleReward, addLog, saveGame, loadGame } from './game.js'

// アプリの初期化
function init() {
  // セーブデータを読み込み
  const loaded = loadGame()
  if (loaded) {
    addLog('セーブデータを読み込みました')
  }

  render()

  // ゲームループ（1秒ごと）
  let tickCount = 0
  setInterval(() => {
    // 放置報酬
    const idleReward = calculateIdleReward()
    if (idleReward > 0) {
      state.gold += idleReward
    }

    // 戦闘処理
    processBattle()

    // 30秒ごとに自動保存
    tickCount++
    if (tickCount >= 30) {
      saveGame()
      tickCount = 0
    }

    render()
  }, 1000)

  // ページ離脱時に保存
  window.addEventListener('beforeunload', () => {
    saveGame()
  })

  // バックグラウンドに移動時にも保存
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      saveGame()
    }
  })
}

// 画面描画
function render() {
  const app = document.getElementById('app')

  app.innerHTML = `
    <div class="header">
      <h1>ダンジョンディフェンス</h1>
    </div>

    <div class="status">
      <div class="status-item">
        <div class="status-label">ゴールド</div>
        <div class="status-value">${state.gold}</div>
      </div>
      <div class="status-item">
        <div class="status-label">ウェーブ</div>
        <div class="status-value">${state.wave}</div>
      </div>
    </div>

    <div class="dungeon-grid">
      ${state.grid.map((cell, i) => `
        <div class="grid-cell ${cell ? 'has-monster' : ''}" data-index="${i}">
          ${cell ? cell.icon : ''}
        </div>
      `).join('')}
    </div>

    <div class="hero-area">
      <h3>侵入者</h3>
      ${state.hero ? `
        <div class="hero">${state.hero.icon}</div>
        <div class="hero-hp">HP: ${state.hero.hp}/${state.hero.maxHp}</div>
      ` : '<div style="color:#666">待機中...</div>'}
    </div>

    <div class="shop">
      <h3>モンスター購入</h3>
      <div class="shop-items">
        ${Object.entries(monsters).map(([type, m]) => `
          <div class="shop-item ${state.selectedMonster === type ? 'selected' : ''}" data-type="${type}">
            <div class="shop-item-icon">${m.icon}</div>
            <div class="shop-item-price">${m.price}G</div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="battle-log">
      ${state.battleLog.map(log => `
        <div class="log-entry">${log}</div>
      `).join('')}
    </div>
  `

  // イベントリスナーを設定
  setupEventListeners()
}

// イベントリスナー
function setupEventListeners() {
  // グリッドセルのクリック
  document.querySelectorAll('.grid-cell').forEach(cell => {
    cell.addEventListener('click', () => {
      const index = parseInt(cell.dataset.index)
      if (state.selectedMonster && !state.grid[index]) {
        if (placeMonster(index, state.selectedMonster)) {
          addLog(`${monsters[state.selectedMonster].name}を配置！`)
        } else {
          addLog('ゴールドが足りない！')
        }
        render()
      }
    })
  })

  // ショップアイテムのクリック
  document.querySelectorAll('.shop-item').forEach(item => {
    item.addEventListener('click', () => {
      state.selectedMonster = item.dataset.type
      render()
    })
  })
}

// Service Worker登録
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // SW登録失敗は無視（開発時）
    })
  })
}

// ゲーム開始
init()
