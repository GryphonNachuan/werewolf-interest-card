import type { RoleId } from '@/shared/werewolf-assets'
import type {
  CampType,
  MatchState,
  OutReason,
  PersonaStyle,
  PlayerSpeechDraft,
  PublicClaim,
  RoleSpec,
  SeatPlayer,
  SeerCheckRecord,
  VoteEntry,
  VoteRoundRecord,
} from './werewolf-types'

export const ROLE_SPECS: Record<RoleId, RoleSpec> = {
  werewolf: {
    id: 'werewolf',
    name: '狼人',
    camp: 'wolf',
    group: 'wolf',
    badgeText: '狼人阵营',
    abilityDesc: '每夜与狼队友共同袭击一名角色；白天可悍跳预言家、倒钩或冲锋混淆好人视线。',
    winGoal: '达成屠边目标：淘汰全部3名神职，或淘汰全部3名平民。',
  },
  seer: {
    id: 'seer',
    name: '预言家',
    camp: 'good',
    group: 'god',
    badgeText: '神职 · 查验',
    abilityDesc: '每夜可查验一名存活席位的真实阵营（金水好人 / 查杀狼人），白天起跳报信息带领好人。',
    winGoal: '找出并放逐场上全部3名狼人。',
  },
  witch: {
    id: 'witch',
    name: '女巫',
    camp: 'good',
    group: 'god',
    badgeText: '神职 · 双药',
    abilityDesc: '拥有一瓶解药（首夜可自救，次夜起不可自救）与一瓶毒药，同一夜不可同时使用两瓶药。',
    winGoal: '善用解药保护好人、用毒药清除狼位，协助放逐全部3名狼人。',
  },
  hunter: {
    id: 'hunter',
    name: '猎人',
    camp: 'good',
    group: 'god',
    badgeText: '神职 · 反击',
    abilityDesc: '被狼人袭击出局或白天被放逐出局时，可发动猎弩带走场上任意一人（被女巫毒药淘汰除外）。',
    winGoal: '隐藏威慑或关键时刻开弩带走狼人，协助好人获胜。',
  },
  villager: {
    id: 'villager',
    name: '平民',
    camp: 'good',
    group: 'villager',
    badgeText: '好人 · 推理',
    abilityDesc: '无夜间技能，通过分辨真假预言家发言逻辑、银水线索与投票轨迹，投出关键放逐票。',
    winGoal: '理清场上逻辑链站对真预言家，放逐全部3名狼人。',
  },
}

export const CLAIM_LABELS: Record<PublicClaim, string> = {
  none: '未跳身份',
  seer: '跳预言家',
  witch: '跳女巫',
  hunter: '跳猎人',
  villager: '认平民',
}

const STANDARD_DECK: RoleId[] = [
  'werewolf',
  'werewolf',
  'werewolf',
  'seer',
  'witch',
  'hunter',
  'villager',
  'villager',
  'villager',
]

const PERSONAS: PersonaStyle[] = ['rigorous', 'sharp', 'calm', 'bold']

function shuffle<T>(items: T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)]
}

function clamp(val: number, min = 5, max = 95): number {
  return Math.max(min, Math.min(max, Math.round(val)))
}

function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
}

export function getSeat(state: MatchState, seatNum: number): SeatPlayer {
  return state.seats.find((s) => s.seat === seatNum) ?? state.seats[0]
}

export function getAliveSeats(state: MatchState): SeatPlayer[] {
  return state.seats.filter((s) => s.alive)
}

export function checkTuBianWinner(seats: SeatPlayer[]): {
  winner: CampType | null
  reason: string
} {
  const alive = seats.filter((s) => s.alive)
  const wolves = alive.filter((s) => ROLE_SPECS[s.role].group === 'wolf')
  const gods = alive.filter((s) => ROLE_SPECS[s.role].group === 'god')
  const villagers = alive.filter((s) => ROLE_SPECS[s.role].group === 'villager')

  if (wolves.length === 0) {
    return {
      winner: 'good',
      reason: '场上 3 名狼人已全数出局，好人阵营赢得胜利！',
    }
  }
  if (gods.length === 0) {
    return {
      winner: 'wolf',
      reason: '预言家、女巫、猎人三名神职全部出局，狼人阵营达成【屠神】获胜！',
    }
  }
  if (villagers.length === 0) {
    return {
      winner: 'wolf',
      reason: '三名平民全部出局，狼人阵营达成【屠民】获胜！',
    }
  }
  return { winner: null, reason: '' }
}

export function createNewMatch(): MatchState {
  const shuffledRoles = shuffle(STANDARD_DECK)
  const humanSeat = Math.floor(Math.random() * 9) + 1

  // 给 AI 狼人分配悍跳 / 倒钩 / 冲锋战术
  const aiWolfTactics = shuffle<'jump' | 'hook' | 'charge'>([
    'jump',
    'hook',
    'charge',
  ])
  let wolfTacticCursor = 0

  const seats: SeatPlayer[] = shuffledRoles.map((role, idx) => {
    const seat = idx + 1
    const isHuman = seat === humanSeat
    let wolfTactic: SeatPlayer['wolfTactic'] = null
    if (role === 'werewolf' && !isHuman) {
      wolfTactic = aiWolfTactics[wolfTacticCursor] ?? 'charge'
      wolfTacticCursor += 1
    }
    return {
      seat,
      isHuman,
      role,
      alive: true,
      outRound: null,
      outReason: null,
      persona: PERSONAS[idx % PERSONAS.length],
      wolfTactic,
      publicClaim: 'none',
    }
  })

  // 确保至少有一名 AI 狼人担任悍跳位（当玩家是狼人且随机未分到 jump 时）
  const aiWolves = seats.filter((s) => s.role === 'werewolf' && !s.isHuman)
  if (aiWolves.length > 0 && !aiWolves.some((w) => w.wolfTactic === 'jump')) {
    aiWolves[0].wolfTactic = 'jump'
  }

  const suspicion: Record<number, Record<number, number>> = {}
  for (let obs = 1; obs <= 9; obs += 1) {
    suspicion[obs] = {}
    for (let tgt = 1; tgt <= 9; tgt += 1) {
      suspicion[obs][tgt] = obs === tgt ? 0 : 42 + Math.floor(Math.random() * 12)
    }
  }

  return {
    matchId: uid('match'),
    round: 1,
    phase: 'deal',
    cardRevealed: false,
    humanSeat,
    seats,
    witchAntidoteLeft: true,
    witchPoisonLeft: true,
    tonightWolfTarget: null,
    tonightSeerTarget: null,
    tonightWitchSaved: false,
    tonightWitchPoisonTarget: null,
    realSeerChecks: [],
    fakeSeerChecks: {},
    announcedSilverSeat: null,
    pendingHunterSeat: null,
    hunterReturnPhase: 'day_speech',
    dawnAnnouncement: '',
    lastNightCasualties: [],
    speechQueue: [],
    speechCursor: 0,
    pkCandidates: [],
    pkSpeechCursor: 0,
    latestVoteRecord: null,
    voteHistory: [],
    pendingExiledSeat: null,
    suspicion,
    publicLogs: [
      {
        id: uid('sys'),
        round: 1,
        stageLabel: '牌局就绪',
        seat: 0,
        isSystem: true,
        content: '9人预女猎标准局洗牌完毕（3狼人 · 预言家 · 女巫 · 猎人 · 3平民，屠边规则）。',
      },
    ],
    truthLogs: [
      {
        id: uid('truth'),
        round: 0,
        phaseTitle: '发牌底牌分布',
        detail: seats
          .map((s) => `${s.seat}号${s.isHuman ? '(你)' : ''}:${ROLE_SPECS[s.role].name}`)
          .join(' · '),
      },
    ],
    winner: null,
    winReason: '',
  }
}

