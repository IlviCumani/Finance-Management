"use client"

import { ImageNotFound01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import Image from "next/image"
import { useTranslations } from "next-intl"

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { SavingGoal } from "@/types/saving-goal/saving-goal-types"

type GoalGalleryProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  goal: SavingGoal
}

/** All of a goal's images, cover first. */
export function GoalGallery({ open, onOpenChange, goal }: GoalGalleryProps) {
  const t = useTranslations("savings.card")
  const count = goal.images.length

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("galleryTitle", { title: goal.title })}</DialogTitle>
          <DialogDescription>{t("imageCount", { count })}</DialogDescription>
        </DialogHeader>
        <Carousel opts={{ loop: count > 1 }}>
          <CarouselContent>
            {goal.images.map((image, index) => (
              <CarouselItem key={image.id}>
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-muted">
                  {image.url ? (
                    <Image
                      src={image.url}
                      alt={t("imageAlt", {
                        title: goal.title,
                        index: index + 1,
                        count,
                      })}
                      fill
                      unoptimized
                      sizes="(min-width: 640px) 42rem, 100vw"
                      className="object-contain"
                    />
                  ) : (
                    <div className="flex size-full flex-col items-center justify-center gap-2 text-muted-foreground">
                      <HugeiconsIcon icon={ImageNotFound01Icon} />
                      <span>{t("imageUnavailable")}</span>
                    </div>
                  )}
                </div>
              </CarouselItem>
            ))}
          </CarouselContent>
          {count > 1 ? (
            <>
              <CarouselPrevious
                className="left-2"
                aria-label={t("previousImage")}
              />
              <CarouselNext className="right-2" aria-label={t("nextImage")} />
            </>
          ) : null}
        </Carousel>
      </DialogContent>
    </Dialog>
  )
}
