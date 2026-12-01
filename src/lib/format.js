export function formatTime(iso) {
  const d = new Date(iso)
  const md = `${d.getMonth() + 1}/${d.getDate()}`
  const hm = d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false })
  return `${md} ${hm}`
}

export const byStudentNo = (a, b) =>
  a.student_no.localeCompare(b.student_no, 'ko', { numeric: true })
