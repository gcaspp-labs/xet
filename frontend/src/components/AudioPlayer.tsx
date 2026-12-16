import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { audioSpeedLabel, nextAudioSpeed, useAudioSpeed, type AudioSpeed } from '@/lib/audio-speed'
import { formatDuration } from '@/lib/format'
import { cn } from 'cn'

function useTouchTooltip() {
  const [open, setOpen] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'touch') return
    setOpen(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(false), 4000)
  }
  return { open, setOpen, onPointerDown }
}

function applyPlaybackSpeed(element: HTMLAudioElement, speed: AudioSpeed) {
  element.defaultPlaybackRate = speed
  element.playbackRate = speed
}

export function AudioPlayer({
  src,
  label,
  durationSeconds,
  className,
}: {
  src: string
  label: string
  durationSeconds: number | null
  className?: string
}) {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [mediaDuration, setMediaDuration] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  const [speed, setSpeed] = useAudioSpeed()
  const speedLabel = audioSpeedLabel(speed)
  const tooltip = useTouchTooltip()
  const duration = mediaDuration ?? durationSeconds

  useEffect(() => {
    if (audio.current) {
      applyPlaybackSpeed(audio.current, speed)
    }
  }, [speed])

  const toggle = () => {
    const element = audio.current
    if (!element) {
      return
    }
    if (!element.paused) {
      element.pause()
      return
    }
    if (failed) {
      setFailed(false)
      element.load()
      applyPlaybackSpeed(element, speed)
    }
    void element.play().catch(() => {})
  }

  const seek = (value: number | readonly number[]) => {
    const next = typeof value === 'number' ? value : value[0]
    setPosition(next)
    if (audio.current) {
      audio.current.currentTime = next
    }
  }

  const time = (value: number) =>
    duration ? `${formatDuration(value)} de ${formatDuration(duration)}` : formatDuration(value)

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'flex min-w-0 items-center gap-2 rounded-(--radius-7) border border-line bg-card py-1 pr-2.5 pl-1 text-foreground',
        className,
      )}
    >
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
        onDurationChange={(event) => {
          const value = event.currentTarget.duration
          setMediaDuration(Number.isFinite(value) ? value : null)
          applyPlaybackSpeed(event.currentTarget, speed)
        }}
        onEnded={(event) => {
          event.currentTarget.currentTime = 0
          setPosition(0)
        }}
        onError={() => {
          setFailed(true)
          setPlaying(false)
        }}
      />
      <Button
        variant="ghost"
        size="icon"
        aria-label={playing ? 'Pausar áudio' : 'Tocar áudio'}
        onClick={toggle}
      >
        {playing ? <Pause strokeWidth={1.7} aria-hidden /> : <Play strokeWidth={1.7} aria-hidden />}
      </Button>
      {failed ? (
        <span className="caption min-w-0 flex-1 text-ink-soft">Áudio indisponível</span>
      ) : (
        <Slider
          className="min-w-8 flex-1"
          min={0}
          max={duration || 1}
          step={1}
          largeStep={10}
          disabled={!duration}
          value={Math.min(position, duration ?? 0)}
          onValueChange={seek}
          thumbProps={{
            getAriaLabel: () => 'Posição do áudio',
            getAriaValueText: (_formatted, value) => time(value),
          }}
        />
      )}
      <span className="mono-num caption shrink-0 whitespace-nowrap text-ink-soft">
        {!failed && <span aria-label="Tempo do áudio">{formatDuration(position)}</span>}
        {!failed && duration !== null && ' / '}
        {duration !== null && <span aria-label="Duração do áudio">{formatDuration(duration)}</span>}
      </span>
      {!failed && (
        <Tooltip open={tooltip.open} onOpenChange={tooltip.setOpen}>
          <TooltipTrigger
            delay={0}
            closeOnClick={false}
            render={
              <Button
                variant="outline"
                size="sm"
                title="Velocidade do áudio"
                aria-label={`Velocidade do áudio: ${speedLabel}`}
                onClick={() => setSpeed(nextAudioSpeed(speed))}
                onPointerDown={tooltip.onPointerDown}
                className="mono-num caption h-7 w-14 shrink-0 rounded-(--radius-pill) px-0 py-0 text-ink-soft"
              >
                {speedLabel}
              </Button>
            }
          />
          <TooltipContent>Velocidade do áudio</TooltipContent>
        </Tooltip>
      )}
    </div>
  )
}
