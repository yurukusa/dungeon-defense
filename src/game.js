// ==================== 定数 ====================
const MAX_SLOTS = 5  // 1マスあたりの最大スロット数

// ==================== ゲームの状態 ====================
export const state = {
  gold: 50,
  dungeonValue: 100,
  treasure: 100,
  grid: Array(9).fill(null).map(() => []),
  selectedMonster: null,
  hero: null,
  battleLog: [],
  lastPlayedAt: Date.now(),
  // v2: ウェーブシステム
  wave: 1,
  heroesThisWave: 0,
  heroesPerWave: 3,   // 1ウェーブあたりの勇者数
  waveState: 'intermission', // active, intermission — 開始時は配置フェーズ
  intermissionTicks: 0,
  totalKills: 0,
  gameOver: false,
  // 演出用: フロートダメージ表示 [{cellIndex, text, color, id}]
  floatingDmg: []
}

// ==================== モンスター定義 ====================
export const monsters = {
  imp: {
    name: 'インプ',
    icon: '👿',
    hp: 10,
    atk: 2,
    price: 0,
    slotSize: 1,
    desc: '無料の雑魚'
  },
  slime: {
    name: 'スライム',
    icon: '🟢',
    hp: 30,
    atk: 5,
    price: 30,
    slotSize: 1,
    desc: 'バランス型'
  },
  goblin: {
    name: 'ゴブリン',
    icon: '👺',
    hp: 40,
    atk: 8,
    price: 60,
    slotSize: 1,
    desc: '攻撃型'
  },
  skeleton: {
    name: 'スケルトン',
    icon: '💀',
    hp: 60,
    atk: 5,
    price: 80,
    slotSize: 1,
    desc: '耐久型'
  },
  ogre: {
    name: 'オーガ',
    icon: '👹',
    hp: 150,
    atk: 25,
    price: 200,
    slotSize: 3,
    desc: 'ボス（3枠）'
  }
}

// ==================== マスのスロット計算 ====================
export function getUsedSlots(cellIndex) {
  const cell = state.grid[cellIndex]
  return cell.reduce((sum, m) => sum + m.slotSize, 0)
}

export function getRemainingSlots(cellIndex) {
  return MAX_SLOTS - getUsedSlots(cellIndex)
}

// ==================== モンスター配置 ====================
export function placeMonster(cellIndex, monsterType) {
  const monsterDef = monsters[monsterType]
  if (!monsterDef) return false
  if (state.gold < monsterDef.price) return false
  if (getRemainingSlots(cellIndex) < monsterDef.slotSize) return false

  state.gold -= monsterDef.price
  state.grid[cellIndex].push({
    ...monsterDef,
    type: monsterType,
    currentHp: monsterDef.hp,
    level: 1
  })

  return true
}

// ==================== モンスター強化 ====================
export function getUpgradeCost(monster) {
  // レベルが上がるほどコスト増加
  const basePrice = monsters[monster.type]?.price || 10
  return Math.floor(basePrice * 0.5 * monster.level)
}

export function upgradeMonster(cellIndex, monsterIndex) {
  const cell = state.grid[cellIndex]
  if (!cell || monsterIndex >= cell.length) return false

  const monster = cell[monsterIndex]
  const cost = getUpgradeCost(monster)
  if (state.gold < cost) return false

  state.gold -= cost
  monster.level++
  // レベルごとにHP+20%, ATK+15%
  const baseDef = monsters[monster.type]
  monster.hp = Math.floor(baseDef.hp * (1 + monster.level * 0.2))
  monster.atk = Math.floor(baseDef.atk * (1 + monster.level * 0.15))
  monster.currentHp = monster.hp  // 全回復
  return true
}

