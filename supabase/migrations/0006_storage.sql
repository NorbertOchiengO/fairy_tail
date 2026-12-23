-- Fairy Tail — 0006: Storage buckets + policies. Guarded so the migration also applies on plain Postgres (tests).
do $$
begin
  if to_regclass('storage.objects') is null then
    raise notice 'storage schema not present — skipping storage setup';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
    ('public-media', 'public-media', true, 8388608, array['image/jpeg','image/png','image/webp','image/avif']),
    ('private-docs', 'private-docs', false, 10485760, array['application/pdf','image/jpeg','image/png'])
  on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

  -- public-media: anyone can read (public bucket); only catalogue/content staff can write.
  execute $p$ create policy "public-media read" on storage.objects for select to anon, authenticated using (bucket_id = 'public-media') $p$;
  execute $p$ create policy "public-media staff insert" on storage.objects for insert to authenticated
              with check (bucket_id = 'public-media' and (public.has_permission('content.write') or public.has_permission('catalogue.write'))) $p$;
  execute $p$ create policy "public-media staff update" on storage.objects for update to authenticated
              using (bucket_id = 'public-media' and (public.has_permission('content.write') or public.has_permission('catalogue.write'))) $p$;
  execute $p$ create policy "public-media staff delete" on storage.objects for delete to authenticated
              using (bucket_id = 'public-media' and (public.has_permission('content.write') or public.has_permission('catalogue.write'))) $p$;

  -- private-docs: path convention '<user_id>/...'. Owner or bookings.read staff can read; owner uploads to own folder; staff manage.
  execute $p$ create policy "private-docs owner read" on storage.objects for select to authenticated
              using (bucket_id = 'private-docs' and ((storage.foldername(name))[1] = auth.uid()::text or public.has_permission('bookings.read'))) $p$;
  execute $p$ create policy "private-docs owner insert" on storage.objects for insert to authenticated
              with check (bucket_id = 'private-docs' and ((storage.foldername(name))[1] = auth.uid()::text or public.has_permission('bookings.write'))) $p$;
  execute $p$ create policy "private-docs staff delete" on storage.objects for delete to authenticated
              using (bucket_id = 'private-docs' and (public.has_permission('bookings.write') or (storage.foldername(name))[1] = auth.uid()::text)) $p$;
end $$;
