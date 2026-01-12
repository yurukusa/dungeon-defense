// ==================== 定数 ====================
const MAX_SLOTS = 5  // 1マスあたりの最大スロット数

// ==================== ゲームの状態 ====================
export const state = {
  gold: 50,
  dungeonValue: 100,  // ダンジョンの価値（勇者の強さに影響）
  treasure: 100,      // 財宝の量
  grid: Array(9).fill(null).map(() => []),  // 各マスは配列（複数モンスター）
  selectedMonster: null,
  hero: null,
  battleLog: [],
  lastPlayedAt: Date.now()
}

// ==================== モンスター定義 ====================
export const monsters = {
  // 無料雑魚
  imp: {
    name: 'インプ',
    icon: '👿',
    hp: 10,
    atk: 2,
    price: 0,
    slotSize: 1,
    desc: '無料の雑魚'
  },
  // 有料モンスター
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
  // ボスモンスター（3スロット消費）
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

  // ゴールドチェック
  if (state.gold < monsterDef.price) return false

  // スロットチェック
  if (getRemainingSlots(cellIndex) < monsterDef.slotSize) return false

  // 配置
  state.gold -= monsterDef.price
  state.grid[cellIndex].push({
    ...monsterDef,
    type: monsterType,
    currentHp: monsterDef.hp
  })

  return true
}

// ==================== 勇者生成 ====================
export function spawnHero() {
  // ダンジョン価値に応じた強さ
  const level = Math.max(1, Math.floor(state.dungeonValue / 20))
  const baseHp = 30 + level * 10
  const baseAtk = 5 + level * 2

  return {
    name: `Lv.${level} 勇者`,
    icon: '⚔️',
    hp: baseHp,
    maxHp: baseHp,
    atk: baseAtk,
    position: -1,  // -1 = まだ入ってない, 0-8 = グリッド位置
    hasTreasure: false,  // 財宝を持っているか
    state: 'entering'  // entering, fighting, returning, escaped
  }
}

// ==================== 戦闘処理 ====================
export function processBattle() {
  // 勇者がいなければ生成
  if (!state.hero) {
    state.hero = spawnHero()
    addLog(`${state.hero.name}がダンジョンに侵入！`)
    return
  }

  const hero = state.hero

  // 勇者の状態に応じた処理
  switch (hero.state) {
    case 'entering':
      // 次のマスに進む
      hero.position++
      if (hero.position > 8) {
        // ゴール到達（財宝ゲット）
        hero.hasTreasure = true
        hero.state = 'returning'
        addLog(`${hero.name}が財宝を手に入れた！`)
        return
      }
      hero.state = 'fighting'
      addLog(`${hero.name}がマス${hero.position + 1}に進入`)
      break

    case 'fighting':
      // 現在のマスで戦闘
      const cell = state.grid[hero.position]
      const aliveMonsters = cell.filter(m => m.currentHp > 0)

      if (aliveMonsters.length === 0) {
        // モンスターがいない、次へ進む
        if (hero.hasTreasure) {
          hero.state = 'returning'
        } else {
          hero.state = 'entering'
        }
        return
      }

      // モンスター全員が勇者を攻撃
      let totalDamageToHero = 0
      for (const monster of aliveMonsters) {
        totalDamageToHero += monster.atk
      }
      hero.hp -= totalDamageToHero

      if (hero.hp <= 0) {
        // 勇者撃破！
        const reward = 20 + Math.floor(state.dungeonValue / 5)
        state.gold += reward
        addLog(`${hero.name}を倒した！ +${reward}G`)
        state.hero = null
        return
      }

      // 勇者がモンスターを攻撃（1体ずつ）
      const target = aliveMonsters[0]
      target.currentHp -= hero.atk
      addLog(`${hero.name}→${target.name} ${hero.atk}ダメージ`)

      if (target.currentHp <= 0) {
        addLog(`${target.name}が倒れた！`)
        // 死んだモンスターを除去
        const idx = cell.indexOf(target)
        if (idx >= 0) cell.splice(idx, 1)
      }
      break

    case 'returning':
      // 財宝を持って帰還中
      hero.position--

      if (hero.position < 0) {
        // 脱出成功！
        const stolenAmount = Math.min(30, state.treasure)
        state.treasure -= stolenAmount
        state.dungeonValue = Math.max(10, state.dungeonValue - 10)
        addLog(`${hero.name}が財宝(${stolenAmount})を持ち逃げ！`)
        addLog(`ダンジョン価値が下がった...`)
        state.hero = null
        return
      }

      // 帰り道も戦闘
      const returnCell = state.grid[hero.position]
      const returnMonsters = returnCell.filter(m => m.currentHp > 0)

      if (returnMonsters.length > 0) {
        hero.state = 'fighting'
        addLog(`${hero.name}がマス${hero.position + 1}で足止め！`)
      }
      break
  }
}

// ==================== 放置報酬 ====================
export function calculateIdleReward() {
  let totalMonsters = 0
  for (const cell of state.grid) {
    totalMonsters += cell.length
  }
  return totalMonsters  // モンスター1体につき1G/秒
}

// ==================== ログ ====================
export function addLog(message) {
  state.battleLog.unshift(message)
  if (state.battleLog.length > 15) {
    state.battleLog.pop()
  }
}

// ==================== セーブ/ロード ====================
const SAVE_KEY = 'idle_defense_save_v2'

export function saveGame() {
  const saveData = {
    gold: state.gold,
    dungeonValue: state.dungeonValue,
    treasure: state.treasure,
    grid: state.grid,
    lastPlayedAt: Date.now()
  }
  localStorage.setItem(SAVE_KEY, JSON.stringify(saveData))
}

export function loadGame() {
  const saved = localStorage.getItem(SAVE_KEY)
  if (!saved) return false

  try {
    const saveData = JSON.parse(saved)
    state.gold = saveData.gold ?? 50
    state.dungeonValue = saveData.dungeonValue ?? 100
    state.treasure = saveData.treasure ?? 100
    state.grid = saveData.grid ?? Array(9).fill(null).map(() => [])
    state.lastPlayedAt = saveData.lastPlayedAt ?? Date.now()

    // オフライン報酬計算
    const now = Date.now()
    const offlineSeconds = Math.floor((now - state.lastPlayedAt) / 1000)
    if (offlineSeconds > 0) {
      const offlineReward = Math.min(offlineSeconds * calculateIdleReward(), 10000)
      if (offlineReward > 0) {
        state.gold += offlineReward
        addLog(`オフライン報酬: +${offlineReward}G`)
      }
    }

    return true
  } catch (e) {
    return false
  }
}
