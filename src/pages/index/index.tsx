/**
 * 暗夜狼人杀推理局 —— 兴趣卡落地页（完整 9 人预女猎标准局纯逻辑推理桌面）
 * 严格遵循个人页作品规范：无底部 TabBar / 自绘页面切换栏，深色一体式首屏导航避让，Tailwind 原子类优先。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { View, Text, Image, ScrollView } from '@tarojs/components'
import Taro, {
  useLoad,
  useDidShow,
  useDidHide,
  useUnload,
  useShareAppMessage,
} from '@tarojs/taro'
import { Button } from '@open-dy/vibecoding-sdk-taro/ui/button'
import { Badge } from '@open-dy/vibecoding-sdk-taro/ui/badge'
import {
  BookOpen,
  Eye,
  FastForward,
  Moon,
  RotateCcw,
  Shield,
  Sparkles,
  Sun,
} from '@open-dy/lucide-taro'
import { CustomNavSpace } from '@/components/custom-nav-space'
import { WEREWOLF_ASSETS, type RoleId } from '@/shared/werewolf-assets'
import {
  CLAIM_LABELS,
  ROLE_SPECS,
  createNewMatch,
  fastForwardSpeeches,
  getAliveSeats,
  getSeat,
  proceedAfterExileResult,
  revealHumanCard,
  startNightPhase,
  stepDaySpeech,
  stepPkSpeech,
  submitDayVote,
  submitHumanHunterShot,
  submitHumanSeerAction,
  submitHumanSpeech,
  submitHumanWitchAction,
  submitHumanWolfAction,
  submitPkVote,
} from '@/game/werewolf-engine'
import type { MatchState, PlayerSpeechDraft, PublicClaim } from '@/game/werewolf-types'

function useActualTti(ready: boolean, stage = 'game_ready') {
  const pageRef = useRef(Taro.getCurrentInstance().page)
  const sent = useRef(false)
  const shown = useRef(false)
  const [showVersion, setShowVersion] = useState(0)

  useDidShow(() => {
    shown.current = true
    sent.current = false
    setShowVersion((v) => v + 1)
  })
  useDidHide(() => {
    shown.current = false
  })
  useUnload(() => {
    pageRef.current = null
  })

  useEffect(() => {
    const page = pageRef.current
    if (!shown.current || !ready || sent.current || typeof page?.setData !== 'function') {
      return
    }
    try {
      page.setData({ __lynx_timing_actual_tti: { stage } })
      sent.current = true
    } catch {
      // Ignore observation failure
    }
  }, [showVersion, ready, stage])
}

const GOLD_BTN_STYLE = {
  backgroundImage: 'linear-gradient(135deg, #F3D58D 0%, #CFA047 100%)',
  color: '#141926',
} as const

const SERIF_TITLE_STYLE = {
  fontFamily: '"Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif',
  textShadow: '0 2px 10px rgba(232, 193, 112, 0.30)',
} as const

const ROLE_ORDER: RoleId[] = ['werewolf', 'seer', 'witch', 'hunter', 'villager']

const PK_DEFENSE_OPTIONS = [
  '我是真好人牌被狼队冲票抗推！请大家看清刚才投我的狼位，改票投对面！',
  '我的发言逻辑前后一致，对面才是悍跳/冲锋狼阵营，这轮出我好人必亏轮次！',
  '我身份干净坦荡，请场外清醒好人分清真假预言家视角，把票挂给对面！',
]

export default function Index() {
  const [match, setMatch] = useState<MatchState>(() => createNewMatch())
  const [entryNotice, setEntryNotice] = useState<string>('')
  const [selectedTarget, setSelectedTarget] = useState<number | null>(null)
  const [showIdentityModal, setShowIdentityModal] = useState(false)
  const [showRuleModal, setShowRuleModal] = useState(false)
  const [inspectSeatNum, setInspectSeatNum] = useState<number | null>(null)

  const [speechDraft, setSpeechDraft] = useState<PlayerSpeechDraft>({
    claim: 'none',
    checkTarget: null,
    checkIsWolf: true,
    supportSeat: null,
    accuseSeat: null,
  })

  useActualTti(true, 'game_ready')

  useLoad((query) => {
    if (query?.fromCard === '1') {
      const cardRole = typeof query?.cardRole === 'string' ? (query.cardRole as RoleId) : null
      const roleTitle = cardRole && ROLE_SPECS[cardRole] ? ROLE_SPECS[cardRole].name : null
      setEntryNotice(
        roleTitle
          ? `已从外层试推局（${roleTitle}视角）入场 · 本场9人完整局已重新随机洗牌发牌`
          : '已从外层兴趣卡入场 · 本场9人完整局已为您随机分配座位与底牌',
      )
    }
  })

  useShareAppMessage(({ from }) =>
    from === 'button'
      ? {
          targetType: 2,
          path: '/pages/index/index',
        }
      : {},
  )

  const humanPlayer = useMemo(() => getSeat(match, match.humanSeat), [match])
  const humanRoleSpec = ROLE_SPECS[humanPlayer.role]
  const alivePlayers = useMemo(() => getAliveSeats(match), [match])
  const wolfTeammates = useMemo(
    () =>
      match.seats.filter(
        (s) => s.role === 'werewolf' && s.seat !== match.humanSeat,
      ),
    [match.seats, match.humanSeat],
  )

  const currentSpeakerSeat =
    match.phase === 'day_speech'
      ? match.speechQueue[match.speechCursor] ?? null
      : match.phase === 'day_pk_speech'
        ? match.pkCandidates[match.pkSpeechCursor] ?? null
        : null

  const isHumanSpeaking =
    match.phase === 'day_speech' &&
    currentSpeakerSeat === match.humanSeat &&
    humanPlayer.alive

  const isHumanPkSpeaking =
    match.phase === 'day_pk_speech' &&
    currentSpeakerSeat === match.humanSeat &&
    humanPlayer.alive

  // 当轮到玩家白天发言时，若玩家是真预言家且有最新查验，贴心预填真实查验供其一键起跳（也可自行修改藏身份）
  useEffect(() => {
    if (isHumanSpeaking) {
      const latestCheck = match.realSeerChecks[match.realSeerChecks.length - 1]
      if (humanPlayer.role === 'seer' && latestCheck) {
        setSpeechDraft({
          claim: 'seer',
          checkTarget: latestCheck.targetSeat,
          checkIsWolf: latestCheck.isWolf,
          supportSeat: null,
          accuseSeat: latestCheck.isWolf ? latestCheck.targetSeat : null,
        })
      } else {
        setSpeechDraft({
          claim: humanPlayer.publicClaim !== 'none' ? humanPlayer.publicClaim : 'none',
          checkTarget: null,
          checkIsWolf: true,
          supportSeat: null,
          accuseSeat: null,
        })
      }
    }
  }, [isHumanSpeaking, humanPlayer.role, humanPlayer.publicClaim, match.realSeerChecks])

  const handleRestartMatch = useCallback(() => {
    setMatch(createNewMatch())
    setSelectedTarget(null)
    setInspectSeatNum(null)
    setShowIdentityModal(false)
  }, [])

  const handleFlipDealCard = useCallback(() => {
    setMatch((m) => revealHumanCard(m))
  }, [])

  const handleEnterFirstNight = useCallback(() => {
    setSelectedTarget(null)
    setMatch((m) => startNightPhase(m))
  }, [])

  const isNightPhase =
    match.phase === 'night_wolf' ||
    match.phase === 'night_seer' ||
    match.phase === 'night_witch'

  const recentLogs = useMemo(() => {
    const slice = match.publicLogs.slice(-14)
    return slice
  }, [match.publicLogs])

  const inspectedPlayer =
    inspectSeatNum !== null ? getSeat(match, inspectSeatNum) : null
  const inspectedLogs = useMemo(() => {
    if (inspectSeatNum === null) return []
    return match.publicLogs.filter((l) => l.seat === inspectSeatNum)
  }, [match.publicLogs, inspectSeatNum])

  const humanCampWon =
    match.winner !== null && match.winner === humanRoleSpec.camp
  const isWitchSelfSaveBlocked =
    match.tonightWolfTarget === match.humanSeat && match.round > 1
  const isVoteSubmitDisabled =
    humanPlayer.alive ? selectedTarget === null : false

  return (
    <View className="flex min-h-screen flex-col bg-slate-950 text-slate-100 pb-8">
      <CustomNavSpace />

      {/* 顶部一体式牌桌状态栏（不占顶部中间关注区，无底部 TabBar） */}
      <View className="px-3.5 pt-2 pb-2.5 flex items-center justify-between gap-2 border-b border-amber-500/20">
        <View className="flex items-center gap-2 min-w-0">
          <View className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-500/15 border border-amber-400/40">
            {isNightPhase ? (
              <Moon size={14} color="#E8C170" strokeWidth={2} />
            ) : (
              <Sun size={14} color="#E8C170" strokeWidth={2} />
            )}
          </View>
          <View className="min-w-0">
            <Text
              style={SERIF_TITLE_STYLE}
              className="block text-sm font-bold text-amber-100 whitespace-nowrap"
            >
              {match.phase === 'deal'
                ? '✦ 开局随机发牌'
                : match.phase === 'game_over'
                  ? '✦ 终局上帝复盘'
                  : isNightPhase
                    ? `☾ 第${match.round}夜·暗夜行动`
                    : `✦ 第${match.round}天·圆桌博弈`}
            </Text>
            <Text className="block text-xs text-slate-400 whitespace-nowrap">
              {`存活 ${alivePlayers.length}/9 · 你是${match.humanSeat}号`}
            </Text>
          </View>
        </View>

        <View className="flex items-center gap-2">
          {match.cardRevealed ? (
            <Button
              variant="outline"
              size="xs"
              className="border-amber-400/40 bg-slate-900/90 text-amber-200"
              onClick={() => setShowIdentityModal(true)}
            >
              <Eye size={13} color="#FDE68A" />
              <Text className="ml-1 text-xs text-amber-200">底牌</Text>
            </Button>
          ) : null}
          <Button
            variant="outline"
            size="xs"
            className="border-slate-700 bg-slate-900/90 text-slate-200"
            onClick={() => setShowRuleModal(true)}
          >
            <BookOpen size={13} color="#CBD5E1" />
            <Text className="ml-1 text-xs text-slate-200">图鉴</Text>
          </Button>
          <Button
            variant="outline"
            size="xs"
            className="border-slate-700 bg-slate-900/90 text-slate-200"
            onClick={handleRestartMatch}
          >
            <RotateCcw size={13} color="#CBD5E1" />
            <Text className="ml-1 text-xs text-slate-200">重开</Text>
          </Button>
        </View>
      </View>

      {entryNotice.length > 0 ? (
        <View className="mx-4 mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2">
          <Text className="block text-xs text-amber-200">{entryNotice}</Text>
        </View>
      ) : null}

      {/* 阶段 1：开局随机抽牌与翻牌仪式（翻牌后自动折叠顶部横幅，确保入夜按钮100%留在首屏内） */}
      {match.phase === 'deal' ? (
        <View className="px-4 pt-3 flex flex-col gap-3">
          {!match.cardRevealed ? (
            <View className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-slate-900">
              <Image
                src={WEREWOLF_ASSETS.entryCover}
                mode="aspectFill"
                className="w-full h-36"
              />
              <View className="p-3 bg-slate-900/95 border-t border-amber-500/20">
                <View className="flex items-center justify-between mb-1">
                  <Text
                    style={SERIF_TITLE_STYLE}
                    className="text-base font-bold text-amber-100"
                  >
                    9人预女猎标准局 · 纯逻辑对局
                  </Text>
                  <Badge className="bg-amber-500/20 text-amber-200 border border-amber-400/40">
                    屠边获胜
                  </Badge>
                </View>
                <Text className="block text-xs leading-5 text-slate-300">
                  3狼人 · 预言家 · 女巫 · 猎人 · 3平民。每局座位与身份完全随机洗牌。
                </Text>
              </View>
            </View>
          ) : (
            <View className="flex items-center justify-between rounded-xl border border-amber-500/25 bg-slate-900/80 px-3 py-2">
              <Text className="text-xs text-amber-200/90">
                9人预女猎标准局（3狼 · 预女猎 · 3民）
              </Text>
              <Text className="text-xs text-amber-300 font-medium">屠边规则</Text>
            </View>
          )}

          <View className="rounded-2xl border border-amber-500/30 bg-slate-900/90 p-3.5 flex flex-col items-center">
            <Text
              style={SERIF_TITLE_STYLE}
              className="block text-sm font-bold text-amber-100 mb-0.5"
            >
              {`✦ 本局你已随机落座【${match.humanSeat}号席位】 ✦`}
            </Text>
            <Text className="block text-xs text-slate-400 mb-3">
              {match.cardRevealed
                ? `你的本局底牌为【${humanRoleSpec.name}】，确认职责后即可入夜`
                : '点击下方鎏金星盘暗牌，揭晓你的本局隐藏身份'}
            </Text>

            <View
              className="relative w-36 h-48 rounded-xl overflow-hidden border-2 border-amber-400/70 shadow-lg bg-slate-950 mb-3"
              onClick={() => {
                if (!match.cardRevealed) handleFlipDealCard()
              }}
            >
              <Image
                src={WEREWOLF_ASSETS.roles[humanPlayer.role]}
                mode="aspectFill"
                className="absolute inset-0 w-full h-full rounded-xl"
              />
              <Image
                src={WEREWOLF_ASSETS.cardBack}
                mode="aspectFill"
                className={`absolute inset-0 w-full h-full rounded-xl transition-opacity duration-200 ${
                  match.cardRevealed ? 'opacity-0' : 'opacity-100'
                }`}
              />
            </View>

            {match.cardRevealed ? (
              <View className="w-full rounded-xl bg-slate-950/90 border border-amber-500/25 p-3 mb-3">
                <View className="flex items-center justify-between mb-1">
                  <Text
                    style={SERIF_TITLE_STYLE}
                    className="text-base font-bold text-amber-100"
                  >
                    {`${match.humanSeat}号 · ${humanRoleSpec.name}`}
                  </Text>
                  <Badge
                    className={
                      humanRoleSpec.camp === 'wolf'
                        ? 'bg-rose-500/20 text-rose-200 border border-rose-400/50'
                        : 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                    }
                  >
                    {humanRoleSpec.badgeText}
                  </Badge>
                </View>
                <Text className="block text-xs leading-5 text-slate-300 mb-1">
                  {humanRoleSpec.abilityDesc}
                </Text>
                {humanPlayer.role === 'werewolf' ? (
                  <Text className="block text-xs font-medium text-rose-300">
                    {`你的本局狼队友：${wolfTeammates.map((w) => `${w.seat}号`).join('、')}`}
                  </Text>
                ) : (
                  <Text className="block text-xs text-amber-300/90">
                    {`获胜目标：${humanRoleSpec.winGoal}`}
                  </Text>
                )}
              </View>
            ) : null}

            <View className="w-full flex gap-2.5">
              {!match.cardRevealed ? (
                <Button
                  size="lg"
                  style={GOLD_BTN_STYLE}
                  className="flex-1 border border-amber-200/50 font-bold"
                  onClick={handleFlipDealCard}
                >
                  点击翻开本局身份牌
                </Button>
              ) : (
                <>
                  <Button
                    variant="outline"
                    size="lg"
                    className="border-amber-500/30 bg-slate-950 text-slate-200"
                    onClick={handleRestartMatch}
                  >
                    重洗换局
                  </Button>
                  <Button
                    size="lg"
                    style={GOLD_BTN_STYLE}
                    className="flex-1 border border-amber-200/50 font-bold"
                    onClick={handleEnterFirstNight}
                  >
                    天黑闭眼 · 进入第一夜
                  </Button>
                </>
              )}
            </View>
          </View>
        </View>
      ) : (
        /* 阶段 2～终局：9 人圆桌实时牌局主桌面 */
        <View className="px-4 pt-3 flex flex-col gap-3.5">
          {/* 玩家本局塔罗身份微缩焦点条 + 1～9号圆桌席位（去套娃细线牌桌风格） */}
          <View className="flex items-center gap-3 rounded-2xl border border-amber-500/30 bg-slate-900/95 p-2.5">
            <Image
              src={WEREWOLF_ASSETS.roles[humanPlayer.role]}
              mode="aspectFill"
              className="w-11 h-14 rounded-lg border border-amber-400/60 shrink-0"
            />
            <View className="flex-1 min-w-0">
              <View className="flex items-center justify-between">
                <Text
                  style={SERIF_TITLE_STYLE}
                  className="text-sm font-bold text-amber-100"
                >
                  {`你的底牌：${match.humanSeat}号 · ${humanRoleSpec.name}`}
                </Text>
                <Text className="text-xs text-amber-300/90">
                  {humanPlayer.alive ? '☾ 存活在局' : '✦ 已出局旁观'}
                </Text>
              </View>
              <Text className="block text-xs text-slate-400 truncate mt-0.5">
                {humanRoleSpec.winGoal}
              </Text>
            </View>
          </View>

          <View className="rounded-2xl border border-amber-500/25 bg-slate-900/80 p-3">
            <View className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-amber-500/15">
              <Text
                style={SERIF_TITLE_STYLE}
                className="text-xs font-bold text-amber-100 whitespace-nowrap"
              >
                ✦ 九人圆桌席位（点席位查发言档案）
              </Text>
              <Text className="text-xs text-slate-400 whitespace-nowrap">
                屠边局
              </Text>
            </View>

            <View className="grid grid-cols-3 gap-2">
              {match.seats.map((s) => {
                const isSpeaking = currentSpeakerSeat === s.seat
                const isWolfMate =
                  humanPlayer.role === 'werewolf' && s.role === 'werewolf'
                const showRealRole =
                  match.phase === 'game_over' || s.isHuman || isWolfMate
                const seerChecked =
                  humanPlayer.role === 'seer'
                    ? match.realSeerChecks.find((c) => c.targetSeat === s.seat)
                    : undefined

                return (
                  <View
                    key={s.seat}
                    onClick={() => setInspectSeatNum(s.seat)}
                    className={`rounded-lg px-2 py-1.5 border transition-opacity ${
                      !s.alive
                        ? 'border-slate-800/70 bg-slate-950/40 opacity-55'
                        : isSpeaking
                          ? 'border-amber-400/80 bg-amber-500/15'
                          : s.isHuman
                            ? 'border-amber-400/45 bg-slate-800/75'
                            : 'border-slate-800/90 bg-slate-950/65'
                    }`}
                  >
                    <View className="flex items-center justify-between mb-1">
                      <View className="flex items-center gap-1">
                        <Text className="text-xs font-bold text-slate-100">
                          {`${s.seat}号`}
                        </Text>
                        {s.isHuman ? (
                          <Text className="text-xs font-semibold text-amber-300">
                            你
                          </Text>
                        ) : null}
                      </View>
                      <Text
                        className={`text-xs font-medium ${
                          !s.alive
                            ? 'text-rose-400'
                            : isSpeaking
                              ? 'text-amber-300'
                              : 'text-slate-300'
                        }`}
                      >
                        {!s.alive ? '出局' : isSpeaking ? '发言' : '在场'}
                      </Text>
                    </View>

                    <View className="flex flex-wrap items-center gap-1 min-h-5">
                      {showRealRole ? (
                        <Text
                          className={`text-xs px-1.5 py-0.5 rounded ${
                            s.role === 'werewolf'
                              ? 'bg-rose-500/25 text-rose-200'
                              : 'bg-amber-500/20 text-amber-200'
                          }`}
                        >
                          {ROLE_SPECS[s.role].name}
                        </Text>
                      ) : s.publicClaim !== 'none' ? (
                        <Text className="text-xs px-1.5 py-0.5 rounded bg-indigo-500/25 text-indigo-200">
                          {CLAIM_LABELS[s.publicClaim]}
                        </Text>
                      ) : (
                        <Text className="text-xs text-slate-500">身份未知</Text>
                      )}

                      {seerChecked ? (
                        <Text
                          className={`text-xs px-1 py-0.5 rounded ${
                            seerChecked.isWolf
                              ? 'bg-rose-500/30 text-rose-200'
                              : 'bg-emerald-500/25 text-emerald-200'
                          }`}
                        >
                          {seerChecked.isWolf ? '查杀' : '金水'}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                )
              })}
            </View>
          </View>

          {/* 当前阶段核心交互行动面板 */}
          {match.phase === 'night_wolf' ? (
            <View className="rounded-2xl border border-rose-500/40 bg-slate-900 p-3.5">
              <View className="flex items-center gap-2 mb-2">
                <Image
                  src={WEREWOLF_ASSETS.roles.werewolf}
                  mode="aspectFill"
                  className="w-12 h-16 rounded-lg border border-rose-400/50"
                />
                <View className="flex-1">
                  <Text className="block text-sm font-bold text-rose-200">
                    狼人请睁眼 · 选择今晚袭击目标
                  </Text>
                  <Text className="block text-xs text-slate-300 mt-0.5">
                    {wolfTeammates.length > 0
                      ? `狼队友：${wolfTeammates
                          .map((w) => `${w.seat}号${w.alive ? '' : '(已出局)'}`)
                          .join('、')}（首夜也可选择自刀博取女巫银水）`
                      : '你是场上最后一名孤狼，请谨慎选择刀口'}
                  </Text>
                </View>
              </View>

              <View className="grid grid-cols-3 gap-2 my-2.5">
                {alivePlayers.map((p) => (
                  <Button
                    key={p.seat}
                    variant={selectedTarget === p.seat ? 'default' : 'outline'}
                    size="sm"
                    className={
                      selectedTarget === p.seat
                        ? 'bg-rose-500 text-white border-rose-400'
                        : 'bg-slate-950 border-slate-700 text-slate-200'
                    }
                    onClick={() => setSelectedTarget(p.seat)}
                  >
                    {`袭击 ${p.seat}号${p.role === 'werewolf' ? '(狼)' : ''}`}
                  </Button>
                ))}
              </View>

              <Button
                size="lg"
                disabled={selectedTarget === null}
                className="w-full bg-rose-500 text-white font-semibold"
                onClick={() => {
                  if (selectedTarget !== null) {
                    const t = selectedTarget
                    setSelectedTarget(null)
                    setMatch((m) => submitHumanWolfAction(m, t))
                  }
                }}
              >
                {selectedTarget !== null
                  ? `确认袭击 ${selectedTarget}号`
                  : '请先点选今晚袭击席位'}
              </Button>
            </View>
          ) : null}

          {match.phase === 'night_seer' ? (
            <View className="rounded-2xl border border-indigo-400/40 bg-slate-900 p-3.5">
              <View className="flex items-center gap-2 mb-2">
                <Image
                  src={WEREWOLF_ASSETS.roles.seer}
                  mode="aspectFill"
                  className="w-12 h-16 rounded-lg border border-amber-400/50"
                />
                <View className="flex-1">
                  <Text className="block text-sm font-bold text-amber-200">
                    预言家请睁眼 · 选择查验席位
                  </Text>
                  <Text className="block text-xs text-slate-300 mt-0.5">
                    {match.realSeerChecks.length > 0
                      ? `已查验：${match.realSeerChecks
                          .map((c) => `${c.targetSeat}号(${c.isWolf ? '查杀' : '金水'})`)
                          .join('、')}`
                      : '首夜查验将为你建立第一条铁逻辑线索'}
                  </Text>
                </View>
              </View>

              <View className="grid grid-cols-3 gap-2 my-2.5">
                {alivePlayers
                  .filter((p) => p.seat !== match.humanSeat)
                  .map((p) => {
                    const already = match.realSeerChecks.some(
                      (c) => c.targetSeat === p.seat,
                    )
                    return (
                      <Button
                        key={p.seat}
                        variant={selectedTarget === p.seat ? 'default' : 'outline'}
                        size="sm"
                        disabled={already}
                        className={
                          selectedTarget === p.seat
                            ? 'bg-amber-400 text-slate-950 font-semibold'
                            : 'bg-slate-950 border-slate-700 text-slate-200'
                        }
                        onClick={() => setSelectedTarget(p.seat)}
                      >
                        {already ? `${p.seat}号已验` : `查验 ${p.seat}号`}
                      </Button>
                    )
                  })}
              </View>

              <Button
                size="lg"
                disabled={selectedTarget === null}
                className="w-full bg-amber-400 text-slate-950 font-semibold"
                onClick={() => {
                  if (selectedTarget !== null) {
                    const t = selectedTarget
                    setSelectedTarget(null)
                    setMatch((m) => submitHumanSeerAction(m, t))
                  }
                }}
              >
                {selectedTarget !== null
                  ? `水晶球查验 ${selectedTarget}号真伪`
                  : '请点选一名存活席位查验'}
              </Button>
            </View>
          ) : null}

          {match.phase === 'night_witch' ? (
            <View className="rounded-2xl border border-emerald-400/40 bg-slate-900 p-3.5">
              <View className="flex items-center gap-2 mb-2.5">
                <Image
                  src={WEREWOLF_ASSETS.roles.witch}
                  mode="aspectFill"
                  className="w-12 h-16 rounded-lg border border-emerald-400/50"
                />
                <View className="flex-1">
                  <Text className="block text-sm font-bold text-emerald-200">
                    女巫请睁眼 · 抉择解药与毒药
                  </Text>
                  <Text className="block text-xs text-slate-300 mt-0.5">
                    {match.witchAntidoteLeft && match.tonightWolfTarget !== null
                      ? `昨夜刀口提示：【${match.tonightWolfTarget}号】遭狼人袭击${
                          match.tonightWolfTarget === match.humanSeat && match.round > 1
                            ? '（次夜起女巫不可自救）'
                            : ''
                        }`
                      : '解药已耗尽，无法获知今晚狼人刀口'}
                  </Text>
                </View>
              </View>

              {match.witchAntidoteLeft && match.tonightWolfTarget !== null ? (
                <Button
                  size="lg"
                  disabled={isWitchSelfSaveBlocked}
                  className="w-full mb-2.5 bg-emerald-500 text-slate-950 font-semibold"
                  onClick={() => {
                    setSelectedTarget(null)
                    setMatch((m) => submitHumanWitchAction(m, { type: 'save' }))
                  }}
                >
                  {match.tonightWolfTarget === match.humanSeat && match.round > 1
                    ? '次夜起不可使用解药自救'
                    : `使用解药救起 ${match.tonightWolfTarget}号（银水）`}
                </Button>
              ) : null}

              {match.witchPoisonLeft ? (
                <View className="mb-2.5">
                  <Text className="block text-xs text-purple-200 mb-1.5">
                    或选择使用【毒药】淘汰一名可疑角色（同夜解药与毒药仅可用一瓶）：
                  </Text>
                  <View className="grid grid-cols-4 gap-1.5 mb-2">
                    {alivePlayers
                      .filter((p) => p.seat !== match.humanSeat)
                      .map((p) => (
                        <Button
                          key={p.seat}
                          variant={selectedTarget === p.seat ? 'default' : 'outline'}
                          size="xs"
                          className={
                            selectedTarget === p.seat
                              ? 'bg-purple-500 text-white'
                              : 'bg-slate-950 border-slate-700 text-slate-200'
                          }
                          onClick={() => setSelectedTarget(p.seat)}
                        >
                          {`毒 ${p.seat}号`}
                        </Button>
                      ))}
                  </View>
                  {selectedTarget !== null ? (
                    <Button
                      size="default"
                      className="w-full bg-purple-500 text-white font-semibold"
                      onClick={() => {
                        const t = selectedTarget
                        setSelectedTarget(null)
                        setMatch((m) =>
                          submitHumanWitchAction(m, { type: 'poison', targetSeat: t }),
                        )
                      }}
                    >
                      {`确认使用毒药淘汰 ${selectedTarget}号`}
                    </Button>
                  ) : null}
                </View>
              ) : null}

              <Button
                variant="outline"
                size="default"
                className="w-full border-slate-700 bg-slate-950 text-slate-200"
                onClick={() => {
                  setSelectedTarget(null)
                  setMatch((m) => submitHumanWitchAction(m, { type: 'pass' }))
                }}
              >
                今晚保留药剂（不用药闭眼）
              </Button>
            </View>
          ) : null}

          {/* 猎人出局反击面板 */}
          {match.phase === 'hunter_shoot' ? (
            <View className="rounded-2xl border border-amber-400/60 bg-slate-900 p-3.5">
              <View className="flex items-center gap-2 mb-2.5">
                <Image
                  src={WEREWOLF_ASSETS.roles.hunter}
                  mode="aspectFill"
                  className="w-12 h-16 rounded-lg border border-amber-400"
                />
                <View className="flex-1">
                  <Text className="block text-sm font-bold text-amber-200">
                    猎人发动反击 · 请选择猎弩带走目标
                  </Text>
                  <Text className="block text-xs text-slate-300 mt-0.5">
                    你已出局且未被毒药封印，可翻牌发动猎弩带走场上任意一人，或谨慎压弩放弃。
                  </Text>
                </View>
              </View>

              <View className="grid grid-cols-3 gap-2 mb-2.5">
                {alivePlayers.map((p) => (
                  <Button
                    key={p.seat}
                    variant={selectedTarget === p.seat ? 'default' : 'outline'}
                    size="sm"
                    className={
                      selectedTarget === p.seat
                        ? 'bg-amber-400 text-slate-950 font-semibold'
                        : 'bg-slate-950 border-slate-700 text-slate-200'
                    }
                    onClick={() => setSelectedTarget(p.seat)}
                  >
                    {`带走 ${p.seat}号`}
                  </Button>
                ))}
              </View>

              <View className="flex gap-2">
                <Button
                  variant="outline"
                  size="default"
                  className="border-slate-700 bg-slate-950 text-slate-300"
                  onClick={() => {
                    setSelectedTarget(null)
                    setMatch((m) => submitHumanHunterShot(m, null))
                  }}
                >
                  压弩不带人
                </Button>
                <Button
                  size="default"
                  disabled={selectedTarget === null}
                  className="flex-1 bg-amber-400 text-slate-950 font-semibold"
                  onClick={() => {
                    if (selectedTarget !== null) {
                      const t = selectedTarget
                      setSelectedTarget(null)
                      setMatch((m) => submitHumanHunterShot(m, t))
                    }
                  }}
                >
                  {selectedTarget !== null
                    ? `发动猎弩带走 ${selectedTarget}号`
                    : '请选定猎弩目标'}
                </Button>
              </View>
            </View>
          ) : null}

          {/* 白天发言与推理日志流 */}
          <View className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3">
            <View className="flex items-center justify-between mb-2">
              <Text className="text-xs font-semibold text-amber-200">
                圆桌实时发言与牌局记录
              </Text>
              <Text className="text-xs text-slate-400">
                {match.phase === 'day_speech'
                  ? `发言进度 ${Math.min(match.speechCursor + 1, match.speechQueue.length)}/${match.speechQueue.length}`
                  : match.phase === 'day_vote'
                    ? '公投放逐阶段'
                    : match.phase === 'day_pk_speech' || match.phase === 'day_pk_vote'
                      ? '平票 PK 阶段'
                      : '牌局记录'}
              </Text>
            </View>

            <ScrollView scrollY className="max-h-64">
              <View className="flex flex-col gap-2 pr-1">
                {recentLogs.map((entry) => (
                  <View
                    key={entry.id}
                    className={`rounded-xl px-3 py-2 ${
                      entry.isSystem
                        ? 'bg-amber-500/10 border border-amber-400/25'
                        : entry.seat === match.humanSeat
                          ? 'bg-indigo-950/80 border border-amber-400/40'
                          : 'bg-slate-950/90 border border-slate-800'
                    }`}
                  >
                    <View className="flex items-center justify-between mb-0.5">
                      <Text className="text-xs font-semibold text-amber-300">
                        {entry.isSystem
                          ? `【${entry.stageLabel}】`
                          : `${entry.seat}号${entry.seat === match.humanSeat ? '(你)' : ''} · ${entry.stageLabel}`}
                      </Text>
                      {entry.claimTag !== undefined && entry.claimTag.length > 0 ? (
                        <Text className="text-xs px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200">
                          {entry.claimTag}
                        </Text>
                      ) : null}
                    </View>
                    <Text className="block text-xs leading-5 text-slate-200">
                      {entry.content}
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>

          {/* 白天 AI 顺位发言步进条 */}
          {match.phase === 'day_speech' && !isHumanSpeaking ? (
            <View className="rounded-2xl border border-amber-500/30 bg-slate-900/90 p-3 flex gap-2.5">
              <Button
                size="lg"
                style={GOLD_BTN_STYLE}
                className="flex-1 border border-amber-200/50 font-bold"
                onClick={() => setMatch((m) => stepDaySpeech(m))}
              >
                {currentSpeakerSeat !== null
                  ? `听取 ${currentSpeakerSeat}号 发言`
                  : '进入放逐投票'}
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="border-amber-400/40 bg-slate-950 text-amber-200"
                onClick={() => setMatch((m) => fastForwardSpeeches(m))}
              >
                <FastForward size={15} color="#FDE68A" />
                <Text className="ml-1 text-xs text-amber-200">快进</Text>
              </Button>
            </View>
          ) : null}

          {/* 白天玩家三维结构化战术发言面板 */}
          {isHumanSpeaking ? (
            <View className="rounded-2xl border border-amber-400/60 bg-slate-900 p-3.5 flex flex-col gap-3">
              <View className="flex items-center justify-between">
                <Text className="text-sm font-bold text-amber-200">
                  {`轮到你（${match.humanSeat}号 · ${humanRoleSpec.name}）发言表态`}
                </Text>
                <Badge className="bg-amber-400/20 text-amber-200 border border-amber-400/40">
                  战术组合面板
                </Badge>
              </View>

              <View>
                <Text className="block text-xs text-slate-300 mb-1.5">
                  1. 身份声明（狼人亦可悍跳神职混淆视听）：
                </Text>
                <View className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['none', '藏身份表水'],
                      ['villager', '认平民'],
                      ['seer', '起跳预言家'],
                      ['witch', '起跳女巫'],
                      ['hunter', '起跳猎人'],
                    ] as Array<[PublicClaim, string]>
                  ).map(([val, label]) => (
                    <Button
                      key={val}
                      size="xs"
                      variant={speechDraft.claim === val ? 'default' : 'outline'}
                      className={
                        speechDraft.claim === val
                          ? 'bg-amber-400 text-slate-950 font-semibold'
                          : 'bg-slate-950 border-slate-700 text-slate-300'
                      }
                      onClick={() =>
                        setSpeechDraft((d) => ({ ...d, claim: val }))
                      }
                    >
                      {label}
                    </Button>
                  ))}
                </View>
              </View>

              {speechDraft.claim === 'seer' ? (
                <View className="rounded-xl bg-slate-950 p-2.5 border border-amber-400/30">
                  <Text className="block text-xs text-amber-200 mb-1.5">
                    2. 报出查验结果（选座位 + 金水/查杀）：
                  </Text>
                  <View className="flex flex-wrap gap-1.5 mb-2">
                    {match.seats
                      .filter((s) => s.seat !== match.humanSeat)
                      .map((s) => (
                        <Button
                          key={s.seat}
                          size="xs"
                          variant={
                            speechDraft.checkTarget === s.seat ? 'default' : 'outline'
                          }
                          className={
                            speechDraft.checkTarget === s.seat
                              ? 'bg-indigo-500 text-white'
                              : 'bg-slate-900 border-slate-700 text-slate-300'
                          }
                          onClick={() =>
                            setSpeechDraft((d) => ({ ...d, checkTarget: s.seat }))
                          }
                        >
                          {`${s.seat}号`}
                        </Button>
                      ))}
                  </View>
                  <View className="flex gap-2">
                    <Button
                      size="xs"
                      className={
                        !speechDraft.checkIsWolf
                          ? 'flex-1 bg-emerald-500 text-slate-950 font-semibold'
                          : 'flex-1 bg-slate-900 border border-slate-700 text-slate-300'
                      }
                      onClick={() =>
                        setSpeechDraft((d) => ({ ...d, checkIsWolf: false }))
                      }
                    >
                      发【金水好人】
                    </Button>
                    <Button
                      size="xs"
                      className={
                        speechDraft.checkIsWolf
                          ? 'flex-1 bg-rose-500 text-white font-semibold'
                          : 'flex-1 bg-slate-900 border border-slate-700 text-slate-300'
                      }
                      onClick={() =>
                        setSpeechDraft((d) => ({ ...d, checkIsWolf: true }))
                      }
                    >
                      发【查杀狼人】
                    </Button>
                  </View>
                </View>
              ) : (
                <View>
                  <Text className="block text-xs text-slate-300 mb-1.5">
                    2. 站边认可（可选保某号为好人）：
                  </Text>
                  <View className="flex flex-wrap gap-1.5">
                    <Button
                      size="xs"
                      variant={speechDraft.supportSeat === null ? 'default' : 'outline'}
                      className={
                        speechDraft.supportSeat === null
                          ? 'bg-slate-700 text-white'
                          : 'bg-slate-950 border-slate-700 text-slate-400'
                      }
                      onClick={() =>
                        setSpeechDraft((d) => ({ ...d, supportSeat: null }))
                      }
                    >
                      独立分析
                    </Button>
                    {alivePlayers
                      .filter((s) => s.seat !== match.humanSeat)
                      .map((s) => (
                        <Button
                          key={s.seat}
                          size="xs"
                          variant={
                            speechDraft.supportSeat === s.seat ? 'default' : 'outline'
                          }
                          className={
                            speechDraft.supportSeat === s.seat
                              ? 'bg-emerald-500 text-slate-950 font-semibold'
                              : 'bg-slate-950 border-slate-700 text-slate-300'
                          }
                          onClick={() =>
                            setSpeechDraft((d) => ({ ...d, supportSeat: s.seat }))
                          }
                        >
                          {`站边${s.seat}号`}
                        </Button>
                      ))}
                  </View>
                </View>
              )}

              <View>
                <Text className="block text-xs text-slate-300 mb-1.5">
                  3. 归票怀疑（号召本轮放逐目标）：
                </Text>
                <View className="flex flex-wrap gap-1.5">
                  <Button
                    size="xs"
                    variant={speechDraft.accuseSeat === null ? 'default' : 'outline'}
                    className={
                      speechDraft.accuseSeat === null
                        ? 'bg-slate-700 text-white'
                        : 'bg-slate-950 border-slate-700 text-slate-400'
                    }
                    onClick={() =>
                      setSpeechDraft((d) => ({ ...d, accuseSeat: null }))
                    }
                  >
                    暂不归票
                  </Button>
                  {alivePlayers
                    .filter((s) => s.seat !== match.humanSeat)
                    .map((s) => (
                      <Button
                        key={s.seat}
                        size="xs"
                        variant={
                          speechDraft.accuseSeat === s.seat ? 'default' : 'outline'
                        }
                        className={
                          speechDraft.accuseSeat === s.seat
                            ? 'bg-rose-500 text-white font-semibold'
                            : 'bg-slate-950 border-slate-700 text-slate-300'
                        }
                        onClick={() =>
                          setSpeechDraft((d) => ({ ...d, accuseSeat: s.seat }))
                        }
                      >
                        {`归票${s.seat}号`}
                      </Button>
                    ))}
                </View>
              </View>

              <Button
                size="lg"
                className="w-full bg-amber-400 text-slate-950 font-semibold"
                onClick={() => setMatch((m) => submitHumanSpeech(m, speechDraft))}
              >
                确认发表发言并过麦
              </Button>
            </View>
          ) : null}

          {/* 白天首轮公投放逐面板 */}
          {match.phase === 'day_vote' ? (
            <View className="rounded-2xl border border-amber-400/50 bg-slate-900 p-3.5">
              <Text className="block text-sm font-bold text-amber-200 mb-1">
                {`第 ${match.round} 天放逐公投`}
              </Text>
              <Text className="block text-xs text-slate-300 mb-3">
                {humanPlayer.alive
                  ? '全员发言完毕，请选择你要投票放逐的席位（最高票平票将触发二次PK）：'
                  : '你已出局无投票权，点击下方按钮揭晓场上存活角色的公投票型：'}
              </Text>

              {humanPlayer.alive ? (
                <View className="grid grid-cols-4 gap-2 mb-3">
                  {alivePlayers
                    .filter((p) => p.seat !== match.humanSeat)
                    .map((p) => (
                      <Button
                        key={p.seat}
                        size="sm"
                        variant={selectedTarget === p.seat ? 'default' : 'outline'}
                        className={
                          selectedTarget === p.seat
                            ? 'bg-amber-400 text-slate-950 font-semibold'
                            : 'bg-slate-950 border-slate-700 text-slate-200'
                        }
                        onClick={() => setSelectedTarget(p.seat)}
                      >
                        {`投 ${p.seat}号`}
                      </Button>
                    ))}
                  <Button
                    size="sm"
                    variant={selectedTarget === -1 ? 'default' : 'outline'}
                    className={
                      selectedTarget === -1
                        ? 'bg-slate-600 text-white'
                        : 'bg-slate-950 border-slate-700 text-slate-400'
                    }
                    onClick={() => setSelectedTarget(-1)}
                  >
                    弃票
                  </Button>
                </View>
              ) : null}

              <Button
                size="lg"
                disabled={isVoteSubmitDisabled}
                className="w-full bg-amber-400 text-slate-950 font-semibold"
                onClick={() => {
                  const voteSeat =
                    !humanPlayer.alive || selectedTarget === -1
                      ? null
                      : selectedTarget
                  setSelectedTarget(null)
                  setMatch((m) => submitDayVote(m, voteSeat))
                }}
              >
                {!humanPlayer.alive
                  ? '揭晓全场放逐投票结果'
                  : selectedTarget === -1
                    ? '确认弃票并开票'
                    : selectedTarget !== null
                      ? `确认投票放逐 ${selectedTarget}号`
                      : '请先选择放逐席位或弃票'}
              </Button>
            </View>
          ) : null}

          {/* 平票 PK 辩词面板 */}
          {match.phase === 'day_pk_speech' ? (
            <View className="rounded-2xl border border-amber-400/50 bg-slate-900 p-3.5">
              <Text className="block text-sm font-bold text-amber-200 mb-1">
                {`平票 PK 台辩词（${match.pkCandidates.map((n) => `${n}号`).join(' vs ')}）`}
              </Text>
              {isHumanPkSpeaking ? (
                <View className="flex flex-col gap-2 mt-2">
                  <Text className="block text-xs text-slate-300">
                    你处于平票 PK 台上，请选择你的拉票辩词：
                  </Text>
                  {PK_DEFENSE_OPTIONS.map((line, idx) => (
                    <Button
                      key={idx}
                      variant="outline"
                      size="default"
                      className="h-auto py-2 px-3 text-left border-amber-400/40 bg-slate-950 text-slate-100"
                      onClick={() => setMatch((m) => stepPkSpeech(m, line))}
                    >
                      <Text className="text-xs leading-4 text-slate-100">{line}</Text>
                    </Button>
                  ))}
                </View>
              ) : (
                <Button
                  size="lg"
                  className="w-full mt-2 bg-amber-400 text-slate-950 font-semibold"
                  onClick={() => setMatch((m) => stepPkSpeech(m))}
                >
                  {currentSpeakerSeat !== null
                    ? `听取 PK 台 ${currentSpeakerSeat}号 辩词`
                    : '进入二次 PK 投票'}
                </Button>
              )}
            </View>
          ) : null}

          {/* 平票二次 PK 投票面板 */}
          {match.phase === 'day_pk_vote' ? (
            <View className="rounded-2xl border border-amber-400/50 bg-slate-900 p-3.5">
              <Text className="block text-sm font-bold text-amber-200 mb-1">
                平票二次 PK 投票
              </Text>
              {humanPlayer.alive && !match.pkCandidates.includes(match.humanSeat) ? (
                <>
                  <Text className="block text-xs text-slate-300 mb-2.5">
                    请在平票候选席位中投出决胜一票（若再次平票则本日平安日）：
                  </Text>
                  <View className="flex gap-2 mb-3">
                    {match.pkCandidates.map((c) => (
                      <Button
                        key={c}
                        size="default"
                        className={
                          selectedTarget === c
                            ? 'flex-1 bg-amber-400 text-slate-950 font-semibold'
                            : 'flex-1 bg-slate-950 border border-slate-700 text-slate-200'
                        }
                        onClick={() => setSelectedTarget(c)}
                      >
                        {`投 ${c}号`}
                      </Button>
                    ))}
                  </View>
                  <Button
                    size="lg"
                    disabled={selectedTarget === null}
                    className="w-full bg-amber-400 text-slate-950 font-semibold"
                    onClick={() => {
                      const t = selectedTarget
                      setSelectedTarget(null)
                      setMatch((m) => submitPkVote(m, t))
                    }}
                  >
                    确认提交二次 PK 选票
                  </Button>
                </>
              ) : (
                <>
                  <Text className="block text-xs text-slate-300 mb-2.5">
                    {match.pkCandidates.includes(match.humanSeat)
                      ? '你位于 PK 台上本轮无投票权，点击揭晓台下玩家二次投票结果：'
                      : '你已出局无投票权，点击揭晓二次 PK 投票结果：'}
                  </Text>
                  <Button
                    size="lg"
                    className="w-full bg-amber-400 text-slate-950 font-semibold"
                    onClick={() => setMatch((m) => submitPkVote(m, null))}
                  >
                    揭晓二次 PK 投票结果
                  </Button>
                </>
              )}
            </View>
          ) : null}

          {/* 放逐票型明细公示与入夜确认 */}
          {match.phase === 'exile_result' && match.latestVoteRecord !== null ? (
            <View className="rounded-2xl border border-amber-400/40 bg-slate-900 p-3.5">
              <Text className="block text-sm font-bold text-amber-200 mb-2">
                {match.latestVoteRecord.exiledSeat !== null
                  ? `票型公示 · ${match.latestVoteRecord.exiledSeat}号被放逐出局`
                  : '票型公示 · 本日平安日无人出局'}
              </Text>
              <View className="rounded-xl bg-slate-950 p-2.5 border border-slate-800 mb-3">
                <View className="flex flex-wrap gap-1.5">
                  {match.latestVoteRecord.votes.map((v) => (
                    <Text
                      key={v.voterSeat}
                      className="text-xs px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-200"
                    >
                      {v.targetSeat !== null
                        ? `${v.voterSeat}号 → ${v.targetSeat}号`
                        : `${v.voterSeat}号 → 弃票`}
                    </Text>
                  ))}
                </View>
              </View>
              <Button
                size="lg"
                className="w-full bg-amber-400 text-slate-950 font-semibold"
                onClick={() => setMatch((m) => proceedAfterExileResult(m))}
              >
                确认结算 · 推进下一阶段
              </Button>
            </View>
          ) : null}

          {/* 终局全盘上帝视角复盘区 */}
          {match.phase === 'game_over' ? (
            <View className="rounded-2xl border border-amber-400/60 bg-slate-900 p-4 flex flex-col gap-3.5">
              <View
                className={`rounded-xl p-3 border ${
                  humanCampWon
                    ? 'bg-emerald-500/15 border-emerald-400/50'
                    : 'bg-rose-500/15 border-rose-400/50'
                }`}
              >
                <View className="flex items-center gap-1.5 mb-1">
                  <Sparkles
                    size={16}
                    color={humanCampWon ? '#6EE7B7' : '#FDA4AF'}
                  />
                  <Text className="text-base font-bold text-amber-100">
                    {humanCampWon
                      ? `推理胜利 · 你所在的【${humanRoleSpec.badgeText}】获胜！`
                      : `遗憾落败 · 本局你担任【${match.humanSeat}号 ${humanRoleSpec.name}】`}
                  </Text>
                </View>
                <Text className="block text-xs leading-5 text-slate-200">
                  {match.winReason}
                </Text>
              </View>

              <View>
                <Text className="block text-xs font-semibold text-amber-200 mb-2">
                  全员 9 人真实塔罗底牌揭晓：
                </Text>
                <View className="grid grid-cols-3 gap-2.5">
                  {match.seats.map((s) => (
                    <View
                      key={s.seat}
                      className="rounded-xl overflow-hidden border border-amber-500/30 bg-slate-950 flex flex-col"
                    >
                      <Image
                        src={WEREWOLF_ASSETS.roles[s.role]}
                        mode="aspectFill"
                        className="w-full h-28"
                      />
                      <View className="p-1.5">
                        <Text className="block text-xs font-bold text-amber-200">
                          {`${s.seat}号${s.isHuman ? '(你)' : ''} · ${ROLE_SPECS[s.role].name}`}
                        </Text>
                        <Text className="block text-xs text-slate-400">
                          {s.alive ? '终局存活' : `第${s.outRound ?? 1}轮出局`}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>

              <View>
                <Text className="block text-xs font-semibold text-amber-200 mb-2">
                  上帝视角暗夜与票型完整时间线：
                </Text>
                <View className="flex flex-col gap-1.5 rounded-xl bg-slate-950 p-2.5 border border-slate-800">
                  {match.truthLogs.map((t) => (
                    <View
                      key={t.id}
                      className="border-b border-slate-800/80 pb-1.5 last:border-b-0 last:pb-0"
                    >
                      <Text className="block text-xs font-semibold text-amber-300">
                        {t.phaseTitle}
                      </Text>
                      <Text className="block text-xs leading-5 text-slate-300">
                        {t.detail}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              <View className="flex gap-2.5">
                <Button
                  size="lg"
                  className="flex-1 bg-amber-400 text-slate-950 font-semibold"
                  onClick={handleRestartMatch}
                >
                  再来一局（重新随机洗牌）
                </Button>
                <Button
                  openType="share"
                  variant="outline"
                  size="lg"
                  className="border-amber-400/50 bg-slate-950 text-amber-200"
                >
                  邀请好友挑战
                </Button>
              </View>
            </View>
          ) : null}
        </View>
      )}

      {/* 页内弹层 1：随时查看我的底牌与专属笔记 */}
      {showIdentityModal ? (
        <View
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-5"
          onClick={() => setShowIdentityModal(false)}
        >
          <View
            className="w-full max-w-sm rounded-2xl border border-amber-400/50 bg-slate-900 p-4 flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={WEREWOLF_ASSETS.roles[humanPlayer.role]}
              mode="aspectFill"
              className="w-36 h-48 rounded-xl border border-amber-400/60 mb-3"
            />
            <Text className="block text-base font-bold text-amber-200 mb-1">
              {`你的底牌：${match.humanSeat}号 · ${humanRoleSpec.name}`}
            </Text>
            <Text className="block text-xs leading-5 text-slate-300 text-center mb-2">
              {humanRoleSpec.abilityDesc}
            </Text>
            {humanPlayer.role === 'werewolf' ? (
              <Text className="block text-xs text-rose-300 mb-3">
                {`狼队友：${wolfTeammates.map((w) => `${w.seat}号`).join('、')}`}
              </Text>
            ) : null}
            {humanPlayer.role === 'seer' && match.realSeerChecks.length > 0 ? (
              <Text className="block text-xs text-amber-300 mb-3">
                {`查验笔记：${match.realSeerChecks
                  .map((c) => `第${c.round}夜 ${c.targetSeat}号=${c.isWolf ? '查杀' : '金水'}`)
                  .join('；')}`}
              </Text>
            ) : null}
            {humanPlayer.role === 'witch' ? (
              <Text className="block text-xs text-emerald-300 mb-3">
                {`药剂余量：解药${match.witchAntidoteLeft ? '1瓶' : '已用'} · 毒药${match.witchPoisonLeft ? '1瓶' : '已用'}`}
              </Text>
            ) : null}
            <Button
              size="default"
              className="w-full bg-amber-400 text-slate-950 font-semibold"
              onClick={() => setShowIdentityModal(false)}
            >
              合上底牌继续推理
            </Button>
          </View>
        </View>
      ) : null}

      {/* 页内弹层 2：点击任意席位查看该号历史发言 */}
      {inspectedPlayer !== null ? (
        <View
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-5"
          onClick={() => setInspectSeatNum(null)}
        >
          <View
            className="w-full max-w-sm rounded-2xl border border-amber-500/40 bg-slate-900 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <View className="flex items-center justify-between mb-2">
              <Text className="text-sm font-bold text-amber-200">
                {`${inspectedPlayer.seat}号席位${inspectedPlayer.isHuman ? '（你）' : ''} · 发言档案`}
              </Text>
              <Badge className="bg-slate-800 text-slate-200">
                {inspectedPlayer.alive ? '存活中' : '已出局'}
              </Badge>
            </View>
            <ScrollView scrollY className="max-h-60 mb-3">
              {inspectedLogs.length === 0 ? (
                <Text className="block text-xs text-slate-400 py-4 text-center">
                  该席位暂未公开发言
                </Text>
              ) : (
                <View className="flex flex-col gap-2">
                  {inspectedLogs.map((l) => (
                    <View
                      key={l.id}
                      className="rounded-lg bg-slate-950 p-2.5 border border-slate-800"
                    >
                      <Text className="block text-xs font-medium text-amber-300 mb-0.5">
                        {l.stageLabel}
                      </Text>
                      <Text className="block text-xs leading-5 text-slate-200">
                        {l.content}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
            <Button
              size="default"
              className="w-full bg-amber-400 text-slate-950 font-semibold"
              onClick={() => setInspectSeatNum(null)}
            >
              关闭档案
            </Button>
          </View>
        </View>
      ) : null}

      {/* 页内弹层 3：五大角色塔罗图鉴与 9 人标准局规则 */}
      {showRuleModal ? (
        <View
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4"
          onClick={() => setShowRuleModal(false)}
        >
          <View
            className="w-full max-w-md rounded-2xl border border-amber-400/40 bg-slate-900 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <View className="flex items-center gap-1.5 mb-2.5">
              <Shield size={16} color="#E8C170" />
              <Text className="text-sm font-bold text-amber-200">
                9人预女猎标准局 · 角色图鉴与屠边规则
              </Text>
            </View>
            <ScrollView scrollY className="max-h-96 mb-3">
              <View className="flex flex-col gap-2.5 pr-1">
                {ROLE_ORDER.map((rid) => {
                  const spec = ROLE_SPECS[rid]
                  return (
                    <View
                      key={rid}
                      className="flex gap-2.5 rounded-xl bg-slate-950 p-2.5 border border-slate-800"
                    >
                      <Image
                        src={WEREWOLF_ASSETS.roles[rid]}
                        mode="aspectFill"
                        className="w-16 h-20 rounded-lg border border-amber-500/40 shrink-0"
                      />
                      <View className="flex-1">
                        <View className="flex items-center justify-between mb-0.5">
                          <Text className="text-xs font-bold text-amber-200">
                            {spec.name}
                          </Text>
                          <Text className="text-xs text-slate-400">
                            {spec.badgeText}
                          </Text>
                        </View>
                        <Text className="block text-xs leading-4 text-slate-300">
                          {spec.abilityDesc}
                        </Text>
                      </View>
                    </View>
                  )
                })}
              </View>
            </ScrollView>
            <Button
              size="default"
              className="w-full bg-amber-400 text-slate-950 font-semibold"
              onClick={() => setShowRuleModal(false)}
            >
              返回圆桌对局
            </Button>
          </View>
        </View>
      ) : null}
    </View>
  )
}