export function revealHumanCard(state: MatchState): MatchState {
  return { ...state, cardRevealed: true }
}

/** 进入第 N 夜，自动推进到需要玩家决策的夜间节点，若无需玩家夜间操作则直接结算至天亮 */
export function startNightPhase(prev: MatchState): MatchState {
  const next: MatchState = {
    ...prev,
    tonightWolfTarget: null,
    tonightSeerTarget: null,
    tonightWitchSaved: false,
    tonightWitchPoisonTarget: null,
    pendingExiledSeat: null,
    pkCandidates: [],
    publicLogs: [
      ...prev.publicLogs,
      {
        id: uid('night'),
        round: prev.round,
        stageLabel: `第${prev.round}夜`,
        seat: 0,
        isSystem: true,
        content: `天黑请闭眼 —— 进入第 ${prev.round} 夜暗夜行动。`,
      },
    ],
  }

  const human = getSeat(next, next.humanSeat)
  if (human.alive && human.role === 'werewolf') {
    return { ...next, phase: 'night_wolf' }
  }
  return runAfterWolfNight(applyAiWolfNight(next))
}

function applyAiWolfNight(state: MatchState): MatchState {
  const aliveWolves = state.seats.filter((s) => s.alive && s.role === 'werewolf')
  const aliveGoods = state.seats.filter((s) => s.alive && s.role !== 'werewolf')
  if (aliveWolves.length === 0 || aliveGoods.length === 0) {
    return state
  }

  let targetSeat = aliveGoods[0].seat
  // 首夜小概率悍跳狼自刀骗女巫解药，增加推理悬念
  const jumpWolf = aliveWolves.find((w) => !w.isHuman && w.wolfTactic === 'jump')
  if (state.round === 1 && jumpWolf && Math.random() < 0.16) {
    targetSeat = jumpWolf.seat
  } else {
    // 次夜起优先袭击已跳预言家/女巫的高威胁好人
    const exposedGods = aliveGoods.filter(
      (g) => g.publicClaim === 'seer' || g.publicClaim === 'witch',
    )
    if (state.round > 1 && exposedGods.length > 0) {
      targetSeat = pickRandom(exposedGods).seat
    } else {
      targetSeat = pickRandom(aliveGoods).seat
    }
  }

  return {
    ...state,
    tonightWolfTarget: targetSeat,
    truthLogs: [
      ...state.truthLogs,
      {
        id: uid('truth_wolf'),
        round: state.round,
        phaseTitle: `第${state.round}夜 · 狼人袭击`,
        detail: `狼人阵营（${aliveWolves.map((w) => `${w.seat}号`).join('、')}）选择袭击 ${targetSeat}号（${ROLE_SPECS[getSeat(state, targetSeat).role].name}）。`,
      },
    ],
  }
}

export function submitHumanWolfAction(state: MatchState, targetSeat: number): MatchState {
  const aliveWolves = state.seats.filter((s) => s.alive && s.role === 'werewolf')
  const next: MatchState = {
    ...state,
    tonightWolfTarget: targetSeat,
    truthLogs: [
      ...state.truthLogs,
      {
        id: uid('truth_hwolf'),
        round: state.round,
        phaseTitle: `第${state.round}夜 · 狼人袭击`,
        detail: `狼人阵营（${aliveWolves.map((w) => `${w.seat}号`).join('、')}）由你拍板袭击 ${targetSeat}号（${ROLE_SPECS[getSeat(state, targetSeat).role].name}）。`,
      },
    ],
  }
  return runAfterWolfNight(next)
}

function runAfterWolfNight(state: MatchState): MatchState {
  const seer = state.seats.find((s) => s.role === 'seer')
  if (seer && seer.alive) {
    if (seer.isHuman) {
      return { ...state, phase: 'night_seer' }
    }
    return runAfterSeerNight(applyAiSeerNight(state, seer))
  }
  return runAfterSeerNight(state)
}

function applyAiSeerNight(state: MatchState, seer: SeatPlayer): MatchState {
  const checkedSet = new Set(state.realSeerChecks.map((c) => c.targetSeat))
  const candidates = state.seats.filter(
    (s) => s.alive && s.seat !== seer.seat && !checkedSet.has(s.seat),
  )
  if (candidates.length === 0) return state

  // 优先查验场上对跳位或嫌疑度高/焦点位
  const sorted = [...candidates].sort(
    (a, b) => (state.suspicion[seer.seat]?.[b.seat] ?? 50) - (state.suspicion[seer.seat]?.[a.seat] ?? 50),
  )
  const chosen = sorted[0]
  const isWolf = chosen.role === 'werewolf'
  const record: SeerCheckRecord = {
    round: state.round,
    targetSeat: chosen.seat,
    isWolf,
  }

  const nextSusp = cloneSuspicion(state.suspicion)
  nextSusp[seer.seat][chosen.seat] = isWolf ? 99 : 2

  return {
    ...state,
    tonightSeerTarget: chosen.seat,
    realSeerChecks: [...state.realSeerChecks, record],
    suspicion: nextSusp,
    truthLogs: [
      ...state.truthLogs,
      {
        id: uid('truth_seer'),
        round: state.round,
        phaseTitle: `第${state.round}夜 · 预言家查验`,
        detail: `真预言家 ${seer.seat}号查验了 ${chosen.seat}号，结果为【${isWolf ? '狼人（查杀）' : '好人（金水）'}】。`,
      },
    ],
  }
}

export function submitHumanSeerAction(state: MatchState, targetSeat: number): MatchState {
  const target = getSeat(state, targetSeat)
  const isWolf = target.role === 'werewolf'
  const record: SeerCheckRecord = {
    round: state.round,
    targetSeat,
    isWolf,
  }
  const next: MatchState = {
    ...state,
    tonightSeerTarget: targetSeat,
    realSeerChecks: [...state.realSeerChecks, record],
    truthLogs: [
      ...state.truthLogs,
      {
        id: uid('truth_hseer'),
        round: state.round,
        phaseTitle: `第${state.round}夜 · 预言家查验`,
        detail: `你（预言家 ${state.humanSeat}号）查验了 ${targetSeat}号，结果为【${isWolf ? '狼人（查杀）' : '好人（金水）'}】。`,
      },
    ],
  }
  return runAfterSeerNight(next)
}

