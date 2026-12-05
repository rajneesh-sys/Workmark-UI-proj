import { ArrowUpRight, CircleCheck } from "lucide-react";

interface PlaceholderPageProps {
  eyebrow: string;
  title: string;
  description: string;
}

export function PlaceholderPage({
  eyebrow,
  title,
  description,
}: PlaceholderPageProps) {
  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </div>
      <div className="foundation-card">
        <div className="foundation-card__icon">
          <CircleCheck size={19} aria-hidden="true" />
        </div>
        <div className="foundation-card__copy">
          <h2>Foundation ready</h2>
          <p>
            Routing, access boundaries, and shared application structure are in
            place. Features will be connected only to verified backend APIs.
          </p>
        </div>
        <ArrowUpRight
          className="foundation-card__arrow"
          size={18}
          aria-hidden="true"
        />
      </div>
    </section>
  );
}
