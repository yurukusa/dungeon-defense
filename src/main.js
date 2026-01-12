import './style.css'
import { state, monsters, placeMonster, processBattle, calculateIdleReward, addLog, saveGame, loadGame, getRemainingSlots } from './game.js'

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

// マスの表示内容を生成
function renderCell(cellIndex) {
  const cell = state.grid[cellIndex]
  const hero = state.hero
  const isHeroHere = hero && hero.position === cellIndex
  const remaining = getRemainingSlots(cellIndex)

  // モンスターアイコンを集約（同じ種類はまとめる）
  const iconCounts = {}
  for (const m of cell) {
    iconCounts[m.icon] = (iconCounts[m.icon] || 0) + 1
  }
  const monsterDisplay = Object.entries(iconCounts)
    .map(([icon, count]) => count > 1 ? `${icon}x${count}` : icon)
    .join(' ')

  return `
    <div class="grid-cell ${cell.length > 0 ? 'has-monster' : ''} ${isHeroHere ? 'hero-here' : ''}" data-index="${cellIndex}">
      <div class="cell-monsters">${monsterDisplay || ''}</div>
      ${isHeroHere ? `<div class="cell-hero">${hero.icon}</div>` : ''}
      <div class="cell-slots">${remaining}/5</div>
    </div>
  `
}

// 画面描画
function render() {
  const app = document.getElementById('app')
  const heroLevel = state.hero ? state.hero.name : '待機中'
  const heroStatus = state.hero ?
    (state.hero.hasTreasure ? '💎帰還中' : '侵入中') : ''

  app.innerHTML = `
    <div class="header">
      <h1>ダンジョンディフェンス</h1>
    </div>

    <div class="status">
      <div class="status-item">
        <div class="status-label">ゴールド</div>
        <div class="status-value gold">${state.gold}G</div>
      </div>
      <div class="status-item">
        <div class="status-label">ダンジョン価値</div>
        <div class="status-value">${state.dungeonValue}</div>
      </div>
      <div class="status-item">
        <div class="status-label">財宝</div>
        <div class="status-value treasure">${state.treasure}</div>
      </div>
    </div>

    <div class="dungeon-section">
      <div class="dungeon-labels">
        <span class="label-start">入口</span>
        <span class="label-end">財宝💎</span>
      </div>
      <div class="dungeon-grid">
        ${state.grid.map((_, i) => renderCell(i)).join('')}
      </div>
    </div>

    <div class="hero-area">
      <h3>侵入者</h3>
      ${state.hero ? `
        <div class="hero-info">
          <div class="hero">${state.hero.icon} ${state.hero.name}</div>
          <div class="hero-hp">HP: ${state.hero.hp}/${state.hero.maxHp} ${heroStatus}</div>
        </div>
      ` : '<div class="hero-waiting">次の勇者を待機中...</div>'}
    </div>

    <div class="shop">
      <h3>モンスター配置</h3>
      <div class="shop-items">
        ${Object.entries(monsters).map(([type, m]) => `
          <div class="shop-item ${state.selectedMonster === type ? 'selected' : ''} ${state.gold < m.price ? 'disabled' : ''}" data-type="${type}">
            <div class="shop-item-icon">${m.icon}</div>
            <div class="shop-item-name">${m.name}</div>
            <div class="shop-item-price">${m.price === 0 ? '無料' : m.price + 'G'}</div>
            <div class="shop-item-stats">HP${m.hp} ATK${m.atk}</div>
            <div class="shop-item-slot">${m.slotSize}枠</div>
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
      if (state.selectedMonster) {
        const monster = monsters[state.selectedMonster]
        if (placeMonster(index, state.selectedMonster)) {
          addLog(`${monster.name}を配置！`)
        } else if (state.gold < monster.price) {
          addLog('ゴールドが足りない！')
        } else {
          addLog('スロットが足りない！')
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
