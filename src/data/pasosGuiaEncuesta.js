import { CAMELIA_POSES } from './imagenesCamelia';

/**
 * Pasos explicativos del Manual de la Encuesta de Satisfacción
 * Guiados interactivamente por Camelia para orientar al usuario en la evaluación de UniMap 3D.
 */
export const PASOS_GUIA_ENCUESTA = [
  {
    id: 'bienvenida_encuesta',
    titulo: '1. Tu Opinión Construye UniMap',
    texto: '¡Hola! Soy Camelia. La Encuesta de Satisfacción es un canal oficial y confidencial para que estudiantes, docentes y visitantes califiquen su experiencia en el campus 3D. Tus respuestas llegan directamente al equipo para seguir optimizando la plataforma.',
    imagen: CAMELIA_POSES.BIENVENIDA,
    elementoFocus: 'encabezado'
  },
  {
    id: 'preguntas_estrellas',
    titulo: '2. Calificación con Estrellas (1 a 5 ★)',
    texto: 'Aquí evalúas 3 aspectos esenciales: 1) Calificación General de UniMap, 2) Facilidad para encontrar salones y bloques, y 3) Calidad visual y fluidez gráfica del mapa 3D. Puedes hacer clic o tocar de 1 a 5 estrellas según tu experiencia.',
    imagen: CAMELIA_POSES.ESTADISTICAS,
    elementoFocus: 'estrellas'
  },
  {
    id: 'comentarios_sugerencias',
    titulo: '3. Comentarios y Sugerencias',
    texto: '¿Tienes ideas para mejorar el campus virtual? En este campo opcional puedes sugerir nuevas funciones como fotos reales de salones, rutas peatonales específicas, más detalles en cafeterías o cualquier mejora que facilite tu vida universitaria.',
    imagen: CAMELIA_POSES.EDICION,
    elementoFocus: 'comentarios'
  },
  {
    id: 'enviar_valoracion',
    titulo: '4. Enviar tu Calificación',
    texto: '¡Todo listo! Al presionar "Enviar Calificación", tu evaluación se registra de inmediato en la base de datos. Si en algún momento ya respondiste o no hay encuestas activas, la ventana te informará amablemente. ¡Muchas gracias por tu apoyo!',
    imagen: CAMELIA_POSES.FINALIZAR,
    elementoFocus: 'enviar',
    textoBotonFinalizar: '¡Entendido, Listo!'
  }
];

export default PASOS_GUIA_ENCUESTA;
