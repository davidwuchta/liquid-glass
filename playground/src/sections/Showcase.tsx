"use client";

import { Check } from "@coolicons/react";

import { useState } from "react";
import Image, { type StaticImageData } from "next/image";
import { Draggable } from "@/components/Draggable";
import { LiquidGlass } from "@davidwuchta/liquid-glass";

// Replace individual entries below with your own images later
import ImgHomeBg from "@/assets/images/img-home-bg-06.jpg";

const SHOWCASE_IMAGES = {
  clearDark: ImgHomeBg,
  clearLight: ImgHomeBg,
  opaqueGradient: ImgHomeBg,
  tinted: ImgHomeBg,
  dispersion: ImgHomeBg,
  frostLighting: ImgHomeBg,
};

interface ShowcaseCardProps {
  title: string;
  subtitle: string;
  image: StaticImageData;
  imageClassName?: string;
  children: React.ReactNode;
}

function ShowcaseCard({
  title,
  subtitle,
  image,
  imageClassName = "",
  children,
}: ShowcaseCardProps) {
  return (
    <article className="flex flex-col rounded-3xl border border-border bg-cell p-2">
      <div className="relative flex h-64 w-full items-center justify-center overflow-hidden rounded-2xl bg-background">
        <Image
          src={image}
          alt={title}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
          className={`pointer-events-none select-none object-cover ${imageClassName}`}
        />
        {children}
      </div>

      <div className="flex flex-col items-start justify-between gap-1 px-2 pt-4 pb-2">
        <h3 className="text-base font-semibold text-white">{title}</h3>
        <p className="text-xs text-text-muted">{subtitle}</p>
      </div>
    </article>
  );
}

export function Showcase() {
  const [resetSignal, setResetSignal] = useState(0);

  return (
    <section id="showcase" className="mt-16 w-full">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">
            Feature Showcase
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Drag any glass surface to inspect live edge refraction, shading, and
            blend modes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setResetSignal((n) => n + 1)}
          className="cursor-pointer rounded-full border border-border bg-cell px-4 py-1.5 text-xs font-medium text-neutral-300 transition-colors hover:bg-dark-grey hover:text-white"
        >
          Reset
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {/* Clear */}
        <ShowcaseCard
          title="Clear"
          subtitle='variant="clear" dispersion={0} fills={false}'
          image={SHOWCASE_IMAGES.clearDark}
        >
          <Draggable resetSignal={resetSignal}>
            <LiquidGlass
              theme="dark"
              variant="clear"
              dispersion={0}
              fills={false}
              radius={1000}
              className="w-24 h-24"
              contentClassName="flex items-center justify-center"
            >
              <p className="text-2xl font-bold">-4°</p>
            </LiquidGlass>
          </Draggable>
        </ShowcaseCard>

        {/* Chromatic Dispersion */}
        <ShowcaseCard
          title="Chromatic Dispersion"
          subtitle="dispersion={30} refraction={90} depth={30} fills={false}"
          image={SHOWCASE_IMAGES.dispersion}
        >
          <Draggable resetSignal={resetSignal}>
            <LiquidGlass
              theme="dark"
              variant="clear"
              refraction={90}
              dispersion={30}
              depth={30}
              frost={2}
              fills={false}
              radius={1000}
              className="w-24 h-24"
            />
          </Draggable>
        </ShowcaseCard>

        {/* Frosted */}
        <ShowcaseCard
          title="Frosted"
          subtitle='variant="clear" frost={45} dispersion={0} lightOpacity={50}'
          image={SHOWCASE_IMAGES.frostLighting}
        >
          <Draggable resetSignal={resetSignal}>
            <LiquidGlass
              theme="dark"
              variant="clear"
              frost={45}
              dispersion={0}
              lightOpacity={50}
              radius={1000}
              className="w-48 h-24"
              contentClassName="flex flex-col items-center justify-center text-white"
            />
          </Draggable>
        </ShowcaseCard>

        {/* Opaque Light */}
        <ShowcaseCard
          title="Opaque Light"
          subtitle='theme="light" variant="opaque" dispersion={0} frost={90}'
          image={SHOWCASE_IMAGES.clearLight}
          imageClassName="brightness-110"
        >
          <Draggable resetSignal={resetSignal}>
            <LiquidGlass
              theme="light"
              variant="opaque"
              dispersion={0}
              frost={90}
              radius={1000}
              className="w-48 h-24"
              contentClassName="flex items-center justify-center"
            >
              <p className="text-2xl font-bold text-black">
                Clouds <span className="text-red-500">1°</span>
              </p>
            </LiquidGlass>
          </Draggable>
        </ShowcaseCard>

        {/* Opaque Dark */}
        <ShowcaseCard
          title="Opaque Dark"
          subtitle='theme="dark" variant="opaque" dispersion={0} frost={90}'
          image={SHOWCASE_IMAGES.opaqueGradient}
        >
          <Draggable resetSignal={resetSignal}>
            <LiquidGlass
              theme="dark"
              variant="opaque"
              dispersion={0}
              frost={90}
              radius={1000}
              className="w-48 h-24"
              contentClassName="flex flex-col items-center justify-center text-white"
            >
              <span className="text-2xl font-semibold tracking-tight">
                Fri <span className="text-red-500">20</span> Nov
              </span>
            </LiquidGlass>
          </Draggable>
        </ShowcaseCard>

        {/* Tinted */}
        <ShowcaseCard
          title="Tinted"
          subtitle='theme="dark" tint="blue"'
          image={SHOWCASE_IMAGES.tinted}
        >
          <Draggable resetSignal={resetSignal}>
            <LiquidGlass
              theme="dark"
              tint="blue"
              radius={1000}
              className="w-24 h-24"
              contentClassName="flex items-center justify-center"
            >
              <Check size={64} />
            </LiquidGlass>
          </Draggable>
        </ShowcaseCard>
      </div>
    </section>
  );
}
