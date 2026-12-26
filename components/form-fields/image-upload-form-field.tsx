"use client"

import {
  Cancel01Icon,
  ImageAdd01Icon,
  ImageNotFound01Icon,
  StarIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { useEffect, useRef, useState, type ChangeEvent } from "react"
import type {
  ControllerFieldState,
  ControllerRenderProps,
  FieldPath,
  FieldValues,
} from "react-hook-form"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import type { StorageBucket } from "@/lib/supabase/storage/buckets"
import { checkFile } from "@/lib/supabase/storage/paths"

/**
 * An image in the field: one already in storage, or a file picked in this
 * session that is uploaded when the form is submitted.
 */
export type ImageItem =
  | { kind: "stored"; key: string; path: string; url: string | null }
  | { kind: "new"; key: string; file: File; previewUrl: string }

type ImageUploadFormFieldProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
> = {
  label: string
  field: ControllerRenderProps<TFieldValues, TName>
  fieldState: ControllerFieldState
  /** Sets which files are accepted, matching what the bucket enforces. */
  bucket: StorageBucket
  maxFiles: number
}

/**
 * Picks, previews, removes and orders images. The value is an ordered
 * `Array<ImageItem>`; the first item is the cover. Nothing is uploaded here:
 * the form uploads the `new` items on submit.
 */
export function ImageUploadFormField<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
>({
  label,
  field,
  fieldState,
  bucket,
  maxFiles,
}: ImageUploadFormFieldProps<TFieldValues, TName>) {
  const t = useTranslations("common.imageUpload")
  const items = (field.value ?? []) as Array<ImageItem>
  const [rejections, setRejections] = useState<Array<string>>([])
  const maxMegabytes = Math.round(bucket.maxFileSize / (1024 * 1024))

  // Previews are object URLs; release them when the field goes away.
  const itemsRef = useRef(items)
  useEffect(() => {
    itemsRef.current = items
  })
  useEffect(
    () => () => {
      for (const item of itemsRef.current) {
        if (item.kind === "new") URL.revokeObjectURL(item.previewUrl)
      }
    },
    []
  )

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    // Let the same file be picked again after it was removed.
    event.target.value = ""

    const added: Array<ImageItem> = []
    const rejected: Array<string> = []
    for (const file of files) {
      const rejection = checkFile(bucket, file)
      if (rejection === "tooLarge") {
        rejected.push(t("tooLarge", { name: file.name, size: maxMegabytes }))
      } else if (rejection === "unsupportedType") {
        rejected.push(t("unsupportedType", { name: file.name }))
      } else if (items.length + added.length >= maxFiles) {
        rejected.push(t("tooMany", { max: maxFiles }))
        break
      } else {
        added.push({
          kind: "new",
          key: crypto.randomUUID(),
          file,
          previewUrl: URL.createObjectURL(file),
        })
      }
    }

    setRejections(rejected)
    if (added.length > 0) {
      field.onChange([...items, ...added])
    }
  }

  function remove(index: number) {
    const item = items[index]
    if (item.kind === "new") URL.revokeObjectURL(item.previewUrl)
    setRejections([])
    field.onChange(items.filter((_, i) => i !== index))
  }

  function makeCover(index: number) {
    field.onChange([items[index], ...items.filter((_, i) => i !== index)])
  }

  return (
    <Field data-invalid={fieldState.invalid}>
      <FieldLabel>{label}</FieldLabel>
      <div className="grid grid-cols-3 gap-2">
        {items.map((item, index) => {
          const src = item.kind === "new" ? item.previewUrl : item.url
          return (
            <div
              key={item.key}
              className="relative aspect-square overflow-hidden rounded-xl border bg-muted"
            >
              {src ? (
                <Image
                  src={src}
                  alt=""
                  fill
                  unoptimized
                  sizes="8rem"
                  className="object-cover"
                />
              ) : (
                <div className="flex size-full items-center justify-center text-muted-foreground">
                  <HugeiconsIcon icon={ImageNotFound01Icon} />
                </div>
              )}
              {index === 0 ? (
                <Badge className="absolute bottom-1.5 left-1.5">
                  {t("cover")}
                </Badge>
              ) : null}
              <div className="absolute top-1.5 right-1.5 flex gap-1">
                {index > 0 ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon-xs"
                    onClick={() => makeCover(index)}
                    aria-label={t("makeCover")}
                    title={t("makeCover")}
                  >
                    <HugeiconsIcon icon={StarIcon} />
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-xs"
                  onClick={() => remove(index)}
                  aria-label={t("remove")}
                  title={t("remove")}
                >
                  <HugeiconsIcon icon={Cancel01Icon} />
                </Button>
              </div>
            </div>
          )
        })}
        {items.length < maxFiles ? (
          <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed text-muted-foreground transition-colors focus-within:ring-3 focus-within:ring-ring/50 hover:bg-muted/50">
            <input
              type="file"
              multiple
              accept={bucket.mimeTypes.join(",")}
              onChange={handleFiles}
              className="sr-only"
            />
            <HugeiconsIcon icon={ImageAdd01Icon} />
            <span className="text-xs font-medium">{t("add")}</span>
          </label>
        ) : null}
      </div>
      <FieldDescription>
        {t("hint", { size: maxMegabytes, max: maxFiles })}
      </FieldDescription>
      {rejections.map((message) => (
        <p key={message} role="alert" className="text-sm text-destructive">
          {message}
        </p>
      ))}
      <FieldError errors={[fieldState.error]} hidden={!fieldState.invalid} />
    </Field>
  )
}
