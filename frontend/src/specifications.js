// Características visibles de una publicación: solo icono + valor.
// Si en Strapi no se cargaron "Datos principales con icono", se generan desde los campos básicos.
const number = (value) => Number(value).toLocaleString('es-GT')

export function getSpecifications(property) {
  if (property.specifications?.length) {
    return property.specifications
      .filter((specification) => specification?.value)
      .map((specification) => ({
        id: specification.id,
        value: specification.value,
        icon: specification.icon || 'solar:info-circle-outline',
      }))
  }
  return [
    property.area > 0 && { value: `${number(property.area)} m2`, icon: 'solar:ruler-cross-pen-outline' },
    property.year > 0 && { value: `Modelo ${property.year}`, icon: 'solar:calendar-outline' },
    property.mileage > 0 && { value: `${number(property.mileage)} km`, icon: 'solar:speedometer-low-outline' },
    property.condition && { value: property.condition, icon: 'solar:shield-check-outline' },
    property.bedrooms > 0 && { value: `${property.bedrooms} habitaciones`, icon: 'solar:bed-outline' },
    property.bathrooms > 0 && { value: `${property.bathrooms} baños`, icon: 'solar:bath-outline' },
    property.parkingSpaces > 0 && { value: `${property.parkingSpaces} estacionamientos`, icon: 'solar:garage-outline' },
  ].filter(Boolean)
}
