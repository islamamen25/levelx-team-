-- 0012 — Storage for the home page's customer videos.
--
-- Adds a bucket and one policy. Touches no existing table, bucket or policy.
--
-- Public bucket: /object/public/... is served without SELECT policies, the same as
-- `product-images` (see 0006). There is no SELECT policy, so nobody can list the files
-- through the API.
--
-- Uploads: app/api/admin/upload-video/route.ts signs an upload URL in the admin's session.
-- Storage checks INSERT when the URL is created, so this one policy is all it needs.
--
-- The size and type limits repeat MAX_VIDEO_BYTES and VIDEO_EXT in lib/videos.ts. They
-- matter here: the browser uploads straight to Storage, so no route sees the file itself.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('customer-videos', 'customer-videos', true, 15728640, array['video/mp4', 'video/webm'])
on conflict (id) do nothing;

create policy "customer_videos_admin_insert"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'customer-videos' and public.is_admin());
