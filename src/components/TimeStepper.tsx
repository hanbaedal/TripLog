type Props = {
  value: string
  onChange: (next: string) => void
  required?: boolean
  label?: string
}

/** 24시간제 HH:MM 파싱. 잘못된 값이면 09:00 */
function parseHm(value: string): { hour24: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value || '').trim())
  if (!match) return { hour24: 9, minute: 0 }
  const hour24 = Math.min(23, Math.max(0, Number(match[1]) || 0))
  const minute = Math.min(59, Math.max(0, Math.round((Number(match[2]) || 0) / 5) * 5))
  return { hour24, minute: minute === 60 ? 55 : minute }
}

function toValue(hour24: number, minute: number): string {
  const h = ((hour24 % 24) + 24) % 24
  const m = ((Math.round(minute / 5) * 5) % 60 + 60) % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** 24시간제 시각 입력 (00:00 ~ 23:59, 분은 5분 단위) */
export function TimeStepper({ value, onChange, label }: Props) {
  const { hour24, minute } = parseHm(value)

  function bumpHour(delta: number) {
    onChange(toValue(hour24 + delta, minute))
  }

  function bumpMinute(delta: number) {
    let next = minute + delta
    let nextHour24 = hour24
    if (next >= 60) {
      next = 0
      nextHour24 = (hour24 + 1) % 24
    } else if (next < 0) {
      next = 55
      nextHour24 = (hour24 + 23) % 24
    }
    onChange(toValue(nextHour24, next))
  }

  return (
    <div className="time-stepper">
      {label ? <span className="time-stepper-label">{label}</span> : null}
      <div className="time-stepper-row" role="group" aria-label={label || '시간'}>
        <div className="stepper time-stepper-unit">
          <button type="button" aria-label="시간 감소" onClick={() => bumpHour(-1)}>
            −
          </button>
          <strong aria-live="polite">{String(hour24).padStart(2, '0')}</strong>
          <button type="button" aria-label="시간 증가" onClick={() => bumpHour(1)}>
            +
          </button>
          <span className="time-stepper-unit-label">시</span>
        </div>
        <div className="stepper time-stepper-unit">
          <button type="button" aria-label="분 감소" onClick={() => bumpMinute(-5)}>
            −
          </button>
          <strong aria-live="polite">{String(minute).padStart(2, '0')}</strong>
          <button type="button" aria-label="분 증가" onClick={() => bumpMinute(5)}>
            +
          </button>
          <span className="time-stepper-unit-label">분</span>
        </div>
      </div>
    </div>
  )
}
