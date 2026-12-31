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
    abilityDesc: '每晚和狼队友一起袭击一名玩家；白天可以假装好人或冒充预言家误导大家。',
    winGoal: '淘汰全部3名神职，或淘汰全部3名平民即可获胜。',
  },
  seer: {
    id: 'seer',
    name: '预言家',
    camp: 'good',
    group: 'god',
    badgeText: '神职 · 查验',
    abilityDesc: '每晚可以查验一名存活玩家的阵营（好人或狼人），白天公布结果带领好人找狼。',
    winGoal: '找出并投出场上全部3名狼人。',
  },
  witch: {
    id: 'witch',
    name: '女巫',
    camp: 'good',
    group: 'god',
    badgeText: '神职 · 双药',
    abilityDesc: '有一瓶解药（第一晚可救自己，之后不可自救）和一瓶毒药，同一晚不能同时用两瓶药。',
    winGoal: '用解药救好人、用毒药淘汰狼人，帮好人赢得胜利。',
  },
  hunter: {
    id: 'hunter',
    name: '猎人',
    camp: 'good',
    group: 'god',
    badgeText: '神职 · 反击',
    abilityDesc: '被狼人袭击或白天被投出局时，可以反击带走任意一名存活玩家（被女巫毒死除外）。',
    winGoal: '隐藏身份或关键时刻带走狼人，帮好人赢得胜利。',
  },
  villager: {
    id: 'villager',
    name: '平民',
    camp: 'good',
    group: 'villager',
    badgeText: '好人 · 推理',
    abilityDesc: '没有夜间技能，白天根据大家的发言和投票找出真正的狼人并把他们投出去。',
    winGoal: '认清真假预言家，投票淘汰全部3名狼人。',
  },
}

