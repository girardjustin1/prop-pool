-- Prop Pool: profile photos.
--
-- A public-read bucket `avatars` (photos are shown to your groups, like your name). Each person may write only inside
-- their own folder, avatars/<their Clerk user id>/…, and only small images. The app shrinks a photo on the phone
-- (about 320 px, JPEG) before uploading, then saves its public address in profiles.photo_url.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "upload your own photo" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = public.uid());

create policy "replace your own photo" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = public.uid())
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = public.uid());

create policy "remove your own photo" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = public.uid());

-- Reading your own files back (the upload's upsert checks for an existing one).
create policy "see your own photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = public.uid());
