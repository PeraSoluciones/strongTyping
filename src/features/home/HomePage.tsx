import { useNavigate } from 'react-router-dom'

export function HomePage() {
  const navigate = useNavigate()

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
        Empezar sesión de hoy
      </button>
    </section>
  )
}