function runAfterSeerNight(state: MatchState): MatchState {
  const witch = state.seats.find((s) => s.role === 'witch')
  if (witch && witch.alive && (state.witchAntidoteLeft || state.witchPoisonLeft)) {
    if (witch.isHuman) {
      return { ...state, phase: 'night_witch' }
    }
    return resolveDawnPhase(applyAiWitchNight(state, witch))
  }
  return resolveDawnPhase(state)
}

function applyAiWitchNight(state: MatchState, witch: SeatPlayer): MatchState {
  let saved = false
  let poisonTarget: number | null = null
  let antidoteLeft = state.witchAntidoteLeft
  let poisonLeft = state.witchPoisonLeft
  const victim = state.tonightWolfTarget

  // 规则：首夜可自救，次夜起不可自救；同夜不可双药齐用
  if (antidoteLeft && victim !== null) {
    const canSaveVictim = victim !== witch.seat || state.round === 1
    const victimSusp = state.suspicion[witch.seat]?.[victim] ?? 45
    if (canSaveVictim && (state.round === 1 || victimSusp < 58)) {
      saved = true
      antidoteLeft = false
    }
  }

  if (!saved && poisonLeft && state.round >= 2) {
    const suspects = state.seats
      .filter((s) => s.alive && s.seat !== witch.seat)
      .sort(
        (a, b) =>
          (state.suspicion[witch.seat]?.[b.seat] ?? 50) -
          (state.suspicion[witch.seat]?.[a.seat] ?? 50),
      )
    const topSuspect = suspects[0]
    if (topSuspect && (state.suspicion[witch.seat]?.[topSuspect.seat] ?? 50) >= 72) {
      poisonTarget = topSuspect.seat
      poisonLeft = false
    }
  }

  const nextSusp = cloneSuspicion(state.suspicion)
  if (saved && victim !== null) {
    nextSusp[witch.seat][victim] = clamp((nextSusp[witch.seat][victim] ?? 45) - 24)
  }

  const actionText = saved
    ? `使用解药救起了被袭击的 ${victim}号`
    : poisonTarget !== null
      ? `使用毒药淘汰了高嫌疑的 ${poisonTarget}号（${ROLE_SPECS[getSeat(state, poisonTarget).role].name}）`
      : '选择今晚不用药'

  return {
    ...state,
    witchAntidoteLeft: antidoteLeft,
    witchPoisonLeft: poisonLeft,
    tonightWitchSaved: saved,
    tonightWitchPoisonTarget: poisonTarget,
    announcedSilverSeat: saved && victim !== null ? victim : state.announcedSilverSeat,
    suspicion: nextSusp,
    truthLogs: [
      ...state.truthLogs,
      {
        id: uid('truth_witch'),
        round: state.round,
        phaseTitle: `第${state.round}夜 · 女巫用药`,
        detail: `女巫 ${witch.seat}号${actionText}。`,
      },
    ],
  }
}

export function submitHumanWitchAction(
  state: MatchState,
  action: { type: 'save' } | { type: 'poison'; targetSeat: number } | { type: 'pass' },
): MatchState {
  let saved = false
  let poisonTarget: number | null = null
  let antidoteLeft = state.witchAntidoteLeft
  let poisonLeft = state.witchPoisonLeft
  const victim = state.tonightWolfTarget

  if (action.type === 'save' && antidoteLeft && victim !== null) {
    const canSave = victim !== state.humanSeat || state.round === 1
    if (canSave) {
      saved = true
      antidoteLeft = false
    }
  } else if (action.type === 'poison' && poisonLeft) {
    poisonTarget = action.targetSeat
    poisonLeft = false
  }

  const detail = saved
    ? `你（女巫 ${state.humanSeat}号）使用解药救起了 ${victim}号。`
    : poisonTarget !== null
      ? `你（女巫 ${state.humanSeat}号）使用毒药淘汰了 ${poisonTarget}号（${ROLE_SPECS[getSeat(state, poisonTarget).role].name}）。`
      : `你（女巫 ${state.humanSeat}号）选择今晚不用药。`

  const next: MatchState = {
    ...state,
    witchAntidoteLeft: antidoteLeft,
    witchPoisonLeft: poisonLeft,
    tonightWitchSaved: saved,
    tonightWitchPoisonTarget: poisonTarget,
    announcedSilverSeat: saved && victim !== null ? victim : state.announcedSilverSeat,
    truthLogs: [
      ...state.truthLogs,
      {
        id: uid('truth_hwitch'),
        round: state.round,
        phaseTitle: `第${state.round}夜 · 女巫用药`,
        detail,
      },
    ],
  }
  return resolveDawnPhase(next)
}

function cloneSuspicion(
  src: Record<number, Record<number, number>>,
): Record<number, Record<number, number>> {
  const out: Record<number, Record<number, number>> = {}
  for (const k of Object.keys(src)) {
    const num = Number(k)
    out[num] = { ...src[num] }
  }
  return out
}

