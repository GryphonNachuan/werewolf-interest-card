import type { RoleId } from '@/shared/werewolf-assets'

export type CampType = 'good' | 'wolf'
export type RoleGroup = 'wolf' | 'god' | 'villager'
export type OutReason = 'wolf' | 'poison' | 'vote' | 'hunter' | null
export type WolfTactic = 'jump' | 'hook' | 'charge' | null
export type PersonaStyle = 'rigorous' | 'sharp' | 'calm' | 'bold'
export type PublicClaim = 'none' | 'seer' | 'witch' | 'hunter' | 'villager'

export type MatchPhase =
  | 'deal'
  | 'night_wolf'
  | 'night_seer'
  | 'night_witch'
  | 'hunter_shoot'
  | 'day_speech'
  | 'day_vote'
  | 'day_pk_speech'
  | 'day_pk_vote'
  | 'exile_result'
  | 'game_over'

export interface RoleSpec {
  id: RoleId
  name: string
  camp: CampType
  group: RoleGroup
  badgeText: string
  abilityDesc: string
  winGoal: string
}

export interface SeatPlayer {
  seat: number
  isHuman: boolean
  role: RoleId
  alive: boolean
  outRound: number | null
  outReason: OutReason
  persona: PersonaStyle
  wolfTactic: WolfTactic
  publicClaim: PublicClaim
}

export interface SeerCheckRecord {
  round: number
  targetSeat: number
  isWolf: boolean
}

export interface SpeechEntry {
  id: string
  round: number
  stageLabel: string
  seat: number
  isSystem?: boolean
  claimTag?: string
  content: string
}

export interface VoteEntry {
  voterSeat: number
  targetSeat: number | null // null = 弃票
}

export interface VoteRoundRecord {
  round: number
  isPk: boolean
  votes: VoteEntry[]
  tally: Record<number, number>
  exiledSeat: number | null
  tiedSeats: number[]
}

export interface TruthLogEntry {
  id: string
  round: number
  phaseTitle: string
  detail: string
}

export interface PlayerSpeechDraft {
  claim: PublicClaim
  checkTarget: number | null
  checkIsWolf: boolean
  supportSeat: number | null
  accuseSeat: number | null
}

export interface MatchState {
  matchId: string
  round: number
  phase: MatchPhase
  cardRevealed: boolean
  humanSeat: number
  seats: SeatPlayer[]
  // 女巫药剂状态
  witchAntidoteLeft: boolean
  witchPoisonLeft: boolean
  // 当夜暂存
  tonightWolfTarget: number | null
  tonightSeerTarget: number | null
  tonightWitchSaved: boolean
  tonightWitchPoisonTarget: number | null
  // 查验记录（按查验者座位存：真预言家 & 悍跳狼伪造表）
  realSeerChecks: SeerCheckRecord[]
  fakeSeerChecks: Record<number, SeerCheckRecord[]>
  announcedSilverSeat: number | null
  // 猎人开枪上下文
  pendingHunterSeat: number | null
  hunterReturnPhase: 'day_speech' | 'next_night'
  // 白天发言队列
  dawnAnnouncement: string
  lastNightCasualties: number[]
  speechQueue: number[]
  speechCursor: number
  // 投票与平票 PK
  pkCandidates: number[]
  pkSpeechCursor: number
  latestVoteRecord: VoteRoundRecord | null
  voteHistory: VoteRoundRecord[]
  pendingExiledSeat: number | null
  // AI 嫌疑度矩阵 suspicion[observerSeat][targetSeat] 0..100 (越高越像狼)
  suspicion: Record<number, Record<number, number>>
  // 日志
  publicLogs: SpeechEntry[]
  truthLogs: TruthLogEntry[]
  // 终局
  winner: CampType | null
  winReason: string
}
