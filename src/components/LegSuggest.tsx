import type { Trip, TripItem } from '../types'
import { legChoices, mealChoices, type LegChoice, type MealChoice } from '../lib/placeLeg'
import { MEAL_LABEL, krw } from '../lib/costs'

type Props = {
  trip: Trip
  sight: TripItem
  onPickLeg: (choice: LegChoice) => void
  onPickMeal: (choice: MealChoice) => void
  onClose: () => void
}

export function LegSuggest({ trip, sight, onPickLeg, onPickMeal, onClose }: Props) {
  const leg = legChoices(trip, sight)
  const meals = mealChoices(trip, sight)
  return (
    <div className="modal-back" role="presentation">
      <div className="modal item-modal" role="dialog" aria-modal="true" aria-labelledby="leg-suggest-title">
        <h2 id="leg-suggest-title">{sight.title}까지 이동</h2>
        <p className="muted">
          {leg ? `${leg.from}에서 방금 넣은 관광지까지입니다. ` : ''}
          금액은 인원 기준 예상액이라 일정에 넣은 뒤 고칠 수 있습니다.
        </p>
        {leg ? (
          <div className="leg-list">
            {leg.choices.map((choice) => (
              <button key={choice.id} type="button" className="leg-choice" onClick={() => onPickLeg(choice)}>
                <b>
                  {choice.title} · {choice.minutes}분 · {choice.cost ? krw(choice.cost) : '무료'}
                </b>
                <span>{choice.note}</span>
              </button>
            ))}
          </div>
        ) : null}
        {meals.length ? (
          <>
            <h3 className="leg-meal-title">이 위치 500m 이내 식사</h3>
            <div className="leg-list">
              {meals.map((choice) => (
                <button
                  key={`${choice.slot}-${choice.title}`}
                  type="button"
                  className="leg-choice"
                  onClick={() => onPickMeal(choice)}
                >
                  <b>
                    {(choice.slot === 'latenight' ? '야식' : MEAL_LABEL[choice.slot])} · {choice.title} · {krw(choice.cost)}
                  </b>
                  <span>{choice.note}</span>
                </button>
              ))}
            </div>
          </>
        ) : null}
        <div className="modal-actions">
          <button className="btn" type="button" onClick={onClose}>
            닫기
          </button>
        </div>
      </div>
    </div>
  )
}
