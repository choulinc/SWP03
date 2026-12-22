"use client";
/**
 * Aceternity UI — Floating Dock
 * 改寫：配色改用天空主題的 CSS 變數、標示目前所在頁面，
 * 手機版改成永遠展開的一排（原版要先點一下才看得到導覽，違反「辨識優於回想」）。
 **/

import { cn } from "@/lib/utils";
import {
  AnimatePresence,
  MotionValue,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from "motion/react";

import { useRef, useState } from "react";

export type DockItem = { title: string; icon: React.ReactNode; href: string; active?: boolean };

export const FloatingDock = ({
  items,
  desktopClassName,
  mobileClassName,
}: {
  items: DockItem[];
  desktopClassName?: string;
  mobileClassName?: string;
}) => {
  return (
    <nav aria-label="主要導覽" className="w-full max-w-md md:w-auto md:max-w-none">
      <FloatingDockDesktop items={items} className={desktopClassName} />
      <FloatingDockMobile items={items} className={mobileClassName} />
    </nav>
  );
};

const FloatingDockMobile = ({
  items,
  className,
}: {
  items: DockItem[];
  className?: string;
}) => {
  return (
    <div
      className={cn(
        "flex items-stretch justify-around gap-1 rounded-2xl border border-line bg-[color-mix(in_oklab,var(--ground)_86%,black)] p-1.5 shadow-[0_10px_30px_rgb(0_0_0/0.4)] md:hidden",
        className,
      )}
    >
      {items.map((item) => (
        <a
          href={item.href}
          key={item.title}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[13px] whitespace-nowrap text-soft transition-colors",
            item.active && "bg-accent text-[var(--accent-ink)]",
          )}
        >
          <div className="h-5 w-5">{item.icon}</div>
          {item.title}
        </a>
      ))}
    </div>
  );
};

const FloatingDockDesktop = ({
  items,
  className,
}: {
  items: DockItem[];
  className?: string;
}) => {
  const mouseX = useMotionValue(Infinity);
  return (
    <motion.div
      onMouseMove={(e) => mouseX.set(e.pageX)}
      onMouseLeave={() => mouseX.set(Infinity)}
      className={cn(
        "mx-auto hidden h-16 items-end gap-4 rounded-2xl border border-line bg-[color-mix(in_oklab,var(--ground)_86%,black)] px-4 pb-3 shadow-[0_10px_30px_rgb(0_0_0/0.4)] md:flex",
        className,
      )}
    >
      {items.map((item) => (
        <IconContainer mouseX={mouseX} key={item.title} {...item} />
      ))}
    </motion.div>
  );
};

function IconContainer({
  mouseX,
  title,
  icon,
  href,
  active,
}: DockItem & { mouseX: MotionValue }) {
  const ref = useRef<HTMLDivElement>(null);

  const distance = useTransform(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - bounds.x - bounds.width / 2;
  });

  const widthTransform = useTransform(distance, [-150, 0, 150], [40, 72, 40]);
  const heightTransform = useTransform(distance, [-150, 0, 150], [40, 72, 40]);
  const widthTransformIcon = useTransform(distance, [-150, 0, 150], [20, 34, 20]);
  const heightTransformIcon = useTransform(distance, [-150, 0, 150], [20, 34, 20]);

  const spring = { mass: 0.1, stiffness: 150, damping: 12 };
  const width = useSpring(widthTransform, spring);
  const height = useSpring(heightTransform, spring);
  const widthIcon = useSpring(widthTransformIcon, spring);
  const heightIcon = useSpring(heightTransformIcon, spring);

  const [hovered, setHovered] = useState(false);

  return (
    <a
      href={href}
      aria-label={title}
      aria-current={active ? "page" : undefined}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      className="rounded-full"
    >
      <motion.div
        ref={ref}
        style={{ width, height }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className={cn(
          "relative flex aspect-square items-center justify-center rounded-full transition-colors",
          active ? "bg-accent text-[var(--accent-ink)]" : "bg-panel text-ink",
        )}
      >
        <AnimatePresence>
          {(hovered || active) && (
            <motion.div
              initial={{ opacity: 0, y: 10, x: "-50%" }}
              animate={{ opacity: 1, y: 0, x: "-50%" }}
              exit={{ opacity: 0, y: 2, x: "-50%" }}
              className={cn(
                "absolute -top-9 left-1/2 w-fit rounded-md px-2 py-0.5 text-[13px] whitespace-pre",
                hovered ? "bg-ink text-ground" : "text-soft",
              )}
            >
              {title}
            </motion.div>
          )}
        </AnimatePresence>
        <motion.div
          style={{ width: widthIcon, height: heightIcon }}
          className="flex items-center justify-center"
        >
          {icon}
        </motion.div>
      </motion.div>
    </a>
  );
}