/** 结算天亮死讯、首夜遗言、猎人夜间被刀反击及屠边胜负 */
function resolveDawnPhase(prev: MatchState): MatchState {
  const casualties: Array<{ seat: number; reason: OutReason }> = []
  if (prev.tonightWolfTarget !== null && !prev.tonightWitchSaved) {
    casualties.push({ seat: prev.tonightWolfTarget, reason: 'wolf' })
  }
  if (
    prev.tonightWitchPoisonTarget !== null &&
    !casualties.some((c) => c.seat === prev.tonightWitchPoisonTarget)
  ) {
    casualties.push({ seat: prev.tonightWitchPoisonTarget, reason: 'poison' })
  }

  casualties.sort((a, b) => a.seat - b.seat)
  const seats = prev.seats.map((s) => {
    const hit = casualties.find((c) => c.seat === s.seat)
    if (!hit) return s
    return {
      ...s,
      alive: false,
      outRound: prev.round,
      outReason: hit.reason,
    }
  })

  const casualtySeats = casualties.map((c) => c.seat)
  const dawnAnnouncement =
    casualtySeats.length === 0
      ? `第 ${prev.round} 天天亮了 —— 昨夜是【平安夜】，无人出局。`
      : `第 ${prev.round} 天天亮了 —— 昨夜 ${casualtySeats.map((n) => `${n}号`).join('、')} 出局（死因不公开）。`

  const newLogs = [
    ...prev.publicLogs,
    {
      id: uid('dawn'),
      round: prev.round,
      stageLabel: `第${prev.round}天 · 死讯`,
      seat: 0,
      isSystem: true,
      content: dawnAnnouncement,
    },
  ]

  // 首夜出局角色发表简短首夜遗言
  if (prev.round === 1 && casualtySeats.length > 0) {
    for (const cSeat of casualtySeats) {
      const deadPlayer = seats.find((s) => s.seat === cSeat)
      if (deadPlayer) {
        const lw =
          deadPlayer.role === 'seer'
            ? `我是真预言家！首夜验过 ${
                prev.realSeerChecks[0]
                  ? `${prev.realSeerChecks[0].targetSeat}号是${prev.realSeerChecks[0].isWolf ? '查杀狼' : '金水好人'}`
                  : '场上席位'
              }，请好人看清对跳票型！`
            : deadPlayer.role === 'witch'
              ? '我是女巫首夜倒牌，请好人仔细盯紧今天对跳预言家的发言漏洞！'
              : '首夜倒牌好人一张，请真预言家务必起跳带队，平民看清票型站边！'
        newLogs.push({
          id: uid('n1lw'),
          round: 1,
          stageLabel: '首夜遗言',
          seat: cSeat,
          content: lw,
        })
      }
    }
  }

  let next: MatchState = {
    ...prev,
    seats,
    dawnAnnouncement,
    lastNightCasualties: casualtySeats,
    publicLogs: newLogs,
  }

  // 先检查胜负
  const winCheck = checkTuBianWinner(next.seats)
  if (winCheck.winner) {
    return finishMatch(next, winCheck.winner, winCheck.reason)
  }

  // 检查是否有猎人因狼人袭击（非女巫毒药）出局
  const fallenHunter = casualties.find((c) => {
    const sp = next.seats.find((s) => s.seat === c.seat)
    return sp?.role === 'hunter' && c.reason === 'wolf'
  })

  if (fallenHunter) {
    const hunterPlayer = getSeat(next, fallenHunter.seat)
    if (hunterPlayer.isHuman) {
      return {
        ...next,
        phase: 'hunter_shoot',
        pendingHunterSeat: hunterPlayer.seat,
        hunterReturnPhase: 'day_speech',
      }
    }
    next = applyAiHunterShot(next, hunterPlayer.seat)
    const afterHunterWin = checkTuBianWinner(next.seats)
    if (afterHunterWin.winner) {
      return finishMatch(next, afterHunterWin.winner, afterHunterWin.reason)
    }
  }

  return prepareDaySpeeches(next)
}

function applyAiHunterShot(state: MatchState, hunterSeat: number): MatchState {
  const aliveTargets = state.seats.filter((s) => s.alive && s.seat !== hunterSeat)
  if (aliveTargets.length === 0) return state

  const sorted = [...aliveTargets].sort(
    (a, b) =>
      (state.suspicion[hunterSeat]?.[b.seat] ?? 50) -
      (state.suspicion[hunterSeat]?.[a.seat] ?? 50),
  )
  const target = sorted[0]
  const seats = state.seats.map((s) =>
    s.seat === target.seat
      ? { ...s, alive: false, outRound: state.round, outReason: 'hunter' as OutReason }
      : s,
  )
  const seatsWithClaim = seats.map((s) =>
    s.seat === hunterSeat ? { ...s, publicClaim: 'hunter' as PublicClaim } : s,
  )

  return {
    ...state,
    seats: seatsWithClaim,
    pendingHunterSeat: null,
    publicLogs: [
      ...state.publicLogs,
      {
        id: uid('hunter_ai'),
        round: state.round,
        stageLabel: '猎人反击',
        seat: hunterSeat,
        claimTag: '亮牌猎人',
        content: `${hunterSeat}号亮出【猎人】身份牌，发动猎弩带走了重点怀疑的 ${target.seat}号！`,
      },
    ],
    truthLogs: [
      ...state.truthLogs,
      {
        id: uid('truth_hunter'),
        round: state.round,
        phaseTitle: `第${state.round}轮 · 猎人反击`,
        detail: `猎人 ${hunterSeat}号出局发动技能，带走了 ${target.seat}号（${ROLE_SPECS[target.role].name}）。`,
      },
    ],
  }
}

export function submitHumanHunterShot(
  state: MatchState,
  targetSeat: number | null,
): MatchState {
  const hunterSeat = state.pendingHunterSeat ?? state.humanSeat
  let seats = state.seats.map((s) =>
    s.seat === hunterSeat ? { ...s, publicClaim: 'hunter' as PublicClaim } : s,
  )
  const publicLogs = [...state.publicLogs]
  const truthLogs = [...state.truthLogs]

  if (targetSeat !== null) {
    const target = getSeat(state, targetSeat)
    seats = seats.map((s) =>
      s.seat === targetSeat
        ? { ...s, alive: false, outRound: state.round, outReason: 'hunter' as OutReason }
        : s,
    )
    publicLogs.push({
      id: uid('hunter_h'),
      round: state.round,
      stageLabel: '猎人反击',
      seat: hunterSeat,
      claimTag: '亮牌猎人',
      content: `你（${hunterSeat}号猎人）发动猎弩反击，果断带走了 ${targetSeat}号！`,
    })
    truthLogs.push({
      id: uid('truth_hhunter'),
      round: state.round,
      phaseTitle: `第${state.round}轮 · 猎人反击`,
      detail: `你（猎人 ${hunterSeat}号）开弩带走了 ${targetSeat}号（${ROLE_SPECS[target.role].name}）。`,
    })
  } else {
    publicLogs.push({
      id: uid('hunter_pass'),
      round: state.round,
      stageLabel: '猎人压弩',
      seat: hunterSeat,
      content: `你（${hunterSeat}号）选择谨慎收起猎弩，未带走场上角色。`,
    })
  }

  const next: MatchState = {
    ...state,
    seats,
    pendingHunterSeat: null,
    publicLogs,
    truthLogs,
  }

  const winCheck = checkTuBianWinner(next.seats)
  if (winCheck.winner) {
    return finishMatch(next, winCheck.winner, winCheck.reason)
  }

  if (state.hunterReturnPhase === 'next_night') {
    return startNightPhase({ ...next, round: next.round + 1 })
  }
  return prepareDaySpeeches(next)
}

function prepareDaySpeeches(state: MatchState): MatchState {
  const alive = getAliveSeats(state).map((s) => s.seat)
  if (alive.length === 0) return state

  const pivot =
    state.lastNightCasualties.length > 0
      ? state.lastNightCasualties[0]
      : ((state.round * 3) % 9) + 1

  const ordered: number[] = []
  for (let offset = 1; offset <= 9; offset += 1) {
    const seatNum = ((pivot + offset - 1) % 9) + 1
    if (alive.includes(seatNum)) {
      ordered.push(seatNum)
    }
  }

  // 为本轮尚未伪造查验的 AI 悍跳狼准备一条本夜伪造查验
  const nextFake = { ...state.fakeSeerChecks }
  const jumpWolves = state.seats.filter(
    (s) => s.alive && !s.isHuman && s.role === 'werewolf' && s.wolfTactic === 'jump',
  )
  for (const jw of jumpWolves) {
    const history = nextFake[jw.seat] ? [...nextFake[jw.seat]] : []
    if (!history.some((h) => h.round === state.round)) {
      const checked = new Set(history.map((h) => h.targetSeat))
      const pool = state.seats.filter(
        (s) => s.alive && s.seat !== jw.seat && !checked.has(s.seat),
      )
      if (pool.length > 0) {
        const goodPool = pool.filter((p) => p.role !== 'werewolf')
        const pick = goodPool.length > 0 ? pickRandom(goodPool) : pickRandom(pool)
        // 55% 概率悍跳发好人查杀抗推，45% 概率发好人假金水拉票
        const fakeIsWolf = Math.random() < 0.55 && pick.role !== 'werewolf'
        history.push({
          round: state.round,
          targetSeat: pick.seat,
          isWolf: fakeIsWolf,
        })
        nextFake[jw.seat] = history
      }
    }
  }

  return {
    ...state,
    fakeSeerChecks: nextFake,
    phase: 'day_speech',
    speechQueue: ordered,
    speechCursor: 0,
  }
}

