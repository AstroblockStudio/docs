import { ships } from "./ships.generated";

/**
 * Stable per-ship pseudo-randomness.
 *
 * `Math.random()` during render re-rolled every ship's lane, speed and delay on
 * each re-render — so any resize event teleported the whole fleet — and made the
 * prerendered HTML disagree with hydration. Hashing the index is deterministic
 * in both directions, so a ship keeps its lane for the life of the page.
 */
const hash = (index: number, salt: number) => {
  const x = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const Hero = () => (
  <div className="relative w-full h-[300px] sm:h-[400px] md:h-[450px] overflow-hidden">
    <div className="absolute inset-0">
      {ships.map((ship, index) => (
        <div
          key={ship.id}
          className="ship absolute w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12"
          style={
            {
              // Consumed by `.ship` in pages/_root.css, which turns them into a lane,
              // a duration and a negative delay. Keeping the breakpoint maths in
              // CSS means no resize listener and no JS re-render to change speed.
              "--ship-lane": hash(index, 1),
              "--ship-speed": hash(index, 2),
              "--ship-delay": hash(index, 3),
            } as React.CSSProperties
          }
        >
          <div className="absolute inset-0 opacity-35 rounded-3xl blur-md bg-blue-600" />
          <img
            src={ship.src}
            alt={`${ship.name} ship`}
            width={48}
            height={48}
            className="w-full h-full object-contain rotate-90"
            style={{
              // These are pixel-art sprites at their true resolution (mostly
              // 30x26), so scaling up must not interpolate or the pixels blur
              // into mush. Sprites that arrive larger than the box are being
              // scaled *down*, where nearest-neighbour would alias instead.
              imageRendering: ship.width <= 64 ? "pixelated" : "auto",
            }}
          />
        </div>
      ))}
    </div>
  </div>
);
