import { CAMELIA_POSES } from './imagenesCamelia';

/**
 * Pasos explicativos del Manual de Reporte de Bug o Error del Mapa 3D
 * Guiados interactivamente por Camelia para orientar al usuario en el envío de incidencias técnicas.
 */
export const PASOS_GUIA_REPORTE = [
  {
    id: 'bienvenida_reporte',
    titulo: '1. Reporte de Incidencias Técnicas',
    texto: '¡Hola! Soy Camelia. Si durante tu recorrido 3D encuentras un salón con nombre incorrecto, un camino bloqueado o una falla gráfica, esta ventana te conecta directamente con el equipo de soporte técnico para solucionarlo.',
    imagen: CAMELIA_POSES.BIENVENIDA,
    elementoFocus: 'cabecera'
  },
  {
    id: 'tipo_error',
    titulo: '2. Selección del Tipo de Error',
    texto: 'Primero selecciona la categoría que mejor describa la falla en el menú desplegable: "Punto mal ubicado / POI erróneo", "Camino o ruta bloqueada", "Nombre de lugar incorrecto", "Error visual o gráfico 3D", "Lentitud o congelamiento" u "Otro problema". Esto agiliza la asignación técnica.',
    imagen: CAMELIA_POSES.DOCUMENTO,
    elementoFocus: 'tipo'
  },
  {
    id: 'lugar_afectado',
    titulo: '3. Lugar o Bloque Afectado',
    texto: 'Si tenías un salón o edificio seleccionado en el mapa antes de abrir esta ventana, su nombre se llenará automáticamente. De lo contrario, puedes escribir el sitio exacto (ej: "Bloque E - Piso 2" o "Sendero hacia Cafetería").',
    imagen: CAMELIA_POSES.NAVEGACION,
    elementoFocus: 'lugar'
  },
  {
    id: 'descripcion_detallada',
    titulo: '4. Descripción Detallada',
    texto: 'Este campo es obligatorio: explica con tus palabras qué sucede (por ejemplo: "la flecha de avance atraviesa una pared" o "el laboratorio de física aparece en el bloque equivocado"). Un reporte detallado nos ayuda a corregirlo en tiempo récord.',
    imagen: CAMELIA_POSES.EDICION,
    elementoFocus: 'descripcion'
  },
  {
    id: 'enviar_reporte',
    titulo: '5. Envío y Notificación al Equipo',
    texto: 'Al presionar "Enviar Reporte", tu notificación se enviará al equipo de desarrollo con la fecha y tu usuario asociado. Te notificaremos cuando la corrección sea implementada. ¡Gracias por colaborar con UniMap 3D!',
    imagen: CAMELIA_POSES.FINALIZAR,
    elementoFocus: 'enviar',
    textoBotonFinalizar: '¡Entendido, Gracias!'
  }
];

export default PASOS_GUIA_REPORTE;
