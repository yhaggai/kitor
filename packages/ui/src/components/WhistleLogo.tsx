import { useRef, useState } from "react";
import styles from "./AppShell.module.css";
import { BrandLogo } from "./BrandLogo";

export function WhistleLogo({ src }: { src: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  function replay() {
    const clip = video.current;
    if (!clip) return;
    clip.currentTime = 0;
    void clip.play().catch(() => {
      if (clip.paused) setPlaying(false);
    });
  }

  return (
    <button
      type="button"
      className={styles.whistle}
      onClick={replay}
      data-playing={playing || undefined}
    >
      <BrandLogo />
      {/* biome-ignore lint/a11y/useMediaCaption: Decorative whistle sound with no speech. */}
      <video
        ref={video}
        playsInline
        preload="auto"
        src={src}
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => setPlaying(false)}
      />
    </button>
  );
}
