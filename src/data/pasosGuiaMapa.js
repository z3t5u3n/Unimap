import { CAMELIA_POSES } from './imagenesCamelia';

/**
 * Pasos pedagógicos e interactivos de la Guía Virtual del Campus 3D (Mapa)
 * Dirigidos por Camelia en estilo Novela Visual / RPG, con demostración gráfica en tiempo real.
 * Estructura completa y detallada ("manual largo") cubriendo todas las funciones del visor.
 */
export const PASOS_GUIA_MAPA = [
  {
    id: 'navegacion_manual',
    titulo: '1. Exploración en 360° y Flechas en el Suelo',
    texto: '¡Te doy la bienvenida al campus 3D! Puedes mover la vista libremente arrastrando con el ratón o deslizando en tu pantalla para mirar en 360°. Para avanzar paso a paso de forma manual, simplemente haz clic o toca las flechas 3D animadas que verás sobre el suelo en cada sendero. ¡Observa cómo avanzamos hacia la flecha del frente (POIs.4476)!',
    imagen: CAMELIA_POSES.BIENVENIDA,
    elementoFocus: 'panoramico',
    tipoDemo: 'flecha_manual'
  },
  {
    id: 'menu_edificios',
    titulo: '2. Accesos Rápidos en el Menú Inferior',
    texto: 'En la parte inferior tienes una barra con los edificios más visitados (como Cafetería Nueva, Bloques A-B-C, Coliseo, Gimnasio y Canchas). ¡He seleccionado Cafetería Nueva por ti! El sistema calcula y dibuja en 3D el sendero más rápido esquivando muros, y la cámara inicia el viaje automáticamente.',
    imagen: CAMELIA_POSES.EDIFICIOS,
    elementoFocus: 'edificios',
    tipoDemo: 'cafeteria'
  },
  {
    id: 'control_pausa',
    titulo: '3. Control de Recorrido: Botón Pausar y Reanudar',
    texto: 'Durante cualquier viaje verás los controles en el panel superior. El botón "Pausar" congela el avance de la cámara para que puedas rotar libremente en 360° y observar tu entorno con calma. ¡Mira cómo pausamos el recorrido para contemplar el campus! Al presionar "Reanudar", continuarás tu viaje hacia el destino.',
    imagen: CAMELIA_POSES.RECORRIDO,
    elementoFocus: 'recorrido',
    tipoDemo: 'control_pausa'
  },
  {
    id: 'control_detener',
    titulo: '4. Control de Recorrido: Botón Detener',
    texto: 'Si deseas parar el viaje por completo, presiona "Detener". ¡Observa! La cámara se frena en seco exactamente donde va en el sendero, sin reiniciar todo el camino desde la entrada. Si vuelves a presionar Cafetería Nueva en el menú inferior, ¡la ruta continuará desde este mismo punto donde quedaste!',
    imagen: CAMELIA_POSES.RECORRIDO,
    elementoFocus: 'recorrido',
    tipoDemo: 'control_detener'
  },
  {
    id: 'control_llegar_ya',
    titulo: '5. Control de Recorrido: Botón Llegar Ya',
    texto: '¿Tienes prisa por llegar a clase o a un evento? El botón "Llegar Ya" te teletransporta de inmediato a la puerta de tu destino, saltándose toda la caminata a pie. ¡Observa cómo nos teletransportamos al instante frente a la Cafetería Nueva con el cartel de éxito!',
    imagen: CAMELIA_POSES.RECORRIDO,
    elementoFocus: 'recorrido',
    tipoDemo: 'control_llegar_ya'
  },
  {
    id: 'buscador_filtros',
    titulo: '6. Buscador Inteligente y Filtros (-A, -B, p1)',
    texto: 'En la barra superior puedes buscar cualquier aula, dependencia o laboratorio. ¡He escrito "-A" en el buscador para ti! Observa cómo se despliega la lista con todos los salones del Bloque A. ¡Tip Pro! También puedes escribir "p1" o "p2" para filtrar salones por pisos en segundos.',
    imagen: CAMELIA_POSES.BUSCADOR,
    elementoFocus: 'buscador',
    tipoDemo: 'buscador_filtros'
  },
  {
    id: 'puntos_inicio',
    titulo: '7. Selector de Puntos de Partida',
    texto: 'Con el botón superior izquierdo puedes cambiar tu punto de partida (Entrada Principal, Plazoleta Central, etc.) para comenzar a explorar el campus desde distintas zonas sin tener que caminar siempre desde la entrada.',
    imagen: CAMELIA_POSES.BIENVENIDA,
    elementoFocus: 'inicio',
    tipoDemo: 'puntos_inicio'
  },
  {
    id: 'finalizar_ir_manual',
    titulo: '8. ¡Listo para Explorar! • Ir al Manual',
    texto: '¡Felicidades! Has completado los dos manuales obligatorios de UniMap (Perfil/Datos y Mapa 3D). Haz clic en "Ir al Manual" para abrir las opciones de manuales y repasar cualquiera de ellos cuando lo necesites. ¡Disfruta explorando el ITFIP!',
    imagen: CAMELIA_POSES.FINALIZAR,
    elementoFocus: null,
    tipoDemo: 'finalizar',
    textoBotonFinalizar: 'Ir al Manual 📚'
  }
];

export default PASOS_GUIA_MAPA;