/** 推进下一位 AI 发言；若当前是玩家发言位则停下等待玩家表态；若队列结束则进入投票 */
export function stepDaySpeech(state: MatchState): MatchState {
  if (state.phase !== 'day_speech') return state
  if (state.speechCursor >= state.speechQueue.length) {
    return { ...state, phase: 'day_vote' }
  }
  const speakerSeat = state.speechQueue[state.speechCursor]
  const speaker = getSeat(state, speakerSeat)
  if (!speaker.alive) {
    const nextCursor = state.speechCursor + 1
    return nextCursor >= state.speechQueue.length
      ? { ...state, speechCursor: nextCursor, phase: 'day_vote' }
      : { ...state, speechCursor: nextCursor }
  }
  if (speaker.isHuman) {
    return state
  }
  return generateAiSeatSpeech(state, speaker)
}

/** 一键快进到玩家发言或投票环节 */
export function fastForwardSpeeches(state: MatchState): MatchState {
  let cur = state
  let guard = 0
  while (cur.phase === 'day_speech' && guard < 12) {
    guard += 1
    if (cur.speechCursor >= cur.speechQueue.length) {
      return { ...cur, phase: 'day_vote' }
    }
    const seatNum = cur.speechQueue[cur.speechCursor]
    const sp = getSeat(cur, seatNum)
    if (sp.alive && sp.isHuman) {
      return cur
    }
    cur = stepDaySpeech(cur)
  }
  return cur
}

function generateAiSeatSpeech(state: MatchState, speaker: SeatPlayer): MatchState {
  const susp = cloneSuspicion(state.suspicion)
  let claim: PublicClaim = speaker.publicClaim
  let claimTag: string | undefined
  let text = ''

  const seerJumpers = state.seats.filter((s) => s.publicClaim === 'seer')

  if (speaker.role === 'seer') {
    claim = 'seer'
    claimTag = '起跳预言家'
    const latest = state.realSeerChecks[state.realSeerChecks.length - 1]
    const chain = state.realSeerChecks
      .map((c) => `第${c.round}夜验${c.targetSeat}号【${c.isWolf ? '查杀' : '金水'}】`)
      .join('，')
    const rival = seerJumpers.find((j) => j.seat !== speaker.seat && j.alive)
    if (rival) {
      text = `我是全场唯一真预言家！报查验：${chain || '首夜已完成查验'}。${rival.seat}号敢和我对跳预言家必是悍跳狼，今天好人全票跟我放逐 ${rival.seat}号！`
      adjustAllGoodSuspicion(state, susp, rival.seat, 18, speaker.seat)
      adjustAllGoodSuspicion(state, susp, speaker.seat, -14)
    } else if (latest?.isWolf) {
      text = `真预言家起跳报信息：${chain}！今天轮次非常清楚，请全桌好人集中票型先把查杀狼 ${latest.targetSeat}号放逐出局！`
      adjustAllGoodSuspicion(state, susp, latest.targetSeat, 26, speaker.seat)
      adjustAllGoodSuspicion(state, susp, speaker.seat, -16)
    } else {
      const topSus = pickTopSuspectFor(state, susp, speaker.seat, [
        speaker.seat,
        latest?.targetSeat ?? 0,
      ])
      text = `真预言家亮牌：${chain}。后置位若有人敢悍跳对跳直接标狼打，暂归票外置位可疑的 ${topSus}号，听后置位表水。`
      if (latest) {
        adjustAllGoodSuspicion(state, susp, latest.targetSeat, -22, speaker.seat)
      }
      adjustAllGoodSuspicion(state, susp, speaker.seat, -14)
    }
  } else if (speaker.role === 'werewolf' && speaker.wolfTactic === 'jump') {
    claim = 'seer'
    claimTag = '起跳预言家'
    const fakeList = state.fakeSeerChecks[speaker.seat] ?? []
    const latestFake = fakeList[fakeList.length - 1]
    const fakeChain = fakeList
      .map((c) => `第${c.round}夜验${c.targetSeat}号【${c.isWolf ? '查杀' : '金水'}】`)
      .join('，')
    const rival = seerJumpers.find((j) => j.seat !== speaker.seat && j.alive)
    if (rival) {
      text = `别听${rival.seat}号悍跳狡辩！我才是真预言家，${fakeChain}。${rival.seat}号视角漏洞百出，今天好人别分票，全票放逐 ${rival.seat}号！`
      adjustAllGoodSuspicion(state, susp, rival.seat, 11, speaker.seat)
    } else if (latestFake?.isWolf) {
      text = `预言家起跳带队！${fakeChain}，心路历程很直接，看他状态就不像好人，今天全票跟我出 ${latestFake.targetSeat}号！`
      adjustAllGoodSuspicion(state, susp, latestFake.targetSeat, 14, speaker.seat)
    } else {
      const pushSeat = pickNonWolfTarget(state, [speaker.seat, latestFake?.targetSeat ?? 0])
      text = `我是预言家，${fakeChain}。外置位我看 ${pushSeat}号位置学和状态偏暗，今天建议重点听 ${pushSeat}号表水。`
    }
  } else if (
    speaker.role === 'witch' &&
    (state.round >= 2 || !state.witchAntidoteLeft)
  ) {
    claim = 'witch'
    claimTag = '起跳女巫'
    const silver = state.announcedSilverSeat
    const topSus = pickTopSuspectFor(state, susp, speaker.seat, [
      speaker.seat,
      silver ?? 0,
    ])
    const silverMsg = silver ? `首夜银水是 ${silver}号，` : ''
    text = `女巫牌起跳排坑！${silverMsg}好人视野已经逐步明朗，我手握药剂威慑，今天建议好人跟我归票放逐 ${topSus}号！`
    adjustAllGoodSuspicion(state, susp, speaker.seat, -28)
    if (silver) {
      adjustAllGoodSuspicion(state, susp, silver, -20)
    }
  } else if (speaker.role === 'werewolf') {
    // 倒钩狼或冲锋狼
    const jumpTeammate = state.seats.find(
      (s) => s.alive && s.role === 'werewolf' && s.seat !== speaker.seat && s.publicClaim === 'seer',
    )
    const realSeerClaimant = seerJumpers.find((s) => s.role !== 'werewolf' && s.alive)
    const pushTarget = pickNonWolfTarget(state, [speaker.seat])
    if (speaker.wolfTactic === 'hook' && realSeerClaimant) {
      text = `我认一张好人牌，听下来我反而觉得 ${realSeerClaimant.seat}号预言家面略大一点，但外置位 ${pushTarget}号发言太划水，今天想投 ${pushTarget}号看票型。`
      adjustAllGoodSuspicion(state, susp, speaker.seat, -6)
    } else if (jumpTeammate) {
      text = `平民表水，对比两边起跳状态，${jumpTeammate.seat}号的查验心路更扎实，我这轮站边 ${jumpTeammate.seat}号，建议出 ${realSeerClaimant?.seat ?? pushTarget}号。`
    } else {
      text = `好人牌过麦表水，前置位信息还不够充分，重点盯后置位起跳情况，目前看 ${pushTarget}号嫌疑偏高。`
    }
  } else {
    // 猎人（潜伏期）或平民严谨推理表水
    const aliveJumpers = seerJumpers.filter((s) => s.alive)
    const topSus = pickTopSuspectFor(state, susp, speaker.seat, [speaker.seat])
    if (aliveJumpers.length >= 2) {
      const trusted = [...aliveJumpers].sort(
        (a, b) => (susp[speaker.seat][a.seat] ?? 50) - (susp[speaker.seat][b.seat] ?? 50),
      )[0]
      const doubted = aliveJumpers.find((j) => j.seat !== trusted.seat) ?? aliveJumpers[1]
      text = `闭眼好人表水：盘一下对跳逻辑，${trusted.seat}号查验视角更正，${doubted.seat}号像起跳抗推的悍跳狼，这轮我站边 ${trusted.seat}号，出 ${doubted.seat}号！`
    } else if (speaker.persona === 'rigorous') {
      text = `闭眼好人牌，按屠边轮次算今天好人不能乱分票，综合场上已知发言矛盾，${topSus}号匪面最大，建议集中票型。`
    } else {
      text = `平民牌表水，我底牌干净不怕查验，目前听下来 ${topSus}号视角偏匪，今天投票我会重点考虑挂 ${topSus}号。`
    }
  }

  const nextSeats = state.seats.map((s) =>
    s.seat === speaker.seat ? { ...s, publicClaim: claim } : s,
  )
  const nextCursor = state.speechCursor + 1
  const nextPhase = nextCursor >= state.speechQueue.length ? 'day_vote' : 'day_speech'

  return {
    ...state,
    seats: nextSeats,
    suspicion: susp,
    speechCursor: nextCursor,
    phase: nextPhase,
    publicLogs: [
      ...state.publicLogs,
      {
        id: uid('sp'),
        round: state.round,
        stageLabel: `第${state.round}天 · 发言`,
        seat: speaker.seat,
        claimTag,
        content: text,
      },
    ],
  }
}

