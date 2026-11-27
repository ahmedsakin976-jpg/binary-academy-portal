import { useEffect, useState } from "react";

type Zone = "overview" | "money" | "students" | "academics";
const zones: { id: Zone; label: string }[] = [
  { id: "overview", label: "Overview" }, { id: "money", label: "Money" }, { id: "students", label: "Students" }, { id: "academics", label: "Academics" },
];

function validZone(value: string): value is Zone {
  return zones.some(zone => zone.id === value);
}

export function ZoneNavigation({ onNavigate }: { onNavigate: (zone: Zone) => void }) {
  const [active, setActive] = useState<Zone>(() => {
    const value = window.location.hash.slice(1);
    return validZone(value) ? value : "overview";
  });
  useEffect(() => {
    const value = window.location.hash.slice(1);
    if (validZone(value)) requestAnimationFrame(() => document.getElementById(value)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }));
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      const zone = visible[0]?.target.id;
      if (zone && validZone(zone)) setActive(zone);
    }, { rootMargin: "-18% 0px -68% 0px", threshold: 0 });
    zones.forEach(zone => {
      const section = document.getElementById(zone.id);
      if (section) observer.observe(section);
    });
    return () => observer.disconnect();
  }, []);
  return <nav aria-label="Dashboard zones" className="dash-zone-nav">
    {zones.map(zone => <a key={zone.id} href={`#${zone.id}`} aria-current={active === zone.id ? "location" : undefined} onClick={event => { event.preventDefault(); window.history.pushState(window.history.state, "", `${window.location.pathname}${window.location.search}#${zone.id}`); document.getElementById(zone.id)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); setActive(zone.id); onNavigate(zone.id); }}>{zone.label}</a>)}
  </nav>;
}
