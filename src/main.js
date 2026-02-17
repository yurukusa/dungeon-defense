import './style.css'
import { state, monsters, placeMonster, processBattle, calculateIdleReward, addLog, saveGame, loadGame, getRemainingSlots, upgradeMonster, getUpgradeCost, resetGame } from './game.js'

// 選択中のマス（強化用）
let selectedCell = null

function init() {
  const loaded = loadGame()
  if (loaded) {
    addLog('セーブデータを読み込みました')
  } else {
    addLog('=== ウェーブ1 開始！ ===')
  }

  render()

  let tickCount = 0
  setInterval(() => {
    if (!state.gameOver) {
      // 放置報酬
      const idleReward = calculateIdleReward()
      if (idleReward > 0) {
        state.gold += idleReward
      }

      // 戦闘処理
      processBattle()
    }

    // 30秒ごとに自動保存
    tickCount++
    if (tickCount >= 30) {
      saveGame()
      tickCount = 0
    }

    render()
  }, 1000)

  window.addEventListener('beforeunload', () => saveGame())
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveGame()
  })
}

function renderCell(cellIndex) {
  const cell = state.grid[cellIndex]
  const hero = state.hero
  const isHeroHere = hero && hero.position === cellIndex
  const remaining = getRemainingSlots(cellIndex)
  const isSelected = selectedCell === cellIndex

  // モンスターアイコン表示
  const monsterDisplay = cell.map(m => {
    const hpPct = Math.ceil(m.currentHp / m.hp * 100)
    const hpColor = hpPct > 60 ? '#4ecca3' : hpPct > 30 ? '#ffd700' : '#ff4444'
    return `<span title="${m.name} Lv${m.level} HP:${m.currentHp}/${m.hp}">${m.icon}</span>`
  }).join('')

  // フロートダメージ
  const floats = state.floatingDmg.filter(d => d.cellIndex === cellIndex)
    .map(d => `<div class="float-dmg" style="color:${d.color}">${d.text}</div>`)
    .join('')

  return `
    <div class="grid-cell ${cell.length > 0 ? 'has-monster' : ''} ${isHeroHere ? 'hero-here' : ''} ${isSelected ? 'cell-selected' : ''}" data-index="${cellIndex}">
      <div class="cell-monsters">${monsterDisplay || '<span class="empty-cell">空</span>'}</div>
      ${isHeroHere ? `<div class="cell-hero">${hero.icon}</div>` : ''}
      ${floats}
      <div class="cell-slots">${remaining}/5</div>
    </div>
  `
}

function renderUpgradePanel() {
  if (selectedCell === null) return ''
  const cell = state.grid[selectedCell]
  if (cell.length === 0) return '<div class="upgrade-panel"><p class="upgrade-empty">このマスにはモンスターがいません</p></div>'

  const items = cell.map((m, i) => {
    const cost = getUpgradeCost(m)
    const canAfford = state.gold >= cost
    const hpPct = Math.ceil(m.currentHp / m.hp * 100)
    return `
      <div class="upgrade-item ${canAfford ? '' : 'disabled'}" data-cell="${selectedCell}" data-idx="${i}">
        <span class="upgrade-icon">${m.icon}</span>
        <span class="upgrade-name">${m.name} Lv${m.level}</span>
        <span class="upgrade-stats">HP${m.hp} ATK${m.atk}</span>
        <span class="upgrade-hp-bar"><span class="upgrade-hp-fill" style="width:${hpPct}%"></span></span>
        <button class="upgrade-btn ${canAfford ? '' : 'disabled'}">強化 ${cost}G</button>
      </div>
    `
  }).join('')

  return `
    <div class="upgrade-panel">
      <h3>マス${selectedCell + 1}のモンスター</h3>
      ${items}
    </div>
  `
}

