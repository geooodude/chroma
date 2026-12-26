export function WireframeOrganism() {
  return (
    <svg
      className="wireframe"
      viewBox="0 0 800 800"
      aria-hidden="true"
      focusable="false"
    >
      <g fill="none" stroke="#9aa3ad" strokeWidth="1.1" opacity="0.7">
        <ellipse cx="400" cy="410" rx="210" ry="250" />
        <ellipse cx="400" cy="410" rx="150" ry="190" />
        <ellipse cx="400" cy="410" rx="90" ry="120" />
        <path d="M190 410c40-160 120-250 210-250s170 90 210 250c-40 160-120 250-210 250S230 570 190 410Z" />
        <path d="M250 300c50 20 90 18 150-10 60 28 100 30 150 8" />
        <path d="M230 500c70-30 120-24 170 8 55-34 110-38 175-6" />
        <path d="M400 160v500" />
        <path d="M190 410h420" />
        <path d="M250 250c80 40 220 40 300 0" />
        <path d="M250 570c80-40 220-40 300 0" />
      </g>
    </svg>
  )
}
