"use client";

import { useEffect, useState } from "react";
import { sections, site } from "@/content/site";
import Logo from "./Logo";
import Theme from "./Theme";

export default function Header() {
  const [tone, setTone] = useState("blue");
  const [active, setActive] = useState("home");

  useEffect(() => {
    const under = () => {
      const y = 79; // just below the bar
      for (const el of document.querySelectorAll<HTMLElement>("[data-tone]")) {
        const r = el.getBoundingClientRect();
        if (r.top <= y && r.bottom > y) {
          setTone(el.dataset.tone!);
          setActive(el.closest("section[id]")?.id ?? "projects");
        }
      }
    };
    under();
    addEventListener("scroll", under, { passive: true });
    addEventListener("resize", under);
    return () => {
      removeEventListener("scroll", under);
      removeEventListener("resize", under);
    };
  }, []);

  return (
    <header className="bar" data-paint={tone}>
      <a href="#home" className="brand">
        <Logo />
        <span>{site.name}</span>
      </a>
      <nav aria-label="Sections">
        {sections.map((s) => (
          <a key={s.id} href={`#${s.id}`} aria-current={active === s.id ? "true" : undefined}>
            {s.label}
          </a>
        ))}
        <Theme />
      </nav>
    </header>
  );
}