export function submitHumanSpeech(
  state: MatchState,
  draft: PlayerSpeechDraft,
): MatchState {
  const human = getSeat(state, state.humanSeat)
  const susp = cloneSuspicion(state.suspicion)
  const parts: string[] = []
  let claimTag: string | undefined

  if (draft.claim === 'seer') {
    claimTag = '起跳预言家'
    if (draft.checkTarget !== null) {
      parts.push(
        `我是预言家！昨夜查验 ${draft.checkTarget}号为【${draft.checkIsWolf ? '查杀狼人' : '金水好人'}】`,
      )
      // 影响全场 AI 信念矩阵：若玩家真预言家或伪装合理则获信，若胡乱查杀真神职则遭该神职反感
      const checkedSeat = getSeat(state, draft.checkTarget)
      for (const ai of state.seats) {
        if (ai.isHuman || !ai.alive || ai.role === 'werewolf') continue
        if (ai.seat === draft.checkTarget && draft.checkIsWolf) {
          // 被冤枉为查杀的好人立刻确认玩家是悍跳狼！
          susp[ai.seat][human.seat] = 96
        } else if (ai.role === 'seer') {
          // 真预言家看到有人对跳预言家，确认对方是悍跳狼！
          susp[ai.seat][human.seat] = 98
        } else {
          susp[ai.seat][human.seat] = clamp((susp[ai.seat][human.seat] ?? 45) - 12)
          susp[ai.seat][checkedSeat.seat] = clamp(
            (susp[ai.seat][checkedSeat.seat] ?? 45) + (draft.checkIsWolf ? 20 : -18),
          )
        }
      }
    } else {
      parts.push('我是预言家起跳带队，请全桌好人听我归票')
    }
  } else if (draft.claim === 'witch') {
    claimTag = '起跳女巫'
    parts.push('我是女巫起跳带队，手握药剂信息请好人信我')
    for (const ai of state.seats) {
      if (ai.isHuman || !ai.alive || ai.role === 'werewolf') continue
      if (ai.role === 'witch') {
        susp[ai.seat][human.seat] = 98
      } else {
        susp[ai.seat][human.seat] = clamp((susp[ai.seat][human.seat] ?? 45) - 16)
      }
    }
  } else if (draft.claim === 'hunter') {
    claimTag = '起跳猎人'
    parts.push('我亮猎人牌威慑全场，谁敢冲我直接猎弩带走')
    for (const ai of state.seats) {
      if (ai.isHuman || !ai.alive || ai.role === 'werewolf') continue
      susp[ai.seat][human.seat] =
        ai.role === 'hunter' ? 98 : clamp((susp[ai.seat][human.seat] ?? 45) - 14)
    }
  } else if (draft.claim === 'villager') {
    claimTag = '认平民'
    parts.push('我是一张闭眼平民好人牌，坦荡表水过麦')
  } else {
    parts.push('好人阵营视角盘逻辑')
  }

  if (draft.supportSeat !== null && draft.claim !== 'seer') {
    parts.push(`本轮我明确站边认可 ${draft.supportSeat}号为好人`)
    adjustAllGoodSuspicion(state, susp, draft.supportSeat, -7, human.seat)
  }

  if (draft.accuseSeat !== null) {
    parts.push(`重点怀疑 ${draft.accuseSeat}号逻辑变形，号召今天归票放逐 ${draft.accuseSeat}号！`)
    adjustAllGoodSuspicion(state, susp, draft.accuseSeat, 14, human.seat)
  } else {
    parts.push('暂不强行归票，听完后置位发言再定票型。')
  }

  const nextClaim = draft.claim !== 'none' ? draft.claim : human.publicClaim
  const nextSeats = state.seats.map((s) =>
    s.seat === human.seat ? { ...s, publicClaim: nextClaim } : s,
  )
  const nextCursor = state.speechCursor + 1
  const nextPhase = nextCursor >= state.speechQueue.length ? 'day_vote' : 'day_speech'

  return {
    ...state,
    seats: nextSeats,
    suspicion: susp,
    speechCursor: nextCursor,
    phase: nextPhase,
    publicLogs: [
      ...state.publicLogs,
      {
        id: uid('hsp'),
        round: state.round,
        stageLabel: `第${state.round}天 · 你的发言`,
        seat: human.seat,
        claimTag,
        content: parts.join('，'),
      },
    ],
  }
}

