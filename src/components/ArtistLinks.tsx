import { useAppStore } from "@/stores/useAppStore";
import type { ArtistBrief } from "@/types/music";

interface ArtistLinksProps {
  artistText: string;
  artists?: ArtistBrief[];
  className?: string;
}

/**
 * Renders clickable artist names (supporting multi-artist collaborations like "A / B").
 * Clicking any artist navigates straight to their ArtistDetailView.
 */
export function ArtistLinks({
  artistText,
  artists,
  className = "text-xs text-white/50",
}: ArtistLinksProps) {
  const navigate = useAppStore((s) => s.navigate);
  const setLyricsOpen = useAppStore((s) => s.setLyricsOpen);

  if (!artists || artists.length === 0) {
    return <span className={`truncate ${className}`}>{artistText}</span>;
  }

  return (
    <span className={`truncate ${className}`}>
      {artists.map((ar, idx) => (
        <span key={`${ar.id}-${idx}`}>
          {idx > 0 && <span className="mx-1 opacity-55">/</span>}
          {ar.id > 0 ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLyricsOpen(false);
                navigate({ name: "artist", artistId: ar.id });
              }}
              className="cursor-pointer transition hover:text-white hover:underline"
            >
              {ar.name}
            </button>
          ) : (
            <span>{ar.name}</span>
          )}
        </span>
      ))}
    </span>
  );
}
