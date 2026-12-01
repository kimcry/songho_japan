import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Camera, ChevronDown, GraduationCap, Loader2, Plus, RefreshCw, Users } from 'lucide-react'
import { DAYS, PROJECT_NAME, TOTAL_STUDENTS, TRIP_PERIOD, TRIP_TITLE, getActivity, getDay, todayDay } from './data/schedule'
import { isConfigured } from './lib/supabase'
import { checkPostPin, deletePost, fetchPosts, verifyTeacher } from './lib/api'
import { byStudentNo } from './lib/format'
import PostCard from './components/PostCard'
import PostFormModal from './components/PostFormModal'
import PasswordModal from './components/PasswordModal'
import TeacherMode from './components/TeacherMode'

export default function App() {
  const initialDay = todayDay()
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(isConfigured)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [day, setDay] = useState(initialDay)
  const [activityId, setActivityId] = useState(getDay(initialDay).activities[0].id)
  const [form, setForm] = useState(null) // { mode: 'create' } | { mode: 'edit', post, pin }
  const [pinAction, setPinAction] = useState(null) // { type: 'edit' | 'delete', post }
  const [teacherPrompt, setTeacherPrompt] = useState(false)
  const [teacherPw, setTeacherPw] = useState(null)
  const [showSubmitted, setShowSubmitted] = useState(false)
  const [toast, setToast] = useState('')

  const load = useCallback(async () => {
    if (!isConfigured) return
    setRefreshing(true)
    try {
      setPosts(await fetchPosts())
      setLoadError('')
    } catch (err) {
      setLoadError(err.message)
    } finally {
      setRefreshing(false)
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 2500)
    return () => clearTimeout(t)
  }, [toast])

  const counts = useMemo(() => {
    const m = {}
    for (const p of posts) m[p.activity_id] = (m[p.activity_id] || 0) + 1
    return m
  }, [posts])

  const activity = getActivity(activityId)
  const dayInfo = getDay(day)
  const feed = posts.filter((p) => p.activity_id === activityId)
  const submittedSorted = [...feed].sort(byStudentNo)
  const submitted = feed.length
  const pct = Math.min(100, Math.round((submitted / TOTAL_STUDENTS) * 100))

  function selectDay(d) {
    setDay(d)
    setActivityId(getDay(d).activities[0].id)
    setShowSubmitted(false)
  }

  async function handlePinSubmit(pin) {
    const { type, post } = pinAction
    if (type === 'delete') {
      await deletePost(post.id, pin)
      setPinAction(null)
      setToast('삭제되었어요.')
      await load()
    } else {
      const ok = await checkPostPin(post.id, pin)
      if (!ok) throw new Error('비밀번호가 일치하지 않습니다.')
      setPinAction(null)
      setForm({ mode: 'edit', post, pin })
    }
  }

  async function handleTeacherSubmit(pw) {
    const ok = await verifyTeacher(pw)
    if (!ok) throw new Error('교사 비밀번호가 일치하지 않습니다.')
    setTeacherPrompt(false)
    setTeacherPw(pw)
  }

  if (teacherPw) {
    return (
      <>
        <TeacherMode
          posts={posts}
          password={teacherPw}
          onExit={() => setTeacherPw(null)}
          onRefresh={load}
          refreshing={refreshing}
          notify={setToast}
        />
        <Toast message={toast} />
      </>
    )
  }

  return (
    <div className="mx-auto min-h-dvh max-w-2xl pb-28">
      {/* 헤더 */}
      <header className="bg-gradient-to-br from-indigo-950 via-indigo-900 to-rose-800 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-5 text-white sm:rounded-b-3xl">
        <div className="flex items-start justify-between gap-3">
          <p className="text-[11px] leading-snug font-semibold text-indigo-200 sm:text-xs">{PROJECT_NAME}</p>
          <button
            onClick={() => setTeacherPrompt(true)}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur hover:bg-white/25"
          >
            <GraduationCap size={15} /> 교사/인쇄 모드
          </button>
        </div>
        <h1 className="mt-2 text-[22px] leading-tight font-extrabold sm:text-2xl">🇯🇵 {TRIP_TITLE}</h1>
        <p className="mt-1 text-sm text-indigo-100">{TRIP_PERIOD} · 함께하는 {TOTAL_STUDENTS}명</p>
      </header>

      {/* 일차 탭 + 세부 일정 (스크롤 시 상단 고정) */}
      <nav className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 backdrop-blur">
        <div className="grid grid-cols-4">
          {DAYS.map((d) => {
            const active = d.day === day
            return (
              <button
                key={d.day}
                onClick={() => selectDay(d.day)}
                className={`relative py-3 text-center transition ${active ? 'text-indigo-800' : 'text-zinc-500'}`}
              >
                <span className="block text-[15px] font-extrabold">{d.day}일차</span>
                <span className="block text-[11px]">
                  {d.date}({d.weekday})
                </span>
                {active && <span className="absolute inset-x-4 bottom-0 h-[3px] rounded-full bg-rose-600" />}
              </button>
            )
          })}
        </div>
        <div className="scrollbar-none flex gap-2 overflow-x-auto px-4 py-3">
          {dayInfo.activities.map((a) => {
            const active = a.id === activityId
            const n = counts[a.id] || 0
            return (
              <button
                key={a.id}
                onClick={() => {
                  setActivityId(a.id)
                  setShowSubmitted(false)
                }}
                className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
                  active ? 'bg-indigo-800 text-white shadow' : 'bg-zinc-100 text-zinc-700'
                }`}
              >
                <span>{a.emoji}</span>
                <span className="max-w-[15rem] truncate">{a.title}</span>
                <span className={`rounded-full px-1.5 text-[11px] ${active ? 'bg-white/20' : 'bg-white text-zinc-500'}`}>{n}</span>
              </button>
            )
          })}
        </div>
      </nav>

      <main className="space-y-4 px-4 pt-4">
        {!isConfigured && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="flex items-center gap-2 font-bold">
              <AlertTriangle size={18} /> Supabase 연결 설정이 필요합니다
            </p>
            <p className="mt-1">
              프로젝트 폴더의 <code className="rounded bg-amber-100 px-1">.env</code> 파일에 VITE_SUPABASE_URL 과
              VITE_SUPABASE_ANON_KEY 를 넣은 뒤 다시 실행해 주세요. (README 참고)
            </p>
          </div>
        )}

        {/* 제출 현황 */}
        <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200/70">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-500">
                {activity.day}일차 · {activity.date}({activity.weekday})
              </p>
              <h2 className="truncate text-[17px] font-extrabold text-zinc-900">
                {activity.emoji} {activity.title}
              </h2>
            </div>
            <button onClick={load} className="rounded-full p-2 text-zinc-500 hover:bg-zinc-100" aria-label="새로고침">
              <RefreshCw size={18} className={refreshing ? 'animate-spin' : ''} />
            </button>
          </div>
          <button
            onClick={() => setShowSubmitted((v) => !v)}
            className="mt-3 flex w-full items-center gap-3 text-left"
            aria-expanded={showSubmitted}
          >
            <Users size={18} className="shrink-0 text-indigo-700" />
            <div className="flex-1">
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-semibold text-zinc-700">제출 현황</span>
                <span>
                  <b className={`text-lg ${submitted >= TOTAL_STUDENTS ? 'text-emerald-600' : 'text-rose-600'}`}>{submitted}</b>
                  <span className="text-zinc-500">/{TOTAL_STUDENTS}명 제출</span>
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-zinc-100">
                <div
                  className={`h-full rounded-full transition-all ${submitted >= TOTAL_STUDENTS ? 'bg-emerald-500' : 'bg-gradient-to-r from-indigo-600 to-rose-500'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
            <ChevronDown size={18} className={`shrink-0 text-zinc-400 transition ${showSubmitted ? 'rotate-180' : ''}`} />
          </button>
          {showSubmitted && (
            <div className="mt-3 border-t border-zinc-100 pt-3">
              {submittedSorted.length === 0 ? (
                <p className="text-sm text-zinc-400">아직 제출한 학생이 없어요.</p>
              ) : (
                <>
                  <p className="mb-2 text-xs text-zinc-500">제출한 학생 (학번순) — 여기 없는 친구는 아직 미제출!</p>
                  <div className="flex flex-wrap gap-1.5">
                    {submittedSorted.map((p) => (
                      <span key={p.id} className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-900">
                        {p.student_no} {p.student_name}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* 피드 */}
        {loading ? (
          <div className="flex justify-center py-16 text-zinc-400">
            <Loader2 className="animate-spin" />
          </div>
        ) : loadError ? (
          <div className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">
            불러오기 실패: {loadError}
            <button onClick={load} className="ml-2 font-bold underline">
              다시 시도
            </button>
          </div>
        ) : feed.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-white py-14 text-center text-zinc-500 ring-1 ring-zinc-200/70">
            <Camera size={40} className="text-zinc-300" />
            <p className="text-sm">
              아직 올라온 사진이 없어요.
              <br />첫 번째 기록을 남겨 보세요!
            </p>
          </div>
        ) : (
          feed.map((p) => (
            <PostCard
              key={p.id}
              post={p}
              onEdit={(post) => setPinAction({ type: 'edit', post })}
              onDelete={(post) => setPinAction({ type: 'delete', post })}
            />
          ))
        )}
      </main>

      {/* 글쓰기 버튼 */}
      {isConfigured && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-safe">
          <button
            onClick={() => setForm({ mode: 'create' })}
            className="pointer-events-auto flex w-full max-w-md items-center justify-center gap-2 rounded-2xl bg-rose-600 py-4 text-base font-extrabold text-white shadow-xl shadow-rose-900/25 active:scale-[0.98] active:bg-rose-700"
          >
            <Plus size={20} strokeWidth={3} /> 이 일정에 사진 · 소감 올리기
          </button>
        </div>
      )}

      <PostFormModal
        open={Boolean(form)}
        mode={form?.mode}
        post={form?.post}
        pin={form?.pin}
        activity={form?.post ? getActivity(form.post.activity_id) : activity}
        posts={posts}
        onClose={() => setForm(null)}
        onSaved={async (msg) => {
          setForm(null)
          setToast(msg)
          await load()
        }}
        onRequestEdit={(post) => {
          setForm(null)
          setPinAction({ type: 'edit', post })
        }}
      />

      <PasswordModal
        open={Boolean(pinAction)}
        onClose={() => setPinAction(null)}
        onSubmit={handlePinSubmit}
        title={pinAction?.type === 'delete' ? '내 글 삭제하기' : '내 글 수정하기'}
        description={
          pinAction &&
          `${pinAction.post.student_no} ${pinAction.post.student_name} 학생이 글을 쓸 때 정한 4자리 비밀번호를 입력하세요.${
            pinAction.type === 'delete' ? ' 삭제하면 되돌릴 수 없어요.' : ''
          }`
        }
        confirmLabel={pinAction?.type === 'delete' ? '삭제하기' : '확인'}
        danger={pinAction?.type === 'delete'}
      />

      <PasswordModal
        open={teacherPrompt}
        onClose={() => setTeacherPrompt(false)}
        onSubmit={handleTeacherSubmit}
        title="교사 / 인쇄 모드"
        description="교사 전용 비밀번호를 입력하세요."
        confirmLabel="입장하기"
        numericPin={false}
      />

      <Toast message={toast} />
    </div>
  )
}

function Toast({ message }) {
  if (!message) return null
  return (
    <div className="no-print pointer-events-none fixed inset-x-0 top-4 z-[60] flex justify-center px-4">
      <div className="rounded-full bg-zinc-900/90 px-5 py-2.5 text-sm font-semibold text-white shadow-lg">{message}</div>
    </div>
  )
}
