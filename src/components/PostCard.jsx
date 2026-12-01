import { Pencil, Trash2 } from 'lucide-react'
import { formatTime } from '../lib/format'

export default function PostCard({ post, onEdit, onDelete }) {
  const edited = post.updated_at && new Date(post.updated_at) - new Date(post.created_at) > 60_000
  return (
    <article className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-zinc-200/70">
      <header className="flex items-center gap-3 px-4 py-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-rose-500 to-indigo-600 text-sm font-bold text-white">
          {post.student_name.slice(-2)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-zinc-900">{post.student_name}</p>
          <p className="text-xs text-zinc-500">
            {post.student_no} · {formatTime(post.created_at)}
            {edited && ' · 수정됨'}
          </p>
        </div>
        <div className="flex gap-1">
          <button
            onClick={() => onEdit(post)}
            className="rounded-full p-2 text-zinc-500 hover:bg-zinc-100"
            aria-label="수정"
          >
            <Pencil size={17} />
          </button>
          <button
            onClick={() => onDelete(post)}
            className="rounded-full p-2 text-zinc-500 hover:bg-red-50 hover:text-red-600"
            aria-label="삭제"
          >
            <Trash2 size={17} />
          </button>
        </div>
      </header>
      <img
        src={post.image_url}
        alt={`${post.student_name} 사진`}
        loading="lazy"
        className="block max-h-[80vh] w-full bg-zinc-100 object-contain"
      />
      <p className="report-content px-4 py-4 text-[15px] leading-relaxed text-zinc-800">{post.content}</p>
    </article>
  )
}