export const CLAIM_LABELS: Record<PublicClaim, string> = {
  none: '未亮牌',
  seer: '自称预言家',
  witch: '自称女巫',
  hunter: '自称猎人',
  villager: '自称平民',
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
      reason: '预言家、女巫、猎人三名神职已全部出局，狼人阵营获胜！',
    }
  }
  if (villagers.length === 0) {
    return {
      winner: 'wolf',
      reason: '三名平民已全部出局，狼人阵营获胜！',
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
            ? `我是真预言家！昨晚查了 ${
                prev.realSeerChecks[0]
                  ? `${prev.realSeerChecks[0].targetSeat}号，他是${prev.realSeerChecks[0].isWolf ? '狼人' : '好人'}`
                  : '场上玩家'
              }，大家一定要看清今天的发言和投票！`
            : deadPlayer.role === 'witch'
              ? '我是女巫，第一晚就被淘汰了，大家一定要仔细听今天自称预言家的人谁在撒谎！'
              : '我是第一晚出局的好人，真预言家记得出来带队，大家别被假消息带偏了！'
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
  const variantIdx = (speaker.seat + state.round) % 3

  if (speaker.role === 'seer') {
    claim = 'seer'
    claimTag = '自称预言家'
    const latest = state.realSeerChecks[state.realSeerChecks.length - 1]
    const chain = state.realSeerChecks
      .map((c) => `第${c.round}晚查了${c.targetSeat}号（${c.isWolf ? '狼人' : '好人'}）`)
      .join('，')
    const rival = seerJumpers.find((j) => j.seat !== speaker.seat && j.alive)
    if (rival) {
      text = `我才是真预言家！${chain || '昨晚已经查验完毕'}。${rival.seat}号也在冒充预言家，他肯定是狼人，今天大家一起把 ${rival.seat}号投出去！`
      adjustAllGoodSuspicion(state, susp, rival.seat, 18, speaker.seat)
      adjustAllGoodSuspicion(state, susp, speaker.seat, -14)
    } else if (latest?.isWolf) {
      text = `我是预言家，报一下查验结果：${chain}！信息很明确，建议大家今天集中票数，先把狼人 ${latest.targetSeat}号投出局！`
      adjustAllGoodSuspicion(state, susp, latest.targetSeat, 26, speaker.seat)
      adjustAllGoodSuspicion(state, susp, speaker.seat, -16)
    } else {
      const topSus = pickTopSuspectFor(state, susp, speaker.seat, [
        speaker.seat,
        latest?.targetSeat ?? 0,
      ])
      text = `我是预言家，${chain}。如果后面还有人自称预言家那一定是假冒的；目前我觉得 ${topSus}号有点可疑，先听大家发言。`
      if (latest) {
        adjustAllGoodSuspicion(state, susp, latest.targetSeat, -22, speaker.seat)
      }
      adjustAllGoodSuspicion(state, susp, speaker.seat, -14)
    }
  } else if (speaker.role === 'werewolf' && speaker.wolfTactic === 'jump') {
    claim = 'seer'
    claimTag = '自称预言家'
    const fakeList = state.fakeSeerChecks[speaker.seat] ?? []
    const latestFake = fakeList[fakeList.length - 1]
    const fakeChain = fakeList
      .map((c) => `第${c.round}晚查了${c.targetSeat}号（${c.isWolf ? '狼人' : '好人'}）`)
      .join('，')
    const rival = seerJumpers.find((j) => j.seat !== speaker.seat && j.alive)
    if (rival) {
      text = `别信${rival.seat}号胡说！我才是真预言家，${fakeChain}。${rival.seat}号明显在编故事，今天大家别分散投票，一起投 ${rival.seat}号！`
      adjustAllGoodSuspicion(state, susp, rival.seat, 11, speaker.seat)
    } else if (latestFake?.isWolf) {
      text = `我是预言家！${fakeChain}，我觉得他刚才状态就很不对劲，今天建议大家跟我一起把 ${latestFake.targetSeat}号投出去！`
      adjustAllGoodSuspicion(state, susp, latestFake.targetSeat, 14, speaker.seat)
    } else {
      const pushSeat = pickNonWolfTarget(state, [speaker.seat, latestFake?.targetSeat ?? 0])
      text = `我是预言家，${fakeChain}。其他人里我觉得 ${pushSeat}号有点可疑，今天重点听听 ${pushSeat}号怎么说。`
    }
  } else if (
    speaker.role === 'witch' &&
    (state.round >= 2 || !state.witchAntidoteLeft)
  ) {
    claim = 'witch'
    claimTag = '自称女巫'
    const silver = state.announcedSilverSeat
    const topSus = pickTopSuspectFor(state, susp, speaker.seat, [
      speaker.seat,
      silver ?? 0,
    ])
    const silverMsg = silver ? `第一晚我用解药救了 ${silver}号，` : ''
    text = `我是女巫，出来帮大家理清局势！${silverMsg}综合目前的线索，我觉得 ${topSus}号最像狼人，建议今天一起投 ${topSus}号！`
    adjustAllGoodSuspicion(state, susp, speaker.seat, -28)
    if (silver) {
      adjustAllGoodSuspicion(state, susp, silver, -20)
    }
  } else if (speaker.role === 'werewolf') {
    const jumpTeammate = state.seats.find(
      (s) => s.alive && s.role === 'werewolf' && s.seat !== speaker.seat && s.publicClaim === 'seer',
    )
    const realSeerClaimant = seerJumpers.find((s) => s.role !== 'werewolf' && s.alive)
    const pushTarget = pickNonWolfTarget(state, [speaker.seat])
    if (speaker.wolfTactic === 'hook' && realSeerClaimant) {
      text = `我是好人，听下来我更相信 ${realSeerClaimant.seat}号像真预言家，不过 ${pushTarget}号一直很可疑，今天我想先投 ${pushTarget}号试试。`
      adjustAllGoodSuspicion(state, susp, speaker.seat, -6)
    } else if (jumpTeammate) {
      text = `我是普通平民，对比两位自称预言家的发言，${jumpTeammate.seat}号说得更可信，我支持 ${jumpTeammate.seat}号，建议投 ${realSeerClaimant?.seat ?? pushTarget}号。`
    } else {
      const earlyWolfLines = [
        `我是好人，现在线索还不多，先听后面有没有预言家出来，目前看 ${pushTarget}号有点可疑。`,
        `先简单说两句，我是普通好人，暂时还没看出谁是真预言家，不过感觉 ${pushTarget}号不太对劲。`,
        `我是好人牌，前面信息太少了不好判断，重点留意一下 ${pushTarget}号和后面的发言吧。`,
      ]
      text = earlyWolfLines[variantIdx]
    }
  } else {
    // 猎人（潜伏期）或平民推理发言
    const aliveJumpers = seerJumpers.filter((s) => s.alive)
    const topSus = pickTopSuspectFor(state, susp, speaker.seat, [speaker.seat])
    if (aliveJumpers.length >= 2) {
      const trusted = [...aliveJumpers].sort(
        (a, b) => (susp[speaker.seat][a.seat] ?? 50) - (susp[speaker.seat][b.seat] ?? 50),
      )[0]
      const doubted = aliveJumpers.find((j) => j.seat !== trusted.seat) ?? aliveJumpers[1]
      const dualLines = [
        `我是普通好人，对比两边发言，我觉得 ${trusted.seat}号更像真预言家，${doubted.seat}号像假冒的，今天我支持 ${trusted.seat}号，投 ${doubted.seat}号！`,
        `场上两个预言家里，${trusted.seat}号的查验听起来更合理，${doubted.seat}号破绽有点多，这轮我跟投 ${doubted.seat}号。`,
        `我是好人，两边都说自己是预言家，但 ${trusted.seat}号更可信一点，我准备把票投给 ${doubted.seat}号。`,
      ]
      text = dualLines[variantIdx]
    } else if (speaker.persona === 'rigorous') {
      const calmLines = [
        `我是好人，大家今天别随便分散投票，结合目前的信息，${topSus}号嫌疑最大，建议集中投他。`,
        `从现在的局势来看，好人必须团结起来，我觉得 ${topSus}号最像狼人，今天倾向投 ${topSus}号。`,
        `我是普通好人，大家仔细听听每个人的漏洞，目前我最怀疑的是 ${topSus}号。`,
      ]
      text = calmLines[variantIdx]
    } else {
      const casualLines = [
        `我是平民，底牌很干净，听了一圈感觉 ${topSus}号最可疑，待会儿投票我打算投 ${topSus}号。`,
        `普通好人发言，现在信息还不算全，但直觉觉得 ${topSus}号有点像狼人，先记着他。`,
        `我就是个普通好人，大家别投错了，目前看下来 ${topSus}号嫌疑偏高，我会重点关注他。`,
      ]
      text = casualLines[variantIdx]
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
    claimTag = '自称预言家'
    if (draft.checkTarget !== null) {
      parts.push(
        `我是预言家！昨晚查了 ${draft.checkTarget}号，他是【${draft.checkIsWolf ? '狼人' : '好人'}】`,
      )
      // 影响全场 AI 信念矩阵：若玩家真预言家或伪装合理则获信，若胡乱诬陷好人则遭识破
      const checkedSeat = getSeat(state, draft.checkTarget)
      for (const ai of state.seats) {
        if (ai.isHuman || !ai.alive || ai.role === 'werewolf') continue
        if (ai.seat === draft.checkTarget && draft.checkIsWolf) {
          susp[ai.seat][human.seat] = 96
        } else if (ai.role === 'seer') {
          susp[ai.seat][human.seat] = 98
        } else {
          susp[ai.seat][human.seat] = clamp((susp[ai.seat][human.seat] ?? 45) - 12)
          susp[ai.seat][checkedSeat.seat] = clamp(
            (susp[ai.seat][checkedSeat.seat] ?? 45) + (draft.checkIsWolf ? 20 : -18),
          )
        }
      }
    } else {
      parts.push('我是预言家，出来带大家找狼人')
    }
  } else if (draft.claim === 'witch') {
    claimTag = '自称女巫'
    parts.push('我是女巫，手上有药水线索，请好人相信我')
    for (const ai of state.seats) {
      if (ai.isHuman || !ai.alive || ai.role === 'werewolf') continue
      if (ai.role === 'witch') {
        susp[ai.seat][human.seat] = 98
      } else {
        susp[ai.seat][human.seat] = clamp((susp[ai.seat][human.seat] ?? 45) - 16)
      }
    }
  } else if (draft.claim === 'hunter') {
    claimTag = '自称猎人'
    parts.push('我是猎人，如果被投出局我可以直接带走一个人')
    for (const ai of state.seats) {
      if (ai.isHuman || !ai.alive || ai.role === 'werewolf') continue
      susp[ai.seat][human.seat] =
        ai.role === 'hunter' ? 98 : clamp((susp[ai.seat][human.seat] ?? 45) - 14)
    }
  } else if (draft.claim === 'villager') {
    claimTag = '自称平民'
    parts.push('我是普通平民，绝对是好人')
  } else {
    parts.push('我先正常分析一下局势')
  }

  if (draft.supportSeat !== null && draft.claim !== 'seer') {
    parts.push(`我比较相信 ${draft.supportSeat}号是好人`)
    adjustAllGoodSuspicion(state, susp, draft.supportSeat, -7, human.seat)
  }

  if (draft.accuseSeat !== null) {
    parts.push(`我怀疑 ${draft.accuseSeat}号像狼人，建议今天大家一起投 ${draft.accuseSeat}号！`)
    adjustAllGoodSuspicion(state, susp, draft.accuseSeat, 14, human.seat)
  } else {
    parts.push('具体投谁先听后面的人说完再决定。')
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
    line = `我是好人被冤枉了！刚才投我的明显有狼人带节奏，今天不把 ${other}号投出去，好人就要输了！`
  } else if (speaker.role === 'seer' || speaker.role === 'witch' || speaker.role === 'hunter') {
    line = `摊牌了，我是真【${ROLE_SPECS[speaker.role].name}】！千万别把我投出去，请大家改票投对面！`
  } else {
    const other = state.pkCandidates.find((c) => c !== speaker.seat) ?? 1
    line = `我真的是普通平民，大家看清刚才谁在保 ${other}号，请好人改票把 ${other}号投出去！`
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
      ? `${exiledSeat}号遗言：好吧这次算你们找对了，不过胜负还没分出来，继续吧。`
      : exiledPlayer.role === 'seer'
        ? `${exiledSeat}号遗言：你们把真预言家投出去了！女巫晚上记得把假冒预言家的人毒掉！`
        : exiledPlayer.role === 'witch'
          ? `${exiledSeat}号遗言：我是女巫被冤枉出局了，大家一定要盯紧刚才带头投我的人！`
          : `${exiledSeat}号遗言：我是好人被投错了，大家回头看看刚才投我的那几位，狼人就在里面！`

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
