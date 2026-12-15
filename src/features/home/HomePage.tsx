import { useNavigate } from 'react-router-dom'
import { useAppData } from '../../data/AppDataContext'
import type { SessionLog } from '../../data/db'
import { localDay } from '../../domain/progress'

const SESSION_END_MESSAGE = 'Por hoy es suficiente. Volver mañana ayuda a fijar lo aprendido.'

function completedSessionToday(sessions: SessionLog[]): boolean {
  const today = localDay(new Date().toISOString())
  return sessions.some((session) => session.completed && localDay(session.at) === today)
}

export function HomePage() {
  const navigate = useNavigate()
  const { sessions } = useAppData()
  const completedToday = completedSessionToday(sessions)

  return (
    <section className="home" aria-labelledby="home-title">
      <h1 id="home-title" className="home__title">
        Escribe con confianza, a tu ritmo
      </h1>
      <p className="home__lead">
        Sesiones diarias de unos 12 minutos, con ejercicios que se adaptan a cómo escribes.
      </p>
      <button
        type="button"
        className="button button--primary button--large"
        onClick={() => navigate('/sesion')}
      >
        {completedToday ? 'Practicar otra vez' : 'Empezar sesión de hoy'}
      </button>
      {completedToday && <p className="home__note">{SESSION_END_MESSAGE}</p>}
    </section>
  )
}
