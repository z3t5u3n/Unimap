import { CAMELIA_POSES } from './imagenesCamelia';

/**
 * Pasos explicativos del Manual de Configuración del Campus 3D
 * Dirigidos por Camelia en estilo interactivo, explicando cada una de las ventanas y pestañas del panel.
 */
export const PASOS_GUIA_CONFIGURACION = [
  {
    id: 'presets',
    titulo: '1. Presets de Rendimiento y Horas del Día',
    texto: 'En la parte superior encuentras perfiles rápidos listos para usar con un solo clic. El "Modo 60 FPS" optimiza el rendimiento para celulares y portátiles. "Equilibrado PBR" ofrece la calibración estándar del campus. "Ultra Fotorrealista" activa oclusión ambiental y bloom para equipos potentes. Y los presets de horas ("Mediodía Radiante", "Atardecer Dorado", "Noche / Crepúsculo") cambian la iluminación y el cielo al instante.',
    imagen: CAMELIA_POSES.BIENVENIDA,
    elementoFocus: 'presets',
    tab: 'iluminacion'
  },
  {
    id: 'iluminacion',
    titulo: '2. Ventana de Iluminación',
    texto: 'Esta ventana te permite calibrar la luz del entorno en vivo: puedes regular la intensidad de la "Luz Solar Directa", elegir la calidez o color del sol (cálido, neutro, dorado o azul crepuscular), calibrar la "Luz Hemisférica" (rebote del cielo) y la "Luz Ambiental" de relleno, además de controlar la "Exposición General" con el mapa tonal ACES Filmic.',
    imagen: CAMELIA_POSES.DOCUMENTO,
    elementoFocus: 'iluminacion',
    tab: 'iluminacion'
  },
  {
    id: 'sombras',
    titulo: '3. Ventana de Sombras',
    texto: 'Aquí controlas las sombras proyectadas en tiempo real por los edificios y árboles. Puedes activar o desactivar las sombras físicas, seleccionar la resolución del mapa de sombras (1024 para velocidad, 2048 para nitidez HD recomendada, o 4096 para calidad 4K) y habilitar el "Filtrado Suave (PCF Soft Shadow)" para bordes de sombra naturales y difuminados en el suelo.',
    imagen: CAMELIA_POSES.EDICION,
    elementoFocus: 'sombras',
    tab: 'sombras'
  },
  {
    id: 'cielo_niebla',
    titulo: '4. Ventana de Cielo y Niebla',
    texto: 'Personaliza la atmósfera del campus: la "Turbidez Atmosférica" simula calima o partículas en el aire, la "Dispersión Rayleigh" intensifica el tono azul del cielo, la "Niebla de Profundidad" genera una sensación realista de lejanía en el horizonte, y el control de vegetación te permite decidir cuántos árboles se renderizan (desde 0 para máxima fluidez hasta todos los del campus).',
    imagen: CAMELIA_POSES.MAPA_VISTA,
    elementoFocus: 'atmosfera',
    tab: 'atmosfera'
  },
  {
    id: 'efectos_pbr',
    titulo: '5. Ventana de Efectos PBR',
    texto: 'Esta ventana contiene efectos visuales avanzados pensados para tarjetas gráficas dedicadas. Puedes activar el pipeline Ultra, que incluye "Oclusión Ambiental (GTAO)" para sombras de contacto profundas en rincones y zócalos de muros, y "Resplandor HDR (UnrealBloom)" para dar un brillo cinematográfico a los reflejos y a las líneas de ruta 3D.',
    imagen: CAMELIA_POSES.ESTADISTICAS,
    elementoFocus: 'efectos',
    tab: 'efectos'
  },
  {
    id: 'camara_navegacion',
    titulo: '6. Ventana de Cámara y Navegación',
    texto: 'Adapta la navegación a tu gusto: elige entre "Control Natural" (intuitivo) o "Control Invertido" (estilo simulador), invierte de forma independiente los ejes Vertical (Y) u Horizontal (X), calibra la velocidad de avance en recorridos automáticos, la sensibilidad de giro en 360° y el campo de visión (FOV). También puedes alternar la visibilidad de la flecha 3D de paso manual y la red de nodos POI.',
    imagen: CAMELIA_POSES.NAVEGACION,
    elementoFocus: 'camara',
    tab: 'camara'
  },
  {
    id: 'guardar_restablecer',
    titulo: '7. Restablecer y Aplicar Cambios',
    texto: '¡Todo listo! Cada ajuste que cambies se refleja al instante en el visor 3D en vivo. Si en cualquier momento deseas volver a la configuración original de fábrica del campus, usa el botón "Restablecer Predeterminados". Al presionar "Listo", tu configuración se mantendrá activa mientras exploras el campus.',
    imagen: CAMELIA_POSES.FINALIZAR,
    elementoFocus: 'footer',
    tab: 'iluminacion',
    textoBotonFinalizar: '¡Entendido, Listo!'
  }
];

export default PASOS_GUIA_CONFIGURACION;
