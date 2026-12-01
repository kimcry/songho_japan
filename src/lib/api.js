import { supabase, BUCKET } from './supabase'

const MESSAGES = {
  WRONG_PIN: '비밀번호가 일치하지 않습니다.',
  INVALID_PIN: '비밀번호는 숫자 4자리여야 합니다.',
  DUPLICATE: '이 일정에 해당 학번으로 이미 제출된 글이 있습니다. 기존 글을 수정해 주세요.',
  PHOTO_REQUIRED: '사진을 반드시 1장 올려야 합니다.',
  WRONG_TEACHER_PW: '교사 비밀번호가 일치하지 않습니다.',
}

function toError(error) {
  const raw = error?.message || String(error)
  const key = Object.keys(MESSAGES).find((k) => raw.includes(k))
  if (key) return new Error(MESSAGES[key])
  if (/Failed to fetch|NetworkError|network/i.test(raw)) {
    return new Error('인터넷 연결을 확인한 뒤 다시 시도해 주세요.')
  }
  return new Error(raw)
}

async function rpc(name, params) {
  const { data, error } = await supabase.rpc(name, params)
  if (error) throw toError(error)
  return data
}

export async function fetchPosts() {
  const { data, error } = await supabase
    .from('posts')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw toError(error)
  return data
}

function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export async function uploadPhoto(blob, activityId) {
  const path = `activity-${activityId}/${uuid()}.jpg`
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
    contentType: 'image/jpeg',
    cacheControl: '31536000',
    upsert: false,
  })
  if (error) throw toError(error)
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return { path, url: data.publicUrl }
}

export const createPost = (p) =>
  rpc('create_post', {
    p_activity_id: p.activityId,
    p_student_no: p.studentNo,
    p_student_name: p.studentName,
    p_pin: p.pin,
    p_content: p.content,
    p_image_url: p.imageUrl,
    p_image_path: p.imagePath,
  })

export const updatePost = (p) =>
  rpc('update_post', {
    p_id: p.id,
    p_pin: p.pin,
    p_content: p.content,
    p_image_url: p.imageUrl ?? null,
    p_image_path: p.imagePath ?? null,
  })

export const checkPostPin = (id, pin) => rpc('check_post_pin', { p_id: id, p_pin: pin })
export const deletePost = (id, pin) => rpc('delete_post', { p_id: id, p_pin: pin })
export const verifyTeacher = (password) => rpc('verify_teacher', { p_password: password })
export const teacherDeletePost = (id, password) =>
  rpc('teacher_delete_post', { p_id: id, p_password: password })