// ==================== 勇者生成 ====================
export function spawnHero() {
  // ウェーブに応じた強さ（指数的にスケール）
  const waveScale = 1 + (state.wave - 1) * 0.3
  const baseHp = Math.floor((30 + state.wave * 8) * waveScale)
  const baseAtk = Math.floor((5 + state.wave * 1.5) * waveScale)

  // ウェーブ内の最後の勇者はエリート
  const isElite = state.heroesThisWave === state.heroesPerWave - 1
  const hpMult = isElite ? 2.0 : 1.0
  const atkMult = isElite ? 1.5 : 1.0
  const name = isElite
    ? `⭐ Lv.${state.wave} エリート勇者`
    : `Lv.${state.wave} 勇者`

  return {
    name,
    icon: isElite ? '🛡️' : '⚔️',
    hp: Math.floor(baseHp * hpMult),
    maxHp: Math.floor(baseHp * hpMult),
    atk: Math.floor(baseAtk * atkMult),
    position: -1,
    hasTreasure: false,
    state: 'entering',
    isElite
  }
}

// ==================== 戦闘処理 ====================
export function processBattle() {
  if (state.gameOver) return

  // インターミッション中（ウェーブ間の休息 + ゲーム開始時の配置フェーズ）
  if (state.waveState === 'intermission') {
    state.intermissionTicks++
    if (state.intermissionTicks >= 5) {
      const isInitialPhase = state.wave === 1 && state.heroesThisWave === 0
      if (!isInitialPhase) {
        state.wave++
      }
      state.heroesThisWave = 0
      state.heroesPerWave = 3 + Math.floor(state.wave / 3)
      state.waveState = 'active'
      state.intermissionTicks = 0
      addLog(`=== ウェーブ${state.wave} 開始！ ===`)
    }
    return
  }

  // 勇者がいなければ生成
  if (!state.hero) {
    if (state.heroesThisWave >= state.heroesPerWave) {
      // ウェーブクリア
      const waveReward = 30 + state.wave * 15
      state.gold += waveReward
      state.treasure = Math.min(state.treasure + 10, 200) // 財宝回復（上限200）
      addLog(`★ ウェーブ${state.wave}クリア！ +${waveReward}G ★`)
      state.waveState = 'intermission'
      state.intermissionTicks = 0

      // モンスターHP回復（ウェーブ間で50%回復）
      for (const cell of state.grid) {
        for (const m of cell) {
          m.currentHp = Math.min(m.hp, m.currentHp + Math.floor(m.hp * 0.5))
        }
      }
      return
    }

    state.hero = spawnHero()
    state.heroesThisWave++
    addLog(`${state.hero.name}がダンジョンに侵入！ (${state.heroesThisWave}/${state.heroesPerWave})`)
    return
  }

  const hero = state.hero

  switch (hero.state) {
    case 'entering':
      hero.position++
      if (hero.position > 8) {
        hero.hasTreasure = true
        hero.state = 'returning'
        addLog(`${hero.name}が財宝を手に入れた！`)
        return
      }
      hero.state = 'fighting'
      break

    case 'fighting': {
      const cell = state.grid[hero.position]
      const aliveMonsters = cell.filter(m => m.currentHp > 0)

      if (aliveMonsters.length === 0) {
        hero.state = hero.hasTreasure ? 'returning' : 'entering'
        return
      }

      // モンスター全員が勇者を攻撃
      let totalDmg = 0
      for (const monster of aliveMonsters) {
        totalDmg += monster.atk
      }
      hero.hp -= totalDmg
      // ダメージ演出: モンスター→勇者
      addFloatingDmg(hero.position, `-${totalDmg}`, '#4ecca3')

      if (hero.hp <= 0) {
        // 勇者撃破
        const reward = 20 + Math.floor(state.wave * 5)
        const eliteBonus = hero.isElite ? reward : 0
        state.gold += reward + eliteBonus
        state.totalKills++
        addFloatingDmg(hero.position, `+${reward + eliteBonus}G`, '#ffd700')
        addLog(`${hero.name}を撃破！ +${reward + eliteBonus}G`)
        state.hero = null
        return
      }

      // 勇者がモンスターを攻撃（1体ずつ）
      const target = aliveMonsters[0]
      target.currentHp -= hero.atk
      // ダメージ演出: 勇者→モンスター
      addFloatingDmg(hero.position, `-${hero.atk}`, '#ff6b6b')

      if (target.currentHp <= 0) {
        addLog(`${target.name}Lv${target.level}が倒された！`)
        const idx = cell.indexOf(target)
        if (idx >= 0) cell.splice(idx, 1)
      }
      break
    }

    case 'returning':
      hero.position--
      if (hero.position < 0) {
        const stolenAmount = Math.min(20 + state.wave * 5, state.treasure)
        state.treasure -= stolenAmount
        addLog(`${hero.name}が財宝(${stolenAmount})を持ち逃げ！`)

        if (state.treasure <= 0) {
          state.gameOver = true
          addLog(`＝＝＝ ゲームオーバー ＝＝＝`)
          addLog(`最終ウェーブ: ${state.wave} / 撃破数: ${state.totalKills}`)
        }

        state.hero = null
        return
      }

      const returnCell = state.grid[hero.position]
      const returnMonsters = returnCell.filter(m => m.currentHp > 0)
      if (returnMonsters.length > 0) {
        hero.state = 'fighting'
      }
      break
  }
}

