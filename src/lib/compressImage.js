/**
 * 브라우저에서 사진을 JPEG로 압축합니다.
 *  - 가로 최대 maxWidth(기본 1080px)
 *  - 용량 maxBytes(기본 200KB) 이하가 될 때까지 JPEG 품질을 이진 탐색으로 조절
 *  - 최저 품질로도 넘치면 해상도를 85%씩 줄여 다시 시도
 */
const MIN_QUALITY = 0.45
const MAX_QUALITY = 0.92

async function decode(file) {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
      /* 아래 <img> 방식으로 재시도 */
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    return img
  } catch {
    throw new Error('이 사진 형식은 열 수 없어요. JPG/PNG 사진을 선택해 주세요. (아이폰 HEIC는 “호환성 우선” 설정 권장)')
  } finally {
    URL.revokeObjectURL(url)
  }
}

const toBlob = (canvas, quality) =>
  new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('이미지 변환 실패'))), 'image/jpeg', quality),
  )

export async function compressImage(file, { maxWidth = 1080, maxBytes = 200 * 1024 } = {}) {
  if (!file.type.startsWith('image/') && !/\.(heic|heif)$/i.test(file.name)) {
    throw new Error('이미지 파일만 올릴 수 있어요.')
  }
  const source = await decode(file)
  const srcW = source.width
  const srcH = source.height
  let scale = Math.min(1, maxWidth / srcW)

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  let best = null

  for (let attempt = 0; attempt < 8; attempt++) {
    const w = Math.max(1, Math.round(srcW * scale))
    const h = Math.max(1, Math.round(srcH * scale))
    canvas.width = w
    canvas.height = h
    ctx.fillStyle = '#ffffff' // PNG 투명 배경 → 흰색
    ctx.fillRect(0, 0, w, h)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, 0, 0, w, h)

    const top = await toBlob(canvas, MAX_QUALITY)
    if (top.size <= maxBytes) {
      best = { blob: top, width: w, height: h, quality: MAX_QUALITY }
      break
    }
    // 품질 이진 탐색: 용량 한도 안에서 가장 높은 품질 찾기
    let lo = MIN_QUALITY
    let hi = MAX_QUALITY
    let fit = null
    for (let i = 0; i < 6; i++) {
      const q = (lo + hi) / 2
      const b = await toBlob(canvas, q)
      if (b.size <= maxBytes) {
        fit = { blob: b, width: w, height: h, quality: q }
        lo = q
      } else {
        hi = q
      }
    }
    if (!fit) {
      const b = await toBlob(canvas, MIN_QUALITY)
      if (b.size <= maxBytes) fit = { blob: b, width: w, height: h, quality: MIN_QUALITY }
    }
    if (fit) {
      best = fit
      break
    }
    scale *= 0.85
  }

  if (source.close) source.close()
  if (!best) throw new Error('사진 압축에 실패했어요. 다른 사진을 선택해 주세요.')
  return { ...best, originalSize: file.size }
}

export function formatBytes(n) {
  if (n < 1024) return `${n}B`
  if (n < 1024 * 1024) return `${Math.round(n / 1024)}KB`
  return `${(n / 1024 / 1024).toFixed(1)}MB`
}
