function escapeXml(value: string) {
  return value.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&apos;" })[character] ?? character);
}

export function QuizWatermark({ studentCode }: { studentCode: string }) {
  const text = escapeXml(studentCode || "Student");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="150"><text x="0" y="75" transform="rotate(-25 0 75)" fill="#64748b" fill-opacity="0.07" font-family="Arial,sans-serif" font-size="14" font-weight="600">${text}</text></svg>`;
  return <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-hidden" style={{ backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, backgroundRepeat: "repeat" }}/>;
}
