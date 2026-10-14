import { Link } from 'react-router-dom';
const questions = [
  [
    '¿Necesito saber jugar?',
    'Buscá una mesa que indique “Principiantes: Bienvenidos”. Cada propuesta tiene su propio sistema y nivel de experiencia recomendado.',
  ],
  [
    '¿Cómo consigo un lugar?',
    'Ingresá con tu cuenta vinculada al club y solicitá una reserva. Podés seguir el estado en tu perfil: pendiente, confirmada o en lista de espera. La solicitud no garantiza un lugar hasta que se confirme.',
  ],
  [
    '¿Dónde y cuándo se juega?',
    'Cada mesa publica su día, horario y director de juego. Revisá también el lugar indicado. Los eventos tienen su propia fecha y ubicación.',
  ],
  [
    '¿Qué tengo que llevar y cuánto cuesta?',
    'Consultá esas condiciones con la organización o el director de la mesa antes de asistir. No todas las propuestas requieren el mismo material ni tienen las mismas condiciones.',
  ],
];
export function FirstGameGuide() {
  return (
    <section className="club-guide" aria-labelledby="club-guide-title">
      <div>
        <p className="club-label">ANTES DE TU PRIMERA PARTIDA</p>
        <h2 id="club-guide-title">
          No hace falta
          <br />
          tener una historia
          <br />
          <em>para empezar.</em>
        </h2>
        <p>Primero elegí una propuesta. Después revisá los detalles y pedí tu lugar.</p>
        <Link viewTransition className="club-primary" to="/mesas">
          Encontrar mi primera mesa
        </Link>
      </div>
      <div className="club-guide__questions">
        {questions.map(([question, answer]) => (
          <details key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
