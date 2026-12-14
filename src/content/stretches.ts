import abrirManos from './stretches/abrir-manos.svg?url'
import estirarDedos from './stretches/estirar-dedos.svg?url'
import flexionarMunecas from './stretches/flexionar-munecas.svg?url'
import relajarManos from './stretches/relajar-manos.svg?url'
import rotarMunecas from './stretches/rotar-munecas.svg?url'

export type Stretch = {
  id: string
  title: string
  steps: string[]
  seconds: number
  image: string
}

export const STRETCHES: Stretch[] = [
  {
    id: 'abrir-manos',
    title: 'Abrir y cerrar las manos',
    steps: [
      'Siéntate con la espalda recta y los hombros relajados.',
      'Abre las manos y separa los dedos durante dos segundos.',
      'Cierra los puños con suavidad y repite el movimiento.',
    ],
    seconds: 35,
    image: abrirManos,
  },
  {
    id: 'flexionar-munecas',
    title: 'Flexionar las muñecas',
    steps: [
      'Apoya los antebrazos sobre la mesa con las palmas hacia abajo.',
      'Sube y baja las manos despacio, sin forzar la muñeca.',
      'Haz el movimiento con calma y respira de forma regular.',
    ],
    seconds: 35,
    image: flexionarMunecas,
  },
  {
    id: 'estirar-dedos',
    title: 'Estirar los dedos',
    steps: [
      'Extiende una mano frente a ti con la palma abierta.',
      'Con la otra mano, lleva los dedos hacia atrás sin apuro.',
      'Mantén el estiramiento y luego cambia de mano.',
    ],
    seconds: 30,
    image: estirarDedos,
  },
  {
    id: 'rotar-munecas',
    title: 'Rotar las muñecas',
    steps: [
      'Apoya los codos cerca del cuerpo y relaja las manos.',
      'Dibuja círculos lentos con las muñecas hacia un lado.',
      'Cambia el sentido y deja que los dedos se suelten.',
    ],
    seconds: 30,
    image: rotarMunecas,
  },
  {
    id: 'relajar-manos',
    title: 'Relajar manos y dedos',
    steps: [
      'Sacude las manos con suavidad junto al cuerpo.',
      'Abre y cierra los dedos como si soltaras arena.',
      'Termina con una respiración lenta y los hombros bajos.',
    ],
    seconds: 40,
    image: relajarManos,
  },
]
