import { useCallback, useEffect, useRef, useState } from 'react'
import { View, Text, Image } from '@tarojs/components'
import Taro, {
  useLoad,
  useCardTaro,
  useDidShow,
  useDidHide,
  useUnload,
} from '@tarojs/taro'
import { navigateToMiniProgram } from '@open-dy/vibecoding-sdk-opencard/interest-card/runtime/opencard'
import { localCardData } from '../../../card-data/local-data'
import {
  extractOpenCardLoadData,
  resolveCardData,
  resolveCardDataFromLoadData,
  type CardData,
  type OpenCardLoadData,
} from '@/services/card-data'
import { WEREWOLF_ASSETS } from '@/assets/werewolf-assets'
import './index.css'

function useActualTti(ready: boolean, stage = 'game_ready') {
  const pageRef = useRef(Taro.getCurrentInstance().page)
  const sent = useRef(false)
  const shown = useRef(false)
  const [showVersion, setShowVersion] = useState(0)

  useDidShow(() => {
    shown.current = true
    if (!sent.current) {
      setShowVersion((v) => v + 1)
    }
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
      // Ignore observation failure so main UI is unaffected
    }
  }, [showVersion, ready, stage])
}

export default function IndexPage() {
  const taroRef = useRef<openCardTaro>()
  const mountedRef = useRef(true)
  const bootstrappedRef = useRef(false)
  const loadDataRef = useRef<OpenCardLoadData>()

  const [cardData, setCardData] = useState<CardData>(() => localCardData)
  const [isCompact, setIsCompact] = useState(false)

  useActualTti(Boolean(cardData), 'game_ready')

  useEffect(() => {
    return () => {
      mountedRef.current = false
    }
  }, [])

  const measureWidgetSlot = useCallback((taro: openCardTaro) => {
    try {
      const query = taro.createSelectorQuery() as unknown as {
        select(selector: string): { boundingClientRect(): unknown }
        exec(cb: (res: Array<{ height?: number } | null>) => void): void
      }
      query.select('.widget-root').boundingClientRect()
      query.exec((res) => {
        if (!mountedRef.current) return
        const height = res?.[0]?.height ?? 0
        if (height > 0) {
          setIsCompact(height <= 345)
        }
      })
    } catch {
      // Fallback to default layout when measurement is unavailable
    }
  }, [])

  const bootstrapCardData = useCallback(async () => {
    const taro = taroRef.current
    if (!taro) return
    measureWidgetSlot(taro)
    const data = await resolveCardData(taro, loadDataRef.current)
    if (!mountedRef.current) return
    if (data) {
      setCardData(data)
    }
  }, [measureWidgetSlot])

  const tryBootstrapCardData = useCallback(() => {
    if (bootstrappedRef.current || !taroRef.current) return
    bootstrappedRef.current = true
    void bootstrapCardData()
  }, [bootstrapCardData])

  useLoad((...args: unknown[]) => {
    const query = args[0] as Record<string, unknown> | undefined
    const data = args[1] as OpenCardLoadData | undefined
    const extracted = extractOpenCardLoadData(query, data)
    loadDataRef.current = extracted
    const syncData = resolveCardDataFromLoadData(extracted)
    if (syncData) {
      setCardData(syncData)
    }
    tryBootstrapCardData()
  })

  useCardTaro((taro) => {
    taroRef.current = taro
    tryBootstrapCardData()
  })

  // 全卡唯一入口：点击「开始游戏」直接进入完整 9 人对局落地页
  const handleEnterGame = useCallback(() => {
    const taro = taroRef.current
    if (!taro) return
    void navigateToMiniProgram(taro, {
      path: 'pages/index/index?fromCard=1',
    }).catch((error: unknown) => {
      try {
        taro.getBusinessLogManager?.()?.error({
          event: 'card.nav.landing_failed',
          message: JSON.stringify({
            err: error instanceof Error ? error.message.slice(0, 120) : 'nav_failed',
          }),
        })
      } catch {
        // Ignore logging unsupported
      }
    })
  }, [])

  return (
    <View
      className={
        isCompact
          ? 'widget-root ww-root is-compact'
          : 'widget-root ww-root'
      }
    >
      <View
        className="widget-body ww-body"
        __lynx_timing_flag="__lynx_timing_actual_fmp"
      >
        <Image
          className="ww-entry-image"
          src={WEREWOLF_ASSETS.entryCover}
          mode="aspectFill"
        />

        <View className="ww-entry-content">
          <View className="ww-entry-top-bar">
            <View className="ww-gold-pill">
              <Text className="ww-gold-pill-text">
                ☾ 9人预女猎标准局 · 随机身份
              </Text>
            </View>
          </View>

          <View className="ww-entry-bottom">
            <Text className="ww-entry-heading">✦ 暗夜狼人杀推理局 ✦</Text>
            {isCompact ? null : (
              <Text className="ww-entry-sub">
                3狼 · 预女猎 · 3民，随机分配身份即刻开局
              </Text>
            )}

            <View
              className="ww-btn-start"
              ariaLabel="开始游戏进入完整九人狼人杀推理对局"
              onClick={handleEnterGame}
            >
              <Text className="ww-btn-start-text">开始游戏</Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  )
}
