# File Storage

This document explains how the app stores files in Supabase Storage and reads them back, and how to add a new kind of file. Saving goal images are the first and, so far, only use.

---

## Overview

Files live in **private** Supabase Storage buckets. Tables never hold files or full URLs. A row stores the object's **path**, and the server turns paths into short-lived signed links when a page needs them.

| Rule                                                                     | Enforced by                                                                                                   |
| :----------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------ |
| A user can only read, upload and delete objects under `<their user id>/` | Storage policies on `storage.objects`                                                                         |
| Size and type limits                                                     | The bucket's `file_size_limit` and `allowed_mime_types`                                                       |
| A row can only point at an uploaded object in the user's folder          | `findUnusablePaths()`, run by the Server Action before it stores a path, plus a check constraint on the table |
| Objects are never overwritten                                            | Uploads use `upsert: false`, and there is no UPDATE policy                                                    |

Paths look like `<user id>/<uuid>.<ext>`. The path says nothing about what the file is for; the row that stores it does.

---

## Upload Flow

Files go **from the browser straight to Supabase**, not through a Server Action. Vercel limits request bodies to 4.5 MB and Server Actions to 1 MB by default, and phone photos are often larger.

1. The form keeps picked files in memory and shows previews.
2. On submit, `uploadToStorage(bucket, userId, files)` uploads them and returns their paths. If one upload fails, the others are removed.
3. The form sends the paths to the Server Action with the rest of the form.
4. The action checks the paths with `findUnusablePaths()`, which rejects any path outside the user's folder or without an uploaded object, then stores them.
5. If the action fails, the form calls `removeFromStorage()` on the paths it uploaded.

Files are uploaded only on submit, so picking and then discarding a file uploads nothing.

---

## Reading Files

`createSignedUrls(db, bucket, paths)` returns a `Map` from path to a signed link that is valid for `SIGNED_URL_TTL_SECONDS` (one hour). Queries call it once for all the paths a page needs. A path whose object is missing gets no link; the saving goal query then sets `url` to `null` and the UI shows a placeholder.

The app renders signed links with `next/image` and `unoptimized`, so no `remotePatterns` entry is needed.

---

## Deleting Files

Deleting a row does not delete its file, so the code that deletes rows removes the files too:

| Operation                     | Files removed                                 |
| :---------------------------- | :-------------------------------------------- |
| Removing an image from a goal | That image's file, by `setGoalImages()`       |
| Deleting a goal               | Its images' files, by `deleteSavingGoal()`    |
| Deleting an account           | The images of its goals, by `deleteAccount()` |

`deleteWithGoalImages()` reads the paths first, deletes the rows, and removes the files only if the delete succeeded. File removal is best effort. If it fails, the row is still gone and the file stays in storage, unused.

---

## Modules

| File                                                 | Runs in | Contents                                                                                           |
| :--------------------------------------------------- | :------ | :------------------------------------------------------------------------------------------------- |
| `lib/supabase/storage/buckets.ts`                    | Both    | `StorageBucket`, the bucket definitions such as `SAVING_GOAL_IMAGES`, and `SIGNED_URL_TTL_SECONDS` |
| `lib/supabase/storage/paths.ts`                      | Both    | `newObjectPath()`, `isOwnedObjectPath()` and `checkFile()`                                         |
| `lib/supabase/storage/browser.ts`                    | Browser | `uploadToStorage()` and `removeFromStorage()`, using the browser client                            |
| `lib/supabase/storage/server.ts`                     | Server  | `createSignedUrls()`, `findUnusablePaths()` and `removeObjects()`, taking a `UserDb`               |
| `components/form-fields/image-upload-form-field.tsx` | Browser | `ImageUploadFormField`: pick, preview, remove and reorder images; the first is the cover           |

The server functions use the signed-in user's client, so the storage policies apply. Don't use the admin client for user files.

---

## Buckets

| Bucket               | Public | Max size | Types           | Used by                           |
| :------------------- | :----- | :------- | :-------------- | :-------------------------------- |
| `saving-goal-images` | No     | 5 MB     | JPEG, PNG, WebP | `saving_goal_images.storage_path` |

The same limits are copied in `buckets.ts` so the browser can explain a rejection before uploading. The bucket enforces them, so change both together.

---

## Adding a Bucket

1. Create the bucket and its policies. Keep the bucket private and its policies limited to the user's folder:

   ```sql
   insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
   values ('<bucket>', '<bucket>', false, <bytes>, array['<type>', ...]);

   create policy "Users can read their own <bucket> files" on storage.objects
     for select to authenticated
     using (bucket_id = '<bucket>'
            and (storage.foldername(name))[1] = (select auth.uid())::text);
   -- the same condition for insert (with check) and delete
   ```

2. Add the bucket to `buckets.ts` with the same limits.
3. Store paths in a `text` column, with `check (split_part(<column>, '/', 1) = user_id::text)`.
4. In the Server Action, run `findUnusablePaths()` before storing paths, and remove the files of any row you delete.
5. If the bucket accepts a new file type, add its extension to `EXTENSIONS` in `paths.ts`.
6. Describe the bucket in the table above and in [database.md](database.md).

---

## Limitations

- **Unused files can remain.** Files stay in storage when the browser can't remove them after a failed save, when a page is closed mid-upload, or when removing files after a delete fails. Nothing cleans them up yet.
- **Links expire after an hour.** A page left open longer shows broken images until it is reloaded.
- **No resizing.** Images are stored as uploaded, up to 5 MB, and the full file is downloaded wherever it is shown.
