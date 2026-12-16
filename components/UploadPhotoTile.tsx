'use client';

import Image from 'next/image';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface UploadPhotoTileProps {
  signedUrl: string;
  teamName: string;
}

export default function UploadPhotoTile({
  signedUrl,
  teamName,
}: UploadPhotoTileProps) {
  const dialogTitle = `Upload von ${teamName}`;
  return (
    <Dialog>
      <DialogTrigger
        render={
          <button
            type="button"
            className="group flex h-full w-full flex-col overflow-hidden rounded-xl border border-border/60 bg-muted/30 text-left transition hover:border-border/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`Upload-Foto von ${teamName} vergrößern`}
          >
            <div className="relative aspect-3/2 w-full shrink-0 bg-muted/40">
              <Image
                src={signedUrl}
                alt={`Upload von ${teamName}`}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            </div>
            <div className="w-full border-t border-border/60 px-3.5 py-2.5">
              <span
                title={teamName}
                className="line-clamp-2 text-lg font-semibold leading-snug text-foreground wrap-break-word sm:text-xl xl:text-2xl"
              >
                {teamName}
              </span>
            </div>
          </button>
        }
      />
      <DialogContent className="max-w-[90vw] sm:max-w-3xl">
        <DialogHeader className="min-w-0">
          <DialogTitle
            title={dialogTitle}
            className="line-clamp-2 px-6 text-xl leading-snug wrap-break-word sm:pl-0 sm:pr-6 sm:text-2xl"
          >
            {dialogTitle}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Großansicht des Upload-Fotos.
          </DialogDescription>
        </DialogHeader>
        <div className="relative h-[70vh] w-full overflow-hidden rounded-xl border border-border/60 bg-muted/30">
          <Image
            src={signedUrl}
            alt={`Großansicht von ${teamName}`}
            fill
            sizes="(max-width: 768px) 90vw, 70vw"
            className="object-contain"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