function render() {
  const app = document.getElementById('app')

  // ウェーブ情報
  const waveInfo = state.waveState === 'intermission'
    ? (state.heroesThisWave === 0 ? `準備中... (${5 - state.intermissionTicks}秒)` : `休息中... (${5 - state.intermissionTicks}秒)`)
    : `${state.heroesThisWave}/${state.heroesPerWave}体`

  // ゲームオーバー画面
  if (state.gameOver) {
    app.innerHTML = `
      <div class="game-over-screen">
        <h1>ゲームオーバー</h1>
        <div class="game-over-stats">
          <div class="stat-row"><span>到達ウェーブ</span><span class="stat-value">${state.wave}</span></div>
          <div class="stat-row"><span>総撃破数</span><span class="stat-value">${state.totalKills}</span></div>
        </div>
        <button class="retry-btn" id="retryBtn">もう一度挑戦</button>
      </div>
    `
    document.getElementById('retryBtn')?.addEventListener('click', () => {
      resetGame()
      selectedCell = null
      render()
    })
    return
  }

  app.innerHTML = `
    <div class="header">
      <h1>ダンジョンディフェンス</h1>
      <div class="wave-display">ウェーブ ${state.wave} <span class="wave-detail">${waveInfo}</span></div>
    </div>

    <div class="status">
      <div class="status-item">
        <div class="status-label">ゴールド</div>
        <div class="status-value gold">${state.gold}G</div>
      </div>
      <div class="status-item">
        <div class="status-label">財宝</div>
        <div class="status-value treasure">${state.treasure}/200</div>
        <div class="treasure-bar"><span class="treasure-fill" style="width:${state.treasure / 2}%"></span></div>
      </div>
      <div class="status-item">
        <div class="status-label">撃破</div>
        <div class="status-value">${state.totalKills}</div>
      </div>
    </div>

    <div class="dungeon-section">
      <div class="dungeon-labels">
        <span class="label-start">入口 ←</span>
        <span class="label-end">→ 財宝💎</span>
      </div>
      ${state.wave === 1 && state.grid.every(c => c.length === 0) ? '<div class="tutorial-hint">👇 下のショップからモンスターを選んでマスに配置しよう！</div>' : ''}
      <div class="dungeon-grid">
        ${state.grid.map((_, i) => renderCell(i)).join('')}
      </div>
    </div>

    ${renderUpgradePanel()}

    <div class="hero-area">
      <h3>侵入者</h3>
      ${state.hero ? `
        <div class="hero-info">
          <div class="hero">${state.hero.icon} ${state.hero.name}</div>
          <div class="hero-hp-bar">
            <span class="hero-hp-fill" style="width:${Math.max(0, state.hero.hp / state.hero.maxHp * 100)}%"></span>
            <span class="hero-hp-text">HP ${state.hero.hp}/${state.hero.maxHp}</span>
          </div>
          <div class="hero-status">${state.hero.hasTreasure ? '💎 帰還中' : '→ 侵入中'} ATK:${state.hero.atk}</div>
        </div>
      ` : '<div class="hero-waiting">次の勇者を待機中...</div>'}
    </div>

    <div class="shop">
      <h3>モンスター配置 <span class="shop-hint">（選んでからマスをタップ）</span></h3>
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
      ${state.battleLog.map(log => {
        const cls = log.includes('★') ? 'log-wave' : log.includes('撃破') ? 'log-kill' : log.includes('倒された') ? 'log-death' : ''
        return `<div class="log-entry ${cls}">${log}</div>`
      }).join('')}
    </div>

    <div class="idle-info">
      放置収入: ${calculateIdleReward()}G/秒
    </div>
  `

  setupEventListeners()
}

function setupEventListeners() {
  // グリッドセルのクリック
  document.querySelectorAll('.grid-cell').forEach(cell => {
    cell.addEventListener('click', () => {
      const index = parseInt(cell.dataset.index)

      if (state.selectedMonster) {
        // モンスター配置モード
        const monster = monsters[state.selectedMonster]
        if (placeMonster(index, state.selectedMonster)) {
          addLog(`${monster.name}を配置！`)
          state.selectedMonster = null
        } else if (state.gold < monster.price) {
          addLog('ゴールドが足りない！')
        } else {
          addLog('スロットが足りない！')
        }
      } else {
        // 強化パネルのトグル
        selectedCell = selectedCell === index ? null : index
      }
      render()
    })
  })

  // ショップアイテムのクリック
  document.querySelectorAll('.shop-item').forEach(item => {
    item.addEventListener('click', () => {
      const type = item.dataset.type
      state.selectedMonster = state.selectedMonster === type ? null : type
      selectedCell = null
      render()
    })
  })

  // 強化ボタン
  document.querySelectorAll('.upgrade-btn:not(.disabled)').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation()
      const item = btn.closest('.upgrade-item')
      const cellIdx = parseInt(item.dataset.cell)
      const monsterIdx = parseInt(item.dataset.idx)
      if (upgradeMonster(cellIdx, monsterIdx)) {
        const m = state.grid[cellIdx][monsterIdx]
        addLog(`${m.name}がLv${m.level}に強化！`)
      }
      render()
    })
  })
}

// Service Worker登録
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

init()
