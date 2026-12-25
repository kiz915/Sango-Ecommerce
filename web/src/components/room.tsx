import Image, { getImageProps } from "next/image";
import type { Product } from "@/lib/types";

/** Window light on the wall. */
export function Sun() {
  return <span aria-hidden className="sun" />;
}

/** The shadow of a cut-out photo. */
export function Cast({ photo, className = "" }: { photo: string; className?: string }) {
  const { src } = getImageProps({ src: photo, alt: "", width: 32, height: 58 }).props;
  return (
    <span aria-hidden className="cast">
      {/* eslint-disable-next-line @next/next/no-img-element -- always the smallest size, on every screen */}
      <img src={src} alt="" width={500} height={900} className={className} />
    </span>
  );
}

/** A cut-out plant standing on the floor, with its own outline as the shadow on the wall. */
export function Standing({
  photo,
  alt = "",
  sizes,
  className = "",
  now = false,
  style,
}: {
  photo: string;
  alt?: string;
  sizes: string;
  className?: string;
  now?: boolean;
  style?: React.CSSProperties;
}) {
  const image = {
    src: photo,
    width: 500,
    height: 900,
    sizes,
    loading: now ? "eager" : "lazy",
  } as const;
  return (
    <span className={`standing ${className}`} style={style}>
      <Cast photo={photo} />
      <Image {...image} alt={alt} className="relative" fetchPriority={now ? "high" : "auto"} />
    </span>
  );
}

/** The top of a page: its title on a sunlit wall, with a plant beside it. */
export function PageHead({ title, plant, children }: { title: React.ReactNode; plant?: Product; children?: React.ReactNode }) {
  return (
    <div className="room sunlit">
      <Sun />
      <div className="page relative z-10 flex min-h-56 flex-col justify-center pb-16 pt-8 lg:min-h-80 lg:pb-20 lg:pt-12">
        <h1 className={`text-[clamp(2.5rem,6vw,5rem)] ${plant ? "max-w-[60%]" : ""}`}>{title}</h1>
        {children && <div className={`mt-4 max-w-[45ch] text-lg ${plant ? "pr-[34%] sm:pr-0" : ""}`}>{children}</div>}
      </div>
      {plant && (
        <Standing photo={plant.images[0].url} sizes="(min-width: 1024px) 14rem, 8rem" className="right-[4%] h-[72%] lg:right-[14%] lg:h-[82%]" now />
      )}
    </div>
  );
}