function adjustAllGoodSuspicion(
  state: MatchState,
  susp: Record<number, Record<number, number>>,
  targetSeat: number,
  delta: number,
  excludeObserver?: number,
) {
  for (const s of state.seats) {
    if (!s.alive || s.role === 'werewolf' || s.seat === targetSeat) continue
    if (excludeObserver && s.seat === excludeObserver) continue
    susp[s.seat][targetSeat] = clamp((susp[s.seat][targetSeat] ?? 45) + delta)
  }
}

function pickTopSuspectFor(
  state: MatchState,
  susp: Record<number, Record<number, number>>,
  observerSeat: number,
  excludeSeats: number[],
): number {
  const candidates = state.seats.filter(
    (s) => s.alive && !excludeSeats.includes(s.seat),
  )
  if (candidates.length === 0) return observerSeat
  candidates.sort(
    (a, b) => (susp[observerSeat]?.[b.seat] ?? 50) - (susp[observerSeat]?.[a.seat] ?? 50),
  )
  return candidates[0].seat
}

function pickNonWolfTarget(state: MatchState, excludeSeats: number[]): number {
  const goodAlive = state.seats.filter(
    (s) => s.alive && s.role !== 'werewolf' && !excludeSeats.includes(s.seat),
  )
  if (goodAlive.length === 0) {
    const anyAlive = state.seats.filter((s) => s.alive && !excludeSeats.includes(s.seat))
    return anyAlive[0]?.seat ?? 1
  }
  const jumpSeer = goodAlive.find((g) => g.publicClaim === 'seer')
  return jumpSeer ? jumpSeer.seat : pickRandom(goodAlive).seat
}

/** 提交首轮放逐投票（若最高票平票则自动进入平票 PK 台，否则进入放逐结算） */
export function submitDayVote(
  state: MatchState,
  humanTargetSeat: number | null,
): MatchState {
  const alive = getAliveSeats(state)
  const candidates = alive.map((s) => s.seat)
  const votes = computeAllVotes(state, alive, candidates, humanTargetSeat, false)
  const { tally, topSeats } = tallyVotes(votes)

  if (topSeats.length === 0) {
    // 全员弃票 -> 平安日
    const record: VoteRoundRecord = {
      round: state.round,
      isPk: false,
      votes,
      tally,
      exiledSeat: null,
      tiedSeats: [],
    }
    return {
      ...state,
      latestVoteRecord: record,
      voteHistory: [...state.voteHistory, record],
      pendingExiledSeat: null,
      phase: 'exile_result',
      publicLogs: [
        ...state.publicLogs,
        {
          id: uid('vote_empty'),
          round: state.round,
          stageLabel: `第${state.round}天 · 投票`,
          seat: 0,
          isSystem: true,
          content: '全员弃票，本日无人被放逐，即将进入黑夜。',
        },
      ],
    }
  }

  if (topSeats.length >= 2) {
    // 触发标准平票 PK 机制！
    const record: VoteRoundRecord = {
      round: state.round,
      isPk: false,
      votes,
      tally,
      exiledSeat: null,
      tiedSeats: topSeats,
    }
    return {
      ...state,
      latestVoteRecord: record,
      voteHistory: [...state.voteHistory, record],
      pkCandidates: topSeats,
      pkSpeechCursor: 0,
      phase: 'day_pk_speech',
      publicLogs: [
        ...state.publicLogs,
        {
          id: uid('vote_tie'),
          round: state.round,
          stageLabel: `第${state.round}天 · 平票PK`,
          seat: 0,
          isSystem: true,
          content: `首轮投票最高票平票：${topSeats.map((n) => `${n}号`).join(' 与 ')} 同票！进入平票 PK 辩词与二次投票。`,
        },
      ],
    }
  }

  const exiledSeat = topSeats[0]
  const record: VoteRoundRecord = {
    round: state.round,
    isPk: false,
    votes,
    tally,
    exiledSeat,
    tiedSeats: [],
  }
  return applyExileOutcome(state, record, exiledSeat)
}

/** 平票 PK 台轮流辩词 */
export function stepPkSpeech(
  state: MatchState,
  humanPkStatement?: string,
): MatchState {
  if (state.phase !== 'day_pk_speech') return state
  if (state.pkSpeechCursor >= state.pkCandidates.length) {
    return { ...state, phase: 'day_pk_vote' }
  }
  const speakerSeat = state.pkCandidates[state.pkSpeechCursor]
  const speaker = getSeat(state, speakerSeat)
  let line = ''

  if (speaker.isHuman) {
    if (!humanPkStatement) return state
    line = humanPkStatement
  } else if (speaker.role === 'werewolf') {
    const other = state.pkCandidates.find((c) => c !== speaker.seat) ?? 1
    line = `PK台最后表水：我真是好人牌被抗推上台，${other}号票型明显有狼队友保驾，今天不出 ${other}号好人轮次必崩！`
  } else if (speaker.role === 'seer' || speaker.role === 'witch' || speaker.role === 'hunter') {
    line = `PK台交底：我是真【${ROLE_SPECS[speaker.role].name}】神职牌！绝不能在PK台把我投出去，请好人回头改票投对面的狼位！`
  } else {
    const other = state.pkCandidates.find((c) => c !== speaker.seat) ?? 1
    line = `PK台平民表水：我底牌纯白平民无私心，对比票型 ${other}号才是狼队冲票保护的对象，请好人改票出 ${other}号！`
  }

  const nextCursor = state.pkSpeechCursor + 1
  return {
    ...state,
    pkSpeechCursor: nextCursor,
    phase: nextCursor >= state.pkCandidates.length ? 'day_pk_vote' : 'day_pk_speech',
    publicLogs: [
      ...state.publicLogs,
      {
        id: uid('pk_sp'),
        round: state.round,
        stageLabel: '平票PK辩词',
        seat: speaker.seat,
        content: line,
      },
    ],
  }
}

/** 二次 PK 投票（PK 台上角色无投票权，再次平票则本日平安日流局） */
export function submitPkVote(
  state: MatchState,
  humanTargetSeat: number | null,
): MatchState {
  const voters = getAliveSeats(state).filter(
    (s) => !state.pkCandidates.includes(s.seat),
  )
  const votes = computeAllVotes(state, voters, state.pkCandidates, humanTargetSeat, true)
  const { tally, topSeats } = tallyVotes(votes)

  if (topSeats.length !== 1) {
    const record: VoteRoundRecord = {
      round: state.round,
      isPk: true,
      votes,
      tally,
      exiledSeat: null,
      tiedSeats: topSeats,
    }
    return {
      ...state,
      latestVoteRecord: record,
      voteHistory: [...state.voteHistory, record],
      pendingExiledSeat: null,
      phase: 'exile_result',
      publicLogs: [
        ...state.publicLogs,
        {
          id: uid('pk_tie'),
          round: state.round,
          stageLabel: `第${state.round}天 · PK再次平票`,
          seat: 0,
          isSystem: true,
          content: '二次 PK 投票仍然平票！按标准规则本日平安日无人放逐，准备入夜。',
        },
      ],
    }
  }

  const exiledSeat = topSeats[0]
  const record: VoteRoundRecord = {
    round: state.round,
    isPk: true,
    votes,
    tally,
    exiledSeat,
    tiedSeats: [],
  }
  return applyExileOutcome(state, record, exiledSeat)
}

