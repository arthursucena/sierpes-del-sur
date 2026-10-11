import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import '../styles/about.css';

const milestones = [
  {
    year: '2004',
    title: 'Los primeros encuentros',
    description:
      'Alrededor de 2004 se registran los primeros eventos y encuentros vinculados a la comunidad rolera que daría forma a Sierpes del Sur.',
  },
  {
    year: '2007',
    title: 'Una comunidad conectada',
    description:
      'El foro de Sierpes del Sur se convierte en un espacio para compartir experiencias y organizar partidas.',
  },
  {
    year: '2008',
    title: 'Las mesas se multiplican',
    description:
      'Las jornadas reúnen jugadores alrededor de distintas mesas, fortaleciendo los vínculos de la comunidad.',
  },
  {
    year: '2010',
    title: 'Nace Rosario Juega Rol',
    description:
      'El encuentro comienza a construir su propia historia como espacio de reunión para los aficionados al rol.',
  },
  {
    year: '2011',
    title: 'El club toma forma',
    description:
      'Según testimonios de sus organizadores, el grupo avanza hacia una estructura formal como club.',
  },
  {
    year: '2025',
    title: 'Una historia que continúa',
    description:
      'Rosario Juega Rol reúne nuevamente a la comunidad en una edición que recibe cobertura de la prensa local.',
  },
];

export function AboutPage() {
  const timelineRef = useRef<HTMLOListElement>(null);
  const [timelineEnhanced, setTimelineEnhanced] = useState(false);

  useEffect(() => {
    const timeline = timelineRef.current;

    if (!timeline || !('IntersectionObserver' in window)) {
      return;
    }

    const items = Array.from(
      timeline.querySelectorAll<HTMLElement>('.about-milestone'),
    );

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      {
        threshold: 0.12,
        rootMargin: '0px 0px -30px 0px',
      },
    );

    items.forEach((item) => observer.observe(item));
    setTimelineEnhanced(true);

    return () => observer.disconnect();
  }, []);

  return (
    <main className="about-page">
      <section className="about-hero" aria-labelledby="about-title">
        <div className="about-container">
          <p className="about-eyebrow">SIERPES DEL SUR · ROSARIO</p>

          <h1 id="about-title">
            Hay historias que se cuentan.
            <em> Otras se viven juntos.</em>
          </h1>

          <p className="about-lead">
            Una comunidad construida alrededor de la imaginación,
            los encuentros y las historias compartidas.
          </p>

          <a href="#nuestra-historia" className="about-scroll">
            Descubrí nuestra historia <span aria-hidden="true">↓</span>
          </a>
        </div>
      </section>

      <section
        id="nuestra-historia"
        className="about-introduction"
        aria-labelledby="about-introduction-title"
      >
        <div className="about-container about-introduction-grid">
          <div>
            <p className="about-eyebrow">NUESTRA HISTORIA</p>
            <h2 id="about-introduction-title">
              Todo comenzó <em>con una mesa.</em>
            </h2>
          </div>

          <div className="about-introduction-copy">
            <p>
              Antes de los grandes encuentros, las jornadas y los eventos,
              hubo personas que compartían una misma pasión: los juegos de rol.
            </p>
            <p>
              A lo largo de los años, esa comunidad fue creciendo y
              construyendo espacios para encontrarse, jugar y crear
              nuevas historias.
            </p>
          </div>
        </div>
      </section>

      <section className="about-history" aria-labelledby="about-history-title">
        <div className="about-container">
          <header className="about-history-heading">
            <p className="about-eyebrow">NUESTRO RECORRIDO</p>
            <h2 id="about-history-title">
              Una historia que <em>seguimos escribiendo.</em>
            </h2>
          </header>

          <ol
            ref={timelineRef}
            className={`about-timeline${timelineEnhanced ? " is-enhanced" : ""}`}
          >
            {milestones.map((milestone) => (
              <li className="about-milestone" key={milestone.year}>
                <div className="about-milestone-year">
                  <span>{milestone.year}</span>
                </div>

                <div className="about-milestone-content">
                  <h3>{milestone.title}</h3>
                  <p>{milestone.description}</p>
                </div>
              </li>
            ))}
          </ol>

          <p className="about-history-note">
            Cronología basada en registros públicos y testimonios
            históricos. Algunas fechas son aproximadas y están
            pendientes de confirmación por parte del club.
          </p>
        </div>
      </section>

      <section className="about-community" aria-labelledby="about-community-title">
        <div className="about-container">
          <p className="about-eyebrow">NUESTRA COMUNIDAD</p>
          <h2 id="about-community-title">
            Lo importante nunca fueron solamente los dados.
            <em> Siempre fueron las personas.</em>
          </h2>

          <p>
            Cada mesa reúne distintas voces, ideas y maneras de imaginar.
            Y cada encuentro suma una nueva página a nuestra historia.
          </p>
        </div>
      </section>

      <section className="about-ending" aria-labelledby="about-ending-title">
        <div className="about-container">
          <p className="about-eyebrow">EL PRÓXIMO CAPÍTULO</p>
          <h2 id="about-ending-title">
            La próxima historia <em>también puede ser la tuya.</em>
          </h2>

          <Link to="/eventos" className="about-action">
            Descubrí nuestros encuentros
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