// ==================== 放置報酬 ====================
export function calculateIdleReward() {
  let total = 0
  for (const cell of state.grid) {
    for (const m of cell) {
      total += m.level // レベルが高いほど放置報酬UP
    }
  }
  return total
}

// ==================== リセット（ニューゲーム） ====================
export function resetGame() {
  state.gold = 50
  state.dungeonValue = 100
  state.treasure = 100
  state.grid = Array(9).fill(null).map(() => [])
  state.selectedMonster = null
  state.hero = null
  state.battleLog = []
  state.lastPlayedAt = Date.now()
  state.wave = 1
  state.heroesThisWave = 0
  state.heroesPerWave = 3
  state.waveState = 'intermission'
  state.intermissionTicks = 0
  state.totalKills = 0
  state.gameOver = false
  addLog('モンスターを配置して防衛を始めよう！')
}

// ==================== フロートダメージ演出 ====================
let dmgId = 0
function addFloatingDmg(cellIndex, text, color) {
  state.floatingDmg.push({ cellIndex, text, color, id: dmgId++ })
  // 1秒後に自動削除
  const thisId = dmgId - 1
  setTimeout(() => {
    state.floatingDmg = state.floatingDmg.filter(d => d.id !== thisId)
  }, 1000)
}

// ==================== ログ ====================
export function addLog(message) {
  state.battleLog.unshift(message)
  if (state.battleLog.length > 20) {
    state.battleLog.pop()
  }
}

// ==================== セーブ/ロード ====================
const SAVE_KEY = 'idle_defense_save_v3'

export function saveGame() {
  const saveData = {
    gold: state.gold,
    dungeonValue: state.dungeonValue,
    treasure: state.treasure,
    grid: state.grid,
    wave: state.wave,
    heroesThisWave: state.heroesThisWave,
    heroesPerWave: state.heroesPerWave,
    totalKills: state.totalKills,
    gameOver: state.gameOver,
    lastPlayedAt: Date.now()
  }
  localStorage.setItem(SAVE_KEY, JSON.stringify(saveData))
}

export function loadGame() {
  const saved = localStorage.getItem(SAVE_KEY)
  if (!saved) return false

  try {
    const d = JSON.parse(saved)
    state.gold = d.gold ?? 50
    state.dungeonValue = d.dungeonValue ?? 100
    state.treasure = d.treasure ?? 100
    state.grid = d.grid ?? Array(9).fill(null).map(() => [])
    state.wave = d.wave ?? 1
    state.heroesThisWave = d.heroesThisWave ?? 0
    state.heroesPerWave = d.heroesPerWave ?? 3
    state.totalKills = d.totalKills ?? 0
    state.gameOver = d.gameOver ?? false
    state.lastPlayedAt = d.lastPlayedAt ?? Date.now()

    // オフライン報酬
    const now = Date.now()
    const offlineSec = Math.floor((now - state.lastPlayedAt) / 1000)
    if (offlineSec > 0) {
      const reward = Math.min(offlineSec * calculateIdleReward(), 10000)
      if (reward > 0) {
        state.gold += reward
        addLog(`オフライン報酬: +${reward}G (${Math.floor(offlineSec / 60)}分)`)
      }
    }
    return true
  } catch (e) {
    return false
  }
}
