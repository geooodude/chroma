import type { Specimen } from '../data/journey'

type SpecimenCardProps = {
  specimen: Specimen
}

export function SpecimenCard({ specimen }: SpecimenCardProps) {
  return (
    <article className="specimen" id={specimen.id} tabIndex={0}>
      <p className="sid">
        {specimen.id} · {specimen.year}
      </p>
      <h3>{specimen.name}</h3>
      <p>{specimen.copy}</p>
      <p className="slots">
        {specimen.slots.map((slot) => (
          <span key={slot}>{slot}</span>
        ))}
      </p>
    </article>
  )
}