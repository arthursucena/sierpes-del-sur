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
    title: 'Foro de Sierpes del Sur',
    description:
      'El foro de Sierpes del Sur se convierte en un espacio para compartir experiencias y organizar partidas.',
  },
  {
    year: '2008',
    title: 'Jornadas de rol',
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
      'El grupo avanza hacia una estructura formal como club.',
  },
  {
    year: '2025',
    title: 'Rosario Juega Rol 2025',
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

          <h1 id="about-title">
            Sierpes del Sur.
            <em> Un club de rol en Rosario.</em>
          </h1>

          <p className="about-lead">
            Nos reunimos para jugar, organizar partidas
            y compartir los juegos de rol.
          </p>

          <a href="#nuestra-historia" className="about-scroll">
            Historia del club
          </a>
        </div>
      </section>

      <section id="nuestra-historia" className="about-history" aria-labelledby="about-history-title">
        <div className="about-container">
          <header className="about-history-heading">
            <h2 id="about-history-title">
              Historia del club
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

        </div>
      </section>

      <section className="about-ending" aria-labelledby="about-ending-title">
        <div className="about-container">
          <h2 id="about-ending-title">
            Encuentros del club
          </h2>

          <Link to="/eventos" className="about-action">
            Ver eventos
          </Link>
        </div>
      </section>
    </main>
  );
}
