import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Columns2, Columns3, Loader2, Printer, RefreshCw, Trash2 } from 'lucide-react'
import { ACTIVITIES, DAYS, PROJECT_NAME, TOTAL_STUDENTS, TRIP_PERIOD, TRIP_TITLE } from '../data/schedule'
import { teacherDeletePost } from '../lib/api'
import { byStudentNo, formatTime } from '../lib/format'

function scopeActivities(scope) {
  if (scope === 'all') return ACTIVITIES
  const [kind, n] = scope.split('-')
  const num = Number(n)
  return kind === 'day' ? ACTIVITIES.filter((a) => a.day === num) : ACTIVITIES.filter((a) => a.id === num)
}

function scopeLabel(scope) {
  if (scope === 'all') return '전체 일정'
  const [kind, n] = scope.split('-')
  const num = Number(n)
  if (kind === 'day') {
    const d = DAYS.find((x) => x.day === num)
    return `${d.day}일차 (${d.date} ${d.weekday})`
  }
  const a = ACTIVITIES.find((x) => x.id === num)
  return `${a.day}일차 · ${a.title}`
}

export default function TeacherMode({ posts, password, onExit, onRefresh, refreshing, notify }) {
  const [scope, setScope] = useState('all')
  const [cols, setCols] = useState(2)
  const [fit, setFit] = useState('cover')
  const [pageBreak, setPageBreak] = useState(true)
  const [showSummary, setShowSummary] = useState(true)
  const [deleting, setDeleting] = useState(null)
  const [preparing, setPreparing] = useState(false)
  const reportRef = useRef(null)

  const activities = scopeActivities(scope)
  const sections = useMemo(
    () =>
      activities.map((a) => ({
        activity: a,
        posts: posts.filter((p) => p.activity_id === a.id).sort(byStudentNo),
      })),
    [activities, posts],
  )
  const total = sections.reduce((s, x) => s + x.posts.length, 0)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  async function handlePrint() {
    setPreparing(true)
    // 모든 사진이 로드된 뒤 인쇄해야 PDF에 빈칸이 생기지 않음
    const imgs = [...(reportRef.current?.querySelectorAll('img') ?? [])]
    await Promise.all(
      imgs.map((img) =>
        img.complete
          ? null
          : new Promise((r) => {
              img.addEventListener('load', r, { once: true })
              img.addEventListener('error', r, { once: true })
            }),
      ),
    )
    setPreparing(false)
    const prevTitle = document.title
    document.title = `송호고_도쿄국제교류_${scopeLabel(scope).replace(/[\s·()/]+/g, '_')}`
    const restore = () => {
      document.title = prevTitle
      window.removeEventListener('afterprint', restore)
    }
    window.addEventListener('afterprint', restore)
    setTimeout(() => window.print(), 50)
  }

  async function handleDelete(post) {
    if (!window.confirm(`[교사 권한] ${post.student_no} ${post.student_name} 학생의 게시물을 삭제할까요?\n삭제 후에는 되돌릴 수 없습니다.`)) return
    setDeleting(post.id)
    try {
      await teacherDeletePost(post.id, password)
      notify('게시물을 삭제했습니다.')
      await onRefresh()
    } catch (err) {
      alert(err.message)
    } finally {
      setDeleting(null)
    }
  }

  const btn = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold'
  const seg = (active) => `${btn} ${active ? 'bg-indigo-700 text-white' : 'bg-white text-zinc-700 ring-1 ring-zinc-300'}`

  return (
    <div className="min-h-dvh bg-zinc-100 print:bg-white">
      {/* 툴바 (인쇄 시 숨김) */}
      <div className="no-print sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <button onClick={onExit} className={`${btn} -ml-2 text-zinc-700 hover:bg-zinc-100`}>
              <ArrowLeft size={18} /> 나가기
            </button>
            <h1 className="flex-1 text-base font-extrabold text-zinc-900">교사 / 인쇄 모드</h1>
            <button onClick={onRefresh} className={`${btn} text-zinc-600 hover:bg-zinc-100`} aria-label="새로고침">
              <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
            </button>
            <button
              onClick={handlePrint}
              disabled={preparing}
              className={`${btn} bg-rose-600 text-white active:bg-rose-700 disabled:opacity-50`}
            >
              {preparing ? <Loader2 size={16} className="animate-spin" /> : <Printer size={16} />}
              인쇄하기(PDF 저장)
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold sm:flex-none"
            >
              <option value="all">📚 전체 일정 (7개)</option>
              {DAYS.map((d) => (
                <optgroup key={d.day} label={`${d.day}일차 ${d.date}(${d.weekday})`}>
                  <option value={`day-${d.day}`}>{d.day}일차 전체</option>
                  {d.activities.map((a) => (
                    <option key={a.id} value={`act-${a.id}`}>
                      {a.emoji} {a.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <div className="flex gap-1">
              <button onClick={() => setCols(2)} className={seg(cols === 2)}>
                <Columns2 size={16} /> 2단
              </button>
              <button onClick={() => setCols(3)} className={seg(cols === 3)}>
                <Columns3 size={16} /> 3단
              </button>
            </div>
            <div className="flex gap-1">
              <button onClick={() => setFit('cover')} className={seg(fit === 'cover')}>꽉 채우기</button>
              <button onClick={() => setFit('contain')} className={seg(fit === 'contain')}>사진 전체</button>
            </div>
            <label className="flex items-center gap-1.5 text-sm text-zinc-700">
              <input type="checkbox" checked={pageBreak} onChange={(e) => setPageBreak(e.target.checked)} />
              일정마다 새 페이지
            </label>
            <label className="flex items-center gap-1.5 text-sm text-zinc-700">
              <input type="checkbox" checked={showSummary} onChange={(e) => setShowSummary(e.target.checked)} />
              제출 현황표
            </label>
          </div>
        </div>
      </div>

      {/* 보고서 본문 */}
      <main
        ref={reportRef}
        className={`report-root report-cols-${cols} mx-auto max-w-6xl px-4 py-6`}
        style={{ '--cols': cols }}
      >
        <header className="mb-5 border-b-2 border-indigo-900 pb-3">
          <p className="text-xs font-semibold text-indigo-700">{PROJECT_NAME}</p>
          <h1 className="mt-1 text-2xl font-extrabold text-zinc-900">{TRIP_TITLE} 활동 기록</h1>
          <p className="mt-1 text-sm text-zinc-600">
            {TRIP_PERIOD} · {scopeLabel(scope)} · 게시물 {total}건 · 출력일 {new Date().toLocaleDateString('ko-KR')}
          </p>
        </header>

        {showSummary && sections.length > 1 && (
          <table className="report-summary mb-6 w-full overflow-hidden rounded-lg bg-white text-sm ring-1 ring-zinc-300">
            <thead className="bg-indigo-50 text-indigo-900">
              <tr>
                <th className="px-3 py-2 text-left">일차</th>
                <th className="px-3 py-2 text-left">세부 일정</th>
                <th className="px-3 py-2 text-right">제출</th>
              </tr>
            </thead>
            <tbody>
              {sections.map(({ activity: a, posts: ps }) => (
                <tr key={a.id} className="border-t border-zinc-200">
                  <td className="px-3 py-1.5 whitespace-nowrap">
                    {a.day}일차 {a.date}
                  </td>
                  <td className="px-3 py-1.5">{a.title}</td>
                  <td className={`px-3 py-1.5 text-right font-bold ${ps.length >= TOTAL_STUDENTS ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {ps.length}/{TOTAL_STUDENTS}명
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {sections.map(({ activity: a, posts: ps }) => (
          <section key={a.id} className={`report-section mb-8 ${pageBreak ? 'break-page' : ''}`}>
            <div className="report-section-head mb-3 flex items-end justify-between gap-3 border-l-4 border-rose-600 pl-3">
              <div>
                <p className="text-xs font-semibold text-zinc-500">
                  {a.day}일차 · {a.date}({a.weekday})
                </p>
                <h2 className="text-lg font-extrabold text-zinc-900">
                  {a.emoji} {a.title}
                </h2>
              </div>
              <p className="shrink-0 text-sm font-bold text-zinc-600">
                {ps.length}/{TOTAL_STUDENTS}명 제출
              </p>
            </div>

            {ps.length === 0 ? (
              <p className="rounded-xl bg-white px-4 py-6 text-center text-sm text-zinc-400 ring-1 ring-zinc-200">
                아직 제출된 게시물이 없습니다.
              </p>
            ) : (
              <div className="report-grid">
                {ps.map((p) => (
                  <article key={p.id} className="report-card relative overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-zinc-200">
                    <div className="report-photo">
                      <img
                        src={p.image_url}
                        alt={`${p.student_name} 사진`}
                        loading="eager"
                        className={fit === 'cover' ? 'object-cover' : 'object-contain'}
                      />
                    </div>
                    <div className="p-3">
                      <p className="report-meta flex items-baseline justify-between gap-2 text-sm">
                        <span className="font-bold text-zinc-900">
                          {p.student_no} {p.student_name}
                        </span>
                        <span className="text-xs text-zinc-400">{formatTime(p.created_at)}</span>
                      </p>
                      <p className="report-content mt-1.5 text-sm leading-relaxed text-zinc-700">{p.content}</p>
                    </div>
                    <button
                      onClick={() => handleDelete(p)}
                      disabled={deleting === p.id}
                      className="no-print absolute top-2 right-2 inline-flex items-center gap-1 rounded-lg bg-red-600/90 px-2.5 py-1.5 text-xs font-bold text-white shadow active:bg-red-700 disabled:opacity-50"
                    >
                      {deleting === p.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                      강제 삭제
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        ))}
      </main>
    </div>
  )
}
