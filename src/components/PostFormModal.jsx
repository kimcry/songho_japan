import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Camera, CheckCircle2, ImagePlus, Loader2, Lock } from 'lucide-react'
import Modal from './Modal'
import { compressImage, formatBytes } from '../lib/compressImage'
import { createPost, updatePost, uploadPhoto } from '../lib/api'

const PROFILE_KEY = 'songho-tokyo-profile'
const MAX_CONTENT = 1000

function loadProfile() {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY)) || {}
  } catch {
    return {}
  }
}
function saveProfile(p) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(p))
  } catch {
    /* 무시 */
  }
}

/**
 * mode: 'create' | 'edit'
 * edit 모드에서는 post 와 이미 확인된 pin 을 받습니다.
 */
export default function PostFormModal({ open, mode, activity, post, pin: verifiedPin, posts, onClose, onSaved, onRequestEdit }) {
  const isEdit = mode === 'edit'
  const [studentNo, setStudentNo] = useState('')
  const [name, setName] = useState('')
  const [pin, setPin] = useState('')
  const [content, setContent] = useState('')
  const [photo, setPhoto] = useState(null) // { blob, previewUrl, width, height, size, originalSize }
  const [compressing, setCompressing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setError('')
    setPhoto(null)
    setSubmitting(false)
    setCompressing(false)
    if (isEdit && post) {
      setStudentNo(post.student_no)
      setName(post.student_name)
      setPin(verifiedPin || '')
      setContent(post.content)
    } else {
      const p = loadProfile()
      setStudentNo(p.studentNo || '')
      setName(p.name || '')
      setPin('')
      setContent('')
    }
  }, [open, isEdit, post, verifiedPin])

  // 미리보기 URL 정리
  useEffect(() => () => photo?.previewUrl && URL.revokeObjectURL(photo.previewUrl), [photo])

  const existing = useMemo(() => {
    if (isEdit || !activity) return null
    const no = studentNo.trim()
    if (!no) return null
    return posts.find((p) => p.activity_id === activity.id && p.student_no === no) || null
  }, [isEdit, activity, studentNo, posts])

  async function handleFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    setCompressing(true)
    try {
      const r = await compressImage(file, { maxWidth: 1080, maxBytes: 200 * 1024 })
      setPhoto({
        blob: r.blob,
        previewUrl: URL.createObjectURL(r.blob),
        width: r.width,
        height: r.height,
        size: r.blob.size,
        originalSize: r.originalSize,
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setCompressing(false)
    }
  }

  const trimmedContent = content.trim()
  const fieldsValid =
    /^\d{1,10}$/.test(studentNo.trim()) &&
    name.trim().length >= 1 &&
    /^\d{4}$/.test(pin) &&
    trimmedContent.length >= 1 &&
    trimmedContent.length <= MAX_CONTENT
  const hasPhoto = isEdit ? true : Boolean(photo)
  const canSubmit = fieldsValid && hasPhoto && !existing && !compressing && !submitting

  async function handleSubmit(e) {
    e.preventDefault()
    if (!isEdit && !photo) {
      setError('사진 1장은 꼭 올려야 해요. 📷')
      return
    }
    if (!canSubmit) return
    setSubmitting(true)
    setError('')
    try {
      let uploaded = null
      if (photo) uploaded = await uploadPhoto(photo.blob, activity.id)
      if (isEdit) {
        await updatePost({
          id: post.id,
          pin,
          content: trimmedContent,
          imageUrl: uploaded?.url,
          imagePath: uploaded?.path,
        })
      } else {
        await createPost({
          activityId: activity.id,
          studentNo: studentNo.trim(),
          studentName: name.trim(),
          pin,
          content: trimmedContent,
          imageUrl: uploaded.url,
          imagePath: uploaded.path,
        })
        saveProfile({ studentNo: studentNo.trim(), name: name.trim() })
      }
      onSaved(isEdit ? '수정되었어요!' : '제출 완료! 멋진 기록이에요 ✨')
    } catch (err) {
      setError(err.message)
      setSubmitting(false)
    }
  }

  const inputCls =
    'w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-3 text-[15px] outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 disabled:bg-zinc-100 disabled:text-zinc-500'

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? '내 글 수정하기' : '사진 · 소감 올리기'} busy={submitting}>
      <form onSubmit={handleSubmit} className="space-y-4 p-5 pb-safe">
        {activity && (
          <div className="rounded-xl bg-indigo-50 px-3.5 py-2.5 text-sm text-indigo-900">
            <span className="font-semibold">{activity.day}일차 ({activity.date})</span> · {activity.emoji} {activity.title}
          </div>
        )}

        {/* 사진 (필수) */}
        <div>
          <p className="mb-1.5 text-sm font-semibold text-zinc-700">
            사진 <span className="text-red-600">*필수</span>
            {isEdit && <span className="ml-1 font-normal text-zinc-500">(바꾸지 않으려면 그대로 두세요)</span>}
          </p>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={compressing || submitting}
            className="relative block w-full overflow-hidden rounded-2xl border-2 border-dashed border-zinc-300 bg-zinc-50 text-zinc-500 hover:border-indigo-400"
          >
            {photo || (isEdit && post) ? (
              <img
                src={photo?.previewUrl || post.image_url}
                alt="선택한 사진 미리보기"
                className="block max-h-72 w-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 py-10">
                <ImagePlus size={36} />
                <span className="text-sm font-medium">눌러서 사진 선택 / 촬영</span>
              </div>
            )}
            {compressing && (
              <div className="absolute inset-0 flex items-center justify-center gap-2 bg-white/80 text-sm font-semibold text-indigo-700">
                <Loader2 className="animate-spin" size={18} /> 사진 압축 중…
              </div>
            )}
          </button>
          {photo && (
            <p className="mt-1.5 flex items-center gap-1 text-xs text-emerald-700">
              <CheckCircle2 size={14} />
              자동 압축: {formatBytes(photo.originalSize)} → {formatBytes(photo.size)} ({photo.width}×{photo.height})
            </p>
          )}
          {(photo || isEdit) && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700"
            >
              <Camera size={14} /> 다른 사진으로 바꾸기
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-zinc-700">학번</span>
            <input
              className={inputCls}
              inputMode="numeric"
              placeholder="예) 20315"
              maxLength={10}
              value={studentNo}
              disabled={isEdit}
              onChange={(e) => setStudentNo(e.target.value.replace(/\D/g, ''))}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-zinc-700">이름</span>
            <input
              className={inputCls}
              placeholder="홍길동"
              maxLength={20}
              value={name}
              disabled={isEdit}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        </div>

        {existing && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900">
            <p className="flex items-start gap-2 font-semibold">
              <AlertTriangle size={18} className="mt-0.5 shrink-0" />
              학번 {existing.student_no}({existing.student_name}) 학생은 이 일정에 이미 글을 올렸어요.
            </p>
            <p className="mt-1 pl-6 text-amber-800">한 일정에는 1개만 올릴 수 있어요. 기존 글을 수정해 주세요.</p>
            <button
              type="button"
              onClick={() => onRequestEdit(existing)}
              className="mt-2.5 ml-6 rounded-lg bg-amber-500 px-3.5 py-2 font-bold text-white active:bg-amber-600"
            >
              기존 글 수정하러 가기
            </button>
          </div>
        )}

        {!isEdit && (
          <label className="block">
            <span className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-zinc-700">
              <Lock size={14} /> 비밀번호 (숫자 4자리)
            </span>
            <input
              className={inputCls}
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              placeholder="수정·삭제할 때 필요해요"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            />
          </label>
        )}

        <label className="block">
          <span className="mb-1.5 flex justify-between text-sm font-semibold text-zinc-700">
            소감
            <span className={`font-normal ${trimmedContent.length > MAX_CONTENT ? 'text-red-600' : 'text-zinc-400'}`}>
              {trimmedContent.length}/{MAX_CONTENT}
            </span>
          </span>
          <textarea
            className={`${inputCls} min-h-32 resize-y leading-relaxed`}
            placeholder="이 장소에서 보고, 느끼고, 배운 점을 적어 주세요."
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        </label>

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <button
          type="submit"
          disabled={!canSubmit}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 py-3.5 font-bold text-white active:bg-indigo-800 disabled:opacity-40"
        >
          {submitting && <Loader2 size={18} className="animate-spin" />}
          {submitting ? '올리는 중…' : isEdit ? '수정 완료' : '제출하기'}
        </button>
        {!isEdit && !photo && <p className="text-center text-xs text-zinc-500">사진을 선택해야 제출 버튼이 활성화돼요.</p>}
      </form>
    </Modal>
  )
}
