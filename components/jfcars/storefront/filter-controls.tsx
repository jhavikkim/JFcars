import Image from 'next/image';
import { type ReactNode, useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export function FilterSection({
  title,
  activeCount,
  defaultOpen = false,
  children,
}: {
  title: string;
  activeCount: number;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();
  return (
    <section className={`filter-section${open ? ' open' : ''}`}>
      <button
        type="button"
        className="filter-section-title"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-controls={contentId}
      >
        <span>{title}</span>
        <span>
          {activeCount > 0 && <b>{activeCount}</b>}
          <ChevronDown className={open ? 'open' : ''} />
        </span>
      </button>
      <div className="filter-section-content" id={contentId} hidden={!open}>
        {children}
      </div>
    </section>
  );
}
export function Filter({
  title,
  value,
  set,
  values,
  labels,
  defaultOpen = false,
  active,
  summary,
  children,
}: {
  title: string;
  value: string;
  set: (v: string) => void;
  values: string[];
  labels: string[];
  defaultOpen?: boolean;
  active?: boolean;
  summary?: string;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const optionsId = useId();
  const selectedIndex = values.indexOf(value);
  const selectedLabel = selectedIndex >= 0 ? labels[selectedIndex] : value;
  const hasActiveValue = active ?? value !== 'Any';
  return (
    <div className={`filter-group${hasActiveValue ? ' active' : ''}`}>
      <button
        type="button"
        className="filter-title"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={optionsId}
      >
        <span className="filter-title-copy">
          <span>{title}</span>
          {!open && hasActiveValue && <small>{summary || selectedLabel}</small>}
        </span>
        <ChevronDown className={open ? 'open' : ''} />
      </button>
      <div className="filter-options" id={optionsId} hidden={!open}>
        <div className="pills">
          {values.map((v, i) => (
            <button
              type="button"
              key={v}
              className={value === v ? 'active' : ''}
              onClick={() => set(v)}
              aria-pressed={value === v}
            >
              {labels[i]}
            </button>
          ))}
        </div>
        {children}
      </div>
    </div>
  );
}
export function BrandLogo({ name, slug }: { name: string; slug: string }) {
  const [failed, setFailed] = useState(name === 'Mercedes');
  return failed ? (
    <span className="brand-fallback" aria-hidden="true">
      {name === 'Mercedes' ? 'MB' : name.slice(0, 2).toUpperCase()}
    </span>
  ) : (
    <Image
      src={`https://cdn.simpleicons.org/${slug}/142b3a`}
      alt=""
      width={72}
      height={48}
      unoptimized
      onError={() => setFailed(true)}
    />
  );
}
