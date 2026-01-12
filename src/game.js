// ゲームの状態
export const state = {
  gold: 100,
  wave: 1,
  grid: Array(9).fill(null), // 3x3グリッド
  selectedMonster: null,
  hero: null,
  battleLog: [],
  isRunning: false
}

// モンスターの定義
export const monsters = {
  slime: { name: 'スライム', icon: '🟢', hp: 30, atk: 5, price: 50 },
  goblin: { name: 'ゴブリン', icon: '👺', hp: 50, atk: 10, price: 100 },
  skeleton: { name: 'スケルトン', icon: '💀', hp: 40, atk: 15, price: 150 }
}

// 勇者の生成
export function spawnHero(wave) {
  return {
    name: '勇者',
    icon: '⚔️',
    hp: 50 + wave * 10,
    maxHp: 50 + wave * 10,
    atk: 10 + wave * 2,
    reward: 50 + wave * 20
  }
}

// モンスターを配置
export function placeMonster(index, monsterType) {
  if (state.grid[index] !== null) return false
  if (!monsters[monsterType]) return false
  if (state.gold < monsters[monsterType].price) return false

  state.gold -= monsters[monsterType].price
  state.grid[index] = {
    ...monsters[monsterType],
    type: monsterType,
    currentHp: monsters[monsterType].hp
  }
  return true
}

// バトルログに追加
export function addLog(message) {
  state.battleLog.unshift(message)
  if (state.battleLog.length > 20) {
    state.battleLog.pop()
  }
}

// 戦闘処理
export function processBattle() {
  if (!state.hero) {
    state.hero = spawnHero(state.wave)
    addLog(`Wave ${state.wave}: ${state.hero.name}が現れた！`)
    return
  }

  // モンスターが勇者を攻撃
  const activeMonsters = state.grid.filter(m => m !== null && m.currentHp > 0)

  for (const monster of activeMonsters) {
    if (state.hero.hp <= 0) break
    state.hero.hp -= monster.atk
    addLog(`${monster.name}が${monster.atk}ダメージ！`)
  }

  // 勇者が倒れた
  if (state.hero.hp <= 0) {
    state.gold += state.hero.reward
    addLog(`${state.hero.name}を倒した！${state.hero.reward}ゴールド獲得！`)
    state.hero = null
    state.wave++
    return
  }

  // 勇者がモンスターを攻撃（ランダム）
  const aliveMonsters = state.grid
    .map((m, i) => ({ monster: m, index: i }))
    .filter(({ monster }) => monster !== null && monster.currentHp > 0)

  if (aliveMonsters.length > 0) {
    const target = aliveMonsters[Math.floor(Math.random() * aliveMonsters.length)]
    target.monster.currentHp -= state.hero.atk
    addLog(`${state.hero.name}が${target.monster.name}に${state.hero.atk}ダメージ！`)

    if (target.monster.currentHp <= 0) {
      addLog(`${target.monster.name}が倒れた！`)
      state.grid[target.index] = null
    }
  }
}

// 放置報酬の計算（1秒あたり）
export function calculateIdleReward() {
  const activeMonsters = state.grid.filter(m => m !== null)
  return activeMonsters.length * 1 // モンスター1体につき1ゴールド/秒
}

// セーブデータのキー
const SAVE_KEY = 'dungeon_defense_save'

// ゲーム状態を保存
export function saveGame() {
  const saveData = {
    gold: state.gold,
    wave: state.wave,
    grid: state.grid,
    lastPlayedAt: Date.now()
  }
  localStorage.setItem(SAVE_KEY, JSON.stringify(saveData))
}

// ゲーム状態を読み込み
export function loadGame() {
  const saved = localStorage.getItem(SAVE_KEY)
  if (!saved) return false

  try {
    const saveData = JSON.parse(saved)
    state.gold = saveData.gold || 100
    state.wave = saveData.wave || 1
    state.grid = saveData.grid || Array(9).fill(null)
    state.lastPlayedAt = saveData.lastPlayedAt || Date.now()
    return true
  } catch (e) {
    return false
  }
}
