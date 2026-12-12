import { useState } from 'react'

const CUSTOM = '__custom__'

export type CityOption = { value: string; label: string }

export function CityChoice({
  value,
  options,
  onChange,
  disabled,
  required,
  emptyLabel,
}: {
  value: string
  options: CityOption[]
  onChange: (next: string) => void
  disabled?: boolean
  required?: boolean
  emptyLabel?: string
}) {
  const listed = options.some((row) => row.value === value)
  const [forceCustom, setForceCustom] = useState(false)
  const custom = forceCustom || (Boolean(value) && !listed)

  return (
    <span className="city-choice">
      <select
        value={custom ? CUSTOM : value}
        disabled={disabled}
        required={required && !custom}
        onChange={(event) => {
          if (event.target.value === CUSTOM) {
            setForceCustom(true)
            if (listed) onChange('')
            return
          }
          setForceCustom(false)
          onChange(event.target.value)
        }}
      >
        {emptyLabel ? <option value="">{emptyLabel}</option> : null}
        {options.map((row) => (
          <option key={row.value} value={row.value}>
            {row.label}
          </option>
        ))}
        <option value={CUSTOM}>직접 입력</option>
      </select>
      {custom ? (
        <input
          value={value}
          disabled={disabled}
          required={required}
          placeholder="도시 이름"
          onChange={(event) => onChange(event.target.value)}
        />
      ) : null}
    </span>
  )
}
