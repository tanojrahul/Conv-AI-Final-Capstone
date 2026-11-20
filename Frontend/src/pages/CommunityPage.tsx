import { useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { Bot, Send, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Avatar, Button, PageHeader, Skeleton } from '@/components/ui'
import { post, wsUrl } from '@/lib/api'
import { useChannels, useMessages } from '@/lib/queries'
import type { ChatMessage } from '@/lib/types'
import { cn, isTelugu, relativeTime } from '@/lib/utils'
import { useAuth } from '@/store/auth'

function useChannelSocket(channel: string, onError: (e: string) => void) {
  const qc = useQueryClient()
  const token = useAuth((s) => s.token)
  const ws = useRef<WebSocket | null>(null)
  const [connected, setConnected] = useState(false)
  const onErrorRef = useRef(onError)
  useEffect(() => {
    onErrorRef.current = onError
  }, [onError])

  useEffect(() => {
    if (!token) return
    let closed = false
    let retry = 0
    let timer: ReturnType<typeof setTimeout>
    const connect = () => {
      const sock = new WebSocket(wsUrl(`/community/ws/${channel}?token=${encodeURIComponent(token)}`))
      ws.current = sock
      sock.onopen = () => {
        retry = 0
        setConnected(true)
      }
      sock.onmessage = (ev) => {
        const data = JSON.parse(ev.data) as { type: string; message?: ChatMessage; error?: string }
        if (data.type === 'message' && data.message) {
          qc.setQueryData<ChatMessage[]>(['messages', channel], (old = []) => (old.some((m) => m.id === data.message!.id) ? old : [...old, data.message!]))
        } else if (data.type === 'error' && data.error) onErrorRef.current(data.error)
      }
      sock.onclose = () => {
        setConnected(false)
        if (!closed) timer = setTimeout(connect, Math.min(15000, 1000 * 2 ** retry++))
      }
    }
    connect()
    return () => {
      closed = true
      clearTimeout(timer)
      ws.current?.close()
    }
  }, [channel, token, qc])

  const send = (content: string) => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify({ content }))
      return true
    }
    return false
  }
  return { send, connected }
}

function Bubble({ m, mine }: { m: ChatMessage; mine: boolean }) {
  const { t, i18n } = useTranslation()
  const te = isTelugu(m.content)
  if (m.is_ai)
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-marigold-500 text-white">
          <Bot className="size-5" />
        </span>
        <div className="max-w-[85%] rounded-3xl rounded-tl-md border border-brand-200 bg-gradient-to-br from-brand-50 to-violet-50 px-4 py-3 dark:border-brand-500/20 dark:from-brand-500/10 dark:to-violet-500/10">
          <p className="mb-1 flex items-center gap-1 text-xs font-extrabold text-brand-600 dark:text-brand-300">
            <Sparkles className="size-3" /> {t('community.ai')}
          </p>
          <p className={cn('whitespace-pre-wrap', te && 'te')}>{m.content}</p>
        </div>
      </motion.div>
    )
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn('flex gap-3', mine && 'flex-row-reverse')}>
      {!mine && m.user && <Avatar name={m.user.name} seed={m.user.avatar_seed} size={36} />}
      <div className={cn('max-w-[80%]', mine && 'text-right')}>
        {!mine && m.user && (
          <p className="mb-0.5 text-xs font-bold text-slate-500">
            {m.user.name} <span className="font-semibold text-slate-400">· {m.user.pair}</span>
          </p>
        )}
        <div className={cn('inline-block rounded-3xl px-4 py-2.5 text-left', mine ? 'rounded-tr-md bg-brand-600 text-white' : 'rounded-tl-md bg-white shadow-sm dark:bg-ink-800')}>
          <p className={cn('whitespace-pre-wrap', te && 'te')}>{m.content}</p>
        </div>
        <p className="mt-0.5 text-[10px] font-semibold text-slate-400">{relativeTime(m.created_at, i18n.language)}</p>
      </div>
    </motion.div>
  )
}

