import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Star, Trash2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Feedback'
import { Media } from '@/components/media/Media'
import { useToast } from '@/components/ui'
import { store } from '@/services/store'
import { eq } from '@/services/store/types'
import { uploadImage } from '@/lib/storage'
import type { TableName } from '@/types/db'

/** Upload, caption, reorder-by-cover and delete images for a catalogue entity. Uses Supabase Storage (demo mode: local data URL). */
export function ImageManager({ table, fk, ownerId, canWrite }: { table: Extract<TableName, 'accommodation_images' | 'experience_images' | 'package_images' | 'gallery_images'>; fk: string; ownerId: string; canWrite: boolean }) {
  const qc = useQueryClient(), { toast } = useToast(), input = useRef<HTMLInputElement>(null)
  const [pct, setPct] = useState<number | null>(null), [error, setError] = useState<string | null>(null)
  const key = ['admin-images', table, ownerId]
  const imgs = useQuery({ queryKey: key, queryFn: () => store.list(table, { filters: [eq(fk, ownerId)], order: [{ col: 'sort_order' }] }) as Promise<{ id: string; storage_path: string; alt: string; is_cover: boolean; sort_order: number }[]> })
  const refresh = () => qc.invalidateQueries()
  const add = useMutation({ mutationFn: async (file: File) => {
    setError(null); setPct(0)
    const { path } = await uploadImage(file, `${table}/${ownerId}`, setPct)
    const n = imgs.data?.length ?? 0
    await store.insert(table, { [fk]: ownerId, storage_path: path, alt: file.name.replace(/\.[^.]+$/, ''), sort_order: n, is_cover: n === 0, width: null, height: null } as never)
  }, onSuccess: () => { toast('Image uploaded'); void refresh() }, onError: (e) => setError(e instanceof Error ? e.message : 'Upload failed'), onSettled: () => setPct(null) })
  const cover = useMutation({ mutationFn: async (id: string) => { for (const i of imgs.data ?? []) await store.update(table, i.id, { is_cover: i.id === id } as never) }, onSuccess: () => void refresh() })
  const del = useMutation({ mutationFn: (id: string) => store.remove(table, id), onSuccess: () => { toast('Image removed'); void refresh() } })
  const alt = useMutation({ mutationFn: ({ id, v }: { id: string; v: string }) => store.update(table, id, { alt: v } as never), onSuccess: () => void refresh() })
  return (
    <div>
      <div className="mb-3 flex items-center justify-between"><h3 className="font-medium">Images</h3>
        {canWrite && <><input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) add.mutate(f); e.target.value = '' }} /><Button size="sm" variant="outline" icon={<Upload className="size-4" aria-hidden />} onClick={() => input.current?.click()} loading={pct != null}>{pct != null ? `Uploading ${pct}%` : 'Upload image'}</Button></>}</div>
      {pct != null && <progress className="mb-3 w-full" max={100} value={pct} aria-label="Upload progress" />}
      {error && <Alert tone="danger" className="mb-3">{error}</Alert>}
      {!imgs.data?.length ? <p className="text-sm text-muted">No images yet. Upload photos to show them on the website.</p> :
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">{imgs.data.map((i) => (
          <li key={i.id} className="rounded-lg border border-line p-2"><div className="relative aspect-[4/3] overflow-hidden rounded"><Media src={i.storage_path} alt={i.alt} className="absolute inset-0" sizes="200px" /></div>
            <input aria-label="Alt text" defaultValue={i.alt} disabled={!canWrite} onBlur={(e) => e.target.value !== i.alt && alt.mutate({ id: i.id, v: e.target.value })} className="mt-2 w-full rounded border border-line bg-transparent px-2 py-1 text-xs" />
            {canWrite && <div className="mt-2 flex justify-between"><Button size="sm" variant={i.is_cover ? 'primary' : 'ghost'} aria-pressed={i.is_cover} icon={<Star className="size-3.5" aria-hidden />} onClick={() => cover.mutate(i.id)}>{i.is_cover ? 'Cover' : 'Set cover'}</Button><Button size="sm" variant="ghost" aria-label={`Delete image ${i.alt}`} onClick={() => del.mutate(i.id)}><Trash2 className="size-4" aria-hidden /></Button></div>}</li>))}</ul>}
    </div>
  )
}
