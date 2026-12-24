import Image from "next/image";

const DOOR = { height: 210, width: 90 };

/** The plant beside a standard door, both drawn to the same scale. */
export function ScaleFigure({ photo, name, height }: { photo: string; name: string; height: number }) {
  const wall = Math.max(DOOR.height, height) * 1.12;
  const percent = (cm: number) => `${(cm / wall) * 100}%`;
  const share = Math.round((height / DOOR.height) * 100);
  return (
    <section className="relative mt-20 bg-mist">
      <div className="absolute inset-x-0 bottom-0 h-10 bg-wood" />
      <div className="page relative grid items-end gap-x-16 lg:grid-cols-2">
        <div className="self-center pt-14 lg:pb-20">
          <h2 className="text-5xl lg:text-6xl">How tall is {height} cm?</h2>
          <p className="mt-4 max-w-[42ch] text-lg">
            {share > 100
              ? "Taller than a standard 210 cm door. Measure your ceiling before you order."
              : `About ${share}% of the height of a standard 210 cm door. Both are drawn to the same scale here.`}
          </p>
        </div>
        <div className="relative h-[clamp(22rem,60svh,34rem)]" role="img" aria-label={`${name}, ${height} cm, beside a 210 cm door`}>
          <div className="absolute inset-x-0 bottom-10 top-0 flex items-end justify-center gap-10">
            <div
              className="relative border-x-8 border-t-8 border-wall-deep bg-paper"
              style={{
                height: percent(DOOR.height),
                aspectRatio: DOOR.width / DOOR.height,
              }}
            >
              <span className="absolute right-2 top-1/2 h-6 w-1.5 rounded-full bg-muted" />
            </div>
            <Image
              src={photo}
              alt=""
              width={500}
              height={900}
              sizes="(min-width: 1024px) 16rem, 10rem"
              className="grow-on-scroll w-auto max-w-[55%] origin-bottom object-contain object-bottom"
              style={{ height: percent(height) }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