export default function CommunityPage() {
  const { t } = useTranslation()
  const me = useAuth((s) => s.user)!
  const { data: channels } = useChannels()
  const [channel, setChannel] = useState('general')
  const { data: messages, isLoading } = useMessages(channel)
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const { send, connected } = useChannelSocket(channel, setError)
  const endRef = useRef<HTMLDivElement>(null)
  const active = channels?.find((c) => c.id === channel)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages?.length])

  useEffect(() => {
    if (!error) return
    const id = setTimeout(() => setError(null), 3500)
    return () => clearTimeout(id)
  }, [error])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const content = text.trim()
    if (!content) return
    setText('')
    if (send(content)) return
    setSending(true)
    try {
      await post(`/community/channels/${channel}/messages`, { content })
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.somethingWrong'))
      setText(content)
    } finally {
      setSending(false)
    }
  }

  return (
    <div>
      <PageHeader title={t('community.title')} sub={t('community.sub')} />
      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        <aside className="flex gap-2 overflow-x-auto scrollbar-none lg:flex-col">
          {channels?.map((c) => (
            <button key={c.id} onClick={() => setChannel(c.id)} className={cn('flex shrink-0 items-center gap-3 rounded-2xl px-4 py-3 text-left transition', channel === c.id ? 'bg-brand-600 text-white shadow-lg shadow-brand-600/20' : 'bg-white hover:bg-slate-50 dark:bg-ink-900 dark:hover:bg-ink-800')}>
              <span className="text-xl">{c.emoji}</span>
              <span className="min-w-0">
                <span className="block truncate font-extrabold">{c.name}</span>
                <span className={cn('block text-xs font-semibold', channel === c.id ? 'text-white/70' : 'text-slate-400')}>{t('community.online', { n: c.online })}</span>
              </span>
            </button>
          ))}
        </aside>

        <section className="card flex h-[calc(100dvh-16rem)] min-h-[28rem] flex-col overflow-hidden">
          <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3 dark:border-white/5">
            <span className="text-2xl">{active?.emoji}</span>
            <div className="min-w-0 flex-1">
              <p className="font-extrabold">{active?.name}</p>
              <p className="truncate text-xs text-slate-500">{active?.description}</p>
            </div>
            <span className={cn('size-2.5 rounded-full', connected ? 'bg-emerald-500' : 'bg-slate-300')} title={connected ? 'live' : 'offline'} />
          </div>
          <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/50 px-4 py-5 dark:bg-ink-950/40">
            {isLoading ? (
              [0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-2/3" />)
            ) : !messages?.length ? (
              <p className="te py-16 text-center text-slate-500">{t('community.empty')}</p>
            ) : (
              messages.map((m) => <Bubble key={m.id} m={m} mine={m.user?.id === me.id} />)
            )}
            <div ref={endRef} />
          </div>
          <AnimatePresence>
            {error && (
              <motion.p initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden bg-rose-50 px-5 text-sm font-semibold text-rose-600 dark:bg-rose-500/10">
                <span className="block py-2">{error}</span>
              </motion.p>
            )}
          </AnimatePresence>
          <form onSubmit={submit} className="flex items-end gap-2 border-t border-slate-100 p-3 dark:border-white/5">
            <button type="button" onClick={() => setText((v) => (v.includes('@tutor') ? v : `@tutor ${v}`))} className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600 transition hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-300" title={t('community.tutorTip')}>
              <Bot className="size-5" />
            </button>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void submit(e)
                }
              }}
              maxLength={2000}
              rows={1}
              placeholder={t('community.placeholder')}
              className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 outline-none focus:border-brand-500 dark:border-ink-700 dark:bg-ink-900"
            />
            <Button type="submit" className="size-11 shrink-0 px-0" disabled={!text.trim()} loading={sending} aria-label={t('common.send')}>
              {!sending && <Send className="size-5" />}
            </Button>
          </form>
        </section>
      </div>
    </div>
  )
}
