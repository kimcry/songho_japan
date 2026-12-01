export const PROJECT_NAME = '2026학년도 송호고등학교 세계시민 국제교류 프로젝트'
export const TRIP_TITLE = '2026 일본 도쿄 국제교류 체험학습'
export const TRIP_PERIOD = '2026. 12. 7.(월) ~ 12. 10.(목)'
export const TOTAL_STUDENTS = Number(import.meta.env.VITE_TOTAL_STUDENTS) || 20

export const DAYS = [
  {
    day: 1, date: '12/7', weekday: '월', iso: '2026-12-07',
    activities: [
      { id: 1, title: '도쿄타워 전파탑', emoji: '🗼' },
      { id: 2, title: '시부야/하라주쿠 10대 문화거리 탐방', emoji: '🛍️' },
    ],
  },
  {
    day: 2, date: '12/8', weekday: '화', iso: '2026-12-08',
    activities: [{ id: 3, title: '도쿄 디즈니랜드 탐방', emoji: '🏰' }],
  },
  {
    day: 3, date: '12/9', weekday: '수', iso: '2026-12-09',
    activities: [
      { id: 4, title: '도쿄도립 남평고등학교 자매학교 공식방문', emoji: '🤝' },
      { id: 5, title: '도쿄도청 시내 전경 및 야경 감상', emoji: '🌃' },
    ],
  },
  {
    day: 4, date: '12/10', weekday: '목', iso: '2026-12-10',
    activities: [
      { id: 6, title: '동경대학교 캠퍼스 투어', emoji: '🎓' },
      { id: 7, title: '아사쿠사 센소지 & 나카미세 도오리', emoji: '⛩️' },
    ],
  },
]

export const ACTIVITIES = DAYS.flatMap((d) =>
  d.activities.map((a) => ({ ...a, day: d.day, date: d.date, weekday: d.weekday })),
)

export const getActivity = (id) => ACTIVITIES.find((a) => a.id === id)
export const getDay = (day) => DAYS.find((d) => d.day === day)

/** 여행 기간 중이면 오늘 일차, 아니면 1일차 */
export function todayDay() {
  const now = new Date()
  const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return DAYS.find((d) => d.iso === iso)?.day ?? 1
}
