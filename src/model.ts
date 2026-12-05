export type Device = 'gas' | 'electric'
export type Event = {
  id: string
  device: Device
  on: boolean
  at: number
  experiment: string
  note: string
  forced: boolean
}
export type Experiment = {
  id: string
  device: Device
  name: string
  temperature: number | null
  pump: string
  note: string
}
export type Reading = { id: string; at: number; value: number }
export type Journal = {
  events: Event[]
  experiments: Experiment[]
  readings: Reading[]
  active: Record<Device, string>
}
export const devices = { gas: 'Газовый котёл', electric: 'Электробойлер' }
export const pumpLabels: Record<string, string> = {
  unknown: 'Не указана',
  off: 'Выключен',
  '1': 'Скорость 1',
  '2': 'Скорость 2',
  '3': 'Скорость 3',
}
export const heaterPower = 2
export const hour = 3600000
export const emptyJournal = (): Journal => ({
  events: [],
  experiments: [],
  readings: [],
  active: { gas: '', electric: '' },
})
export const chronological = <T extends { at: number }>(items: T[]) =>
  [...items].sort((a, b) => a.at - b.at)

export function intervals(events: Event[], device: Device) {
  const timeline = chronological(events.filter(event => event.device === device))
  return timeline.slice(1).flatMap((end, index) => {
    const start = timeline[index]!
    if (start.on === end.on || start.experiment !== end.experiment) return []
    return [{ start, end, ms: end.at - start.at }]
  })
}

export function stats(period: ReturnType<typeof intervals>) {
  const heating = period.filter(interval => interval.start.on)
  const idle = period.filter(interval => !interval.start.on)
  const sum = (items: typeof period) => items.reduce((total, item) => total + item.ms, 0)
  const byEnd = new Map(heating.map(interval => [interval.end.id, interval]))
  const cycles = idle.flatMap(pause => {
    const heat = byEnd.get(pause.start.id)
    return heat && !heat.start.forced && !pause.start.forced && !pause.end.forced
      ? [heat.ms + pause.ms]
      : []
  })
  const average = (items: typeof period) => items.length ? sum(items) / items.length : null
  return {
    heat: sum(heating),
    heatingCount: heating.length,
    idleCount: idle.length,
    avgHeat: average(heating),
    avgIdle: average(idle),
    completed: cycles.length,
    perHour: cycles.length ? cycles.length * hour / cycles.reduce((a, b) => a + b, 0) : null,
  }
}

export function demoJournal(): Journal {
  const result = emptyJournal()
  result.experiments = [
    { id: 'pump1', device: 'electric', name: 'Бойлер с насосом', temperature: 60, pump: '1', note: '5 декабря. Насос работал на первой скорости.' },
    { id: 'pumpOff', device: 'electric', name: 'Бойлер без насоса', temperature: 58, pump: 'off', note: '5 декабря. В 10:37 ТЭН отключился после поворота термостата. Окончание следующего нагрева в чате не указано.' },
    { id: 'gas65', device: 'gas', name: 'Наблюдения за котлом', temperature: 65, pump: 'unknown', note: '4 декабря. Зафиксированы отдельные длительности: нагрев 14 мин, простой 1 мин и 1 мин 10 сек. Точное время событий не записано, поэтому эти наблюдения приведены здесь текстом.' },
  ]
  const times = ['09:14', '09:19', '09:21', '09:27', '09:29', '09:34', '09:39', '10:37', '10:39']
  result.events = times.map((time, index) => ({
    id: 'demo-' + index,
    device: 'electric',
    experiment: index < 7 ? 'pump1' : 'pumpOff',
    at: Date.parse('2026-12-05T' + time + ':00+04:00'),
    on: [1, 3, 5, 8].includes(index),
    forced: index === 7,
    note: index === 7 ? 'Отключение поворотом термостата' : '',
  }))
  return result
}
