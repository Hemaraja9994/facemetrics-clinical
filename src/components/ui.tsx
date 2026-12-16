import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { FaceMeshArt } from "@/components/graphics";

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  const letters = parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
  return letters || "FM";
}

export function WaveDivider() {
  return (
    <svg className="login-wave" viewBox="0 0 400 48" preserveAspectRatio="none" aria-hidden>
      <path d="M0 28C80 48 140 6 210 18C290 32 340 10 400 26V48H0Z" fill="#ffffff" />
    </svg>
  );
}

type StatTone = "blue" | "pink" | "orange" | "violet";

const STAT_ICON_TONE: Record<StatTone, TileTone> = { blue: "blue", pink: "pink", orange: "orange", violet: "violet" };

export function StatTile({ tone, value, label, icon }: { tone: StatTone; value: string; label: string; icon?: LucideIcon }) {
  return (
    <div className={`stat-tile ${statToneClass(tone)}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="stat-label">{label}</div>
        {icon ? <span className="hidden sm:block"><IconTile icon={icon} tone={STAT_ICON_TONE[tone]} /></span> : null}
      </div>
      <div className={value.length > 8 ? "stat-value stat-value-long" : "stat-value"}>{value}</div>
    </div>
  );
}

function statToneClass(tone: StatTone): string {
  switch (tone) {
    case "blue":
      return "stat-blue";
    case "pink":
      return "stat-pink";
    case "orange":
      return "stat-orange";
    case "violet":
      return "stat-violet";
    default: {
      const neverTone: never = tone;
      return neverTone;
    }
  }
}

export function PageHero({ title, subtitle, actions, children, icon, art = false }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children?: ReactNode; icon?: ReactNode; art?: boolean }) {
  return (
    <section className="hero-panel">
      {art ? <FaceMeshArt className="hero-art" /> : null}
      <div className={`hero-copy ${art ? "hero-with-art" : ""}`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            {icon ? <span className="hero-icon" aria-hidden>{icon}</span> : null}
            <div className="min-w-0">
              <h1 className="hero-title">{title}</h1>
              {subtitle ? <div className="hero-sub">{subtitle}</div> : null}
            </div>
          </div>
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        </div>
        {children}
      </div>
    </section>
  );
}

type TileTone = "violet" | "blue" | "coral" | "orange" | "pink" | "green" | "amber" | "red";

export function IconTile({ icon: Icon, tone = "violet" }: { icon: LucideIcon; tone?: TileTone }) {
  return (
    <span className={`icon-tile icon-${tileClass(tone)}`} aria-hidden>
      <Icon strokeWidth={2} className="size-[18px]" />
    </span>
  );
}

function tileClass(tone: TileTone): TileTone {
  switch (tone) {
    case "violet":
    case "blue":
    case "coral":
    case "orange":
    case "pink":
    case "green":
    case "amber":
    case "red":
      return tone;
    default: {
      const neverTone: never = tone;
      return neverTone;
    }
  }
}

type ActionTone = "indigo" | "blue" | "coral";

export function ActionLink({ href, title, tone, icon }: { href: string; title: string; tone: ActionTone; icon: LucideIcon }) {
  return (
    <Link href={href} className={`action-row ${actionClass(tone)}`}>
      <IconTile icon={icon} />
      <span>{title}</span>
      <ChevronRight className="action-chevron size-4" aria-hidden />
    </Link>
  );
}

function actionClass(tone: ActionTone): string {
  switch (tone) {
    case "indigo":
      return "action-indigo";
    case "blue":
      return "action-blue";
    case "coral":
      return "action-coral";
    default: {
      const neverTone: never = tone;
      return neverTone;
    }
  }
}