function computeAllVotes(
  state: MatchState,
  voters: SeatPlayer[],
  candidateSeats: number[],
  humanTargetSeat: number | null,
  isPk: boolean,
): VoteEntry[] {
  // 狼人冲锋协调：找到场上头号抗推好人目标
  const goodCandidates = candidateSeats.filter(
    (c) => getSeat(state, c).role !== 'werewolf',
  )
  const wolfRallyTarget =
    goodCandidates.find((c) => getSeat(state, c).publicClaim === 'seer') ??
    goodCandidates[0] ??
    candidateSeats[0]

  return voters.map((v) => {
    if (v.isHuman) {
      return { voterSeat: v.seat, targetSeat: humanTargetSeat }
    }
    const allowed = candidateSeats.filter((c) => c !== v.seat)
    if (allowed.length === 0) {
      return { voterSeat: v.seat, targetSeat: null }
    }
    if (v.role === 'werewolf') {
      if (v.wolfTactic === 'hook' && !isPk && Math.random() < 0.35) {
        // 倒钩狼偶有跟好人大票型做身份
        const topByGood = [...allowed].sort(
          (a, b) => (state.suspicion[1]?.[b] ?? 50) - (state.suspicion[1]?.[a] ?? 50),
        )[0]
        return { voterSeat: v.seat, targetSeat: topByGood }
      }
      const target = allowed.includes(wolfRallyTarget) ? wolfRallyTarget : allowed[0]
      return { voterSeat: v.seat, targetSeat: target }
    }
    // 好人按自身信念矩阵投嫌疑最高者
    const sorted = [...allowed].sort(
      (a, b) =>
        (state.suspicion[v.seat]?.[b] ?? 50) - (state.suspicion[v.seat]?.[a] ?? 50),
    )
    return { voterSeat: v.seat, targetSeat: sorted[0] }
  })
}

function tallyVotes(votes: VoteEntry[]): {
  tally: Record<number, number>
  topSeats: number[]
} {
  const tally: Record<number, number> = {}
  let maxVotes = 0
  for (const v of votes) {
    if (v.targetSeat === null) continue
    tally[v.targetSeat] = (tally[v.targetSeat] ?? 0) + 1
    if (tally[v.targetSeat] > maxVotes) {
      maxVotes = tally[v.targetSeat]
    }
  }
  if (maxVotes === 0) return { tally, topSeats: [] }
  const topSeats = Object.keys(tally)
    .map(Number)
    .filter((seat) => tally[seat] === maxVotes)
    .sort((a, b) => a - b)
  return { tally, topSeats }
}

function applyExileOutcome(
  state: MatchState,
  record: VoteRoundRecord,
  exiledSeat: number,
): MatchState {
  const exiledPlayer = getSeat(state, exiledSeat)
  const seats = state.seats.map((s) =>
    s.seat === exiledSeat
      ? { ...s, alive: false, outRound: state.round, outReason: 'vote' as OutReason }
      : s,
  )

  const lastWords =
    exiledPlayer.role === 'werewolf'
      ? `${exiledSeat}号遗言：好人票型算你们狠，但场上局势还没定，后置位继续盘吧。`
      : exiledPlayer.role === 'seer'
        ? `${exiledSeat}号遗言：你们把真预言家投出去了！女巫晚上务必开毒清悍跳狼挽回轮次！`
        : exiledPlayer.role === 'witch'
          ? `${exiledSeat}号遗言：女巫牌被抗推出局，请猎人和预言家稳住阵脚看清冲票狼位！`
          : `${exiledSeat}号遗言：好人牌被误放一张，大家复盘刚才冲我票的那几张牌，狼就在里面！`

  return {
    ...state,
    seats,
    latestVoteRecord: record,
    voteHistory: [...state.voteHistory, record],
    pendingExiledSeat: exiledSeat,
    phase: 'exile_result',
    publicLogs: [
      ...state.publicLogs,
      {
        id: uid('exile_sys'),
        round: state.round,
        stageLabel: `第${state.round}天 · 放逐结果`,
        seat: 0,
        isSystem: true,
        content: `投票结束：${exiledSeat}号以最高票（${record.tally[exiledSeat] ?? 1}票）被放逐出局！`,
      },
      {
        id: uid('exile_lw'),
        round: state.round,
        stageLabel: '放逐遗言',
        seat: exiledSeat,
        content: lastWords,
      },
    ],
    truthLogs: [
      ...state.truthLogs,
      {
        id: uid('truth_vote'),
        round: state.round,
        phaseTitle: `第${state.round}天 · 放逐投票`,
        detail: `${exiledSeat}号（真实身份：${ROLE_SPECS[exiledPlayer.role].name}）被公投放逐。票型：${record.votes
          .map((v) => `${v.voterSeat}->${v.targetSeat ?? '弃'}`)
          .join('，')}。`,
      },
    ],
  }
}

/** 玩家看完放逐票型公示后点击继续：判定胜负 → 猎人放逐反击 → 进入下一夜 */
export function proceedAfterExileResult(state: MatchState): MatchState {
  const winCheck = checkTuBianWinner(state.seats)
  if (winCheck.winner) {
    return finishMatch(state, winCheck.winner, winCheck.reason)
  }

  if (state.pendingExiledSeat !== null) {
    const exiled = getSeat(state, state.pendingExiledSeat)
    if (exiled.role === 'hunter') {
      if (exiled.isHuman) {
        return {
          ...state,
          phase: 'hunter_shoot',
          pendingHunterSeat: exiled.seat,
          hunterReturnPhase: 'next_night',
        }
      }
      const afterAiHunter = applyAiHunterShot(state, exiled.seat)
      const afterWin = checkTuBianWinner(afterAiHunter.seats)
      if (afterWin.winner) {
        return finishMatch(afterAiHunter, afterWin.winner, afterWin.reason)
      }
      return startNightPhase({ ...afterAiHunter, round: afterAiHunter.round + 1 })
    }
  }

  return startNightPhase({ ...state, round: state.round + 1 })
}

function finishMatch(
  state: MatchState,
  winner: CampType,
  reason: string,
): MatchState {
  return {
    ...state,
    phase: 'game_over',
    winner,
    winReason: reason,
    publicLogs: [
      ...state.publicLogs,
      {
        id: uid('gameover'),
        round: state.round,
        stageLabel: '终局揭晓',
        seat: 0,
        isSystem: true,
        content: reason,
      },
    ],
  }
}
