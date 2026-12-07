import {
  galleryItemLimit,
  normalizeGalleryRecords,
  type GalleryStatus,
} from '@/lib/storefront-content';
import type { GalleryItem } from '@/lib/marketplace/types';

export const coreGalleryItems: GalleryItem[] = [
  {
    id: 'shipment-loading',
    image: '/jfcars-gallery-loading.webp',
    captions: {
      en: 'Vehicles secured for shipment',
      fr: 'Véhicules sécurisés pour l’expédition',
      es: 'Vehículos asegurados para el envío',
      pt: 'Veículos preparados em segurança para expedição',
    },
    comments: {
      en: 'Vehicles are checked, photographed and lined up before container loading. The team posts a new note when loading is complete.',
      fr: 'Les véhicules sont contrôlés, photographiés et alignés avant le chargement du conteneur. L’équipe publie une nouvelle note une fois le chargement terminé.',
      es: 'Los vehículos se revisan, fotografían y preparan antes de cargarlos en el contenedor. El equipo publica una nueva nota al terminar la carga.',
      pt: 'Os veículos são verificados, fotografados e alinhados antes do carregamento no contentor. A equipa publica uma nova atualização quando o carregamento termina.',
    },
    status: 'ready_to_load',
    date: '',
    location: 'Europe',
    reference: 'JF-LOAD',
  },
  {
    id: 'shipment-unloading',
    image: '/jfcars-gallery-unloading.webp',
    captions: {
      en: 'Careful unloading on arrival',
      fr: 'Déchargement soigné à l’arrivée',
      es: 'Descarga cuidadosa a la llegada',
      pt: 'Descarga cuidadosa à chegada',
    },
    comments: {
      en: 'Arrival photos document unloading and the handover to our regional operations team.',
      fr: 'Les photos d’arrivée documentent le déchargement et la remise à notre équipe régionale.',
      es: 'Las fotos de llegada documentan la descarga y la entrega a nuestro equipo regional.',
      pt: 'As fotografias da chegada documentam a descarga e a entrega à nossa equipa regional de operações.',
    },
    status: 'arrived_unloaded',
    date: '',
    location: 'Pointe-Noire',
    reference: 'JF-ARRIVAL',
  },
  {
    id: 'shipment-on-the-road',
    image: '/jfcars-central-africa-hero.webp',
    captions: {
      en: 'Vehicle delivery underway',
      fr: 'Livraison du véhicule en cours',
      es: 'Entrega del vehículo en curso',
      pt: 'Entrega do veículo em curso',
    },
    comments: {
      en: 'This vehicle has left our yard. We will add the arrival photos here as soon as the local team receives it.',
      fr: 'Ce véhicule a quitté notre parc. Nous ajouterons ici les photos d’arrivée dès sa réception par l’équipe locale.',
      es: 'Este vehículo ya salió de nuestro depósito. Añadiremos aquí las fotos de llegada en cuanto lo reciba el equipo local.',
      pt: 'Este veículo já saiu do nosso parque. Adicionaremos aqui as fotografias da chegada assim que a equipa local o receber.',
    },
    status: 'in_transit',
    date: '',
    location: 'On the road',
    reference: 'JF-TRANSIT',
  },
  {
    id: 'local-parts-store',
    image: '/jfcars-gallery-parts-store.webp',
    captions: {
      en: 'Parts available in our local store',
      fr: 'Pièces disponibles dans notre magasin local',
      es: 'Repuestos disponibles en nuestra tienda local',
      pt: 'Peças disponíveis na nossa loja local',
    },
    comments: {
      en: 'Parts held locally are photographed with a short availability and condition note.',
      fr: 'Les pièces disponibles localement sont photographiées avec une courte note sur leur disponibilité et leur état.',
      es: 'Los repuestos disponibles localmente se fotografían con una breve nota sobre su disponibilidad y estado.',
      pt: 'As peças disponíveis localmente são fotografadas com uma breve nota sobre a disponibilidade e o estado.',
    },
    status: 'in_store',
    date: '',
    location: 'JFcars Store',
    reference: 'JF-STOCK',
  },
];
export const demoShipments: Array<{
  id: string;
  reference: string;
  status: GalleryStatus;
  location: string;
  departureDate?: string;
  eta?: string;
  captions: GalleryItem['captions'];
  comments: GalleryItem['comments'];
  images: string[];
}> = [
  {
    id: 'next-september',
    reference: 'JF-NEXT-0926',
    status: 'ready_to_load',
    location: 'Antwerp, Belgium',
    captions: {
      en: 'Next shipment being prepared',
      fr: 'Prochaine expédition en préparation',
      es: 'Próximo envío en preparación',
      pt: 'Próxima expedição em preparação',
    },
    comments: {
      en: 'Vehicles have passed the first inspection and are being photographed before loading.',
      fr: 'Les véhicules ont passé le premier contrôle et sont photographiés avant le chargement.',
      es: 'Los vehículos pasaron la primera inspección y se están fotografiando antes de la carga.',
      pt: 'Os veículos passaram a primeira inspeção e estão a ser fotografados antes do carregamento.',
    },
    images: [
      'https://images.unsplash.com/photo-1619767886558-efdc259cde1a?auto=format&fit=crop&w=1400&q=85',
      'https://images.unsplash.com/photo-1555215695-3004980ad54e?auto=format&fit=crop&w=1400&q=85',
      'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1400&q=85',
      'https://images.unsplash.com/photo-1494905998402-395d579af36f?auto=format&fit=crop&w=1400&q=85',
    ],
  },
  {
    id: 'ready-october',
    reference: 'JF-READY-1026',
    status: 'ready_to_ship',
    location: 'Port of Antwerp',
    departureDate: '2026-09-22',
    eta: '2026-10-18',
    captions: {
      en: 'Ready for the October sailing',
      fr: 'Prêt pour le départ d’octobre',
      es: 'Listo para la salida de octubre',
      pt: 'Pronto para a partida de outubro',
    },
    comments: {
      en: 'The vehicle set is complete, documented and waiting for its confirmed vessel.',
      fr: 'Le lot de véhicules est complet, documenté et attend son navire confirmé.',
      es: 'El lote de vehículos está completo, documentado y espera su buque confirmado.',
      pt: 'O lote de veículos está completo, documentado e aguarda o navio confirmado.',
    },
    images: [
      'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?auto=format&fit=crop&w=1400&q=85',
      'https://images.unsplash.com/photo-1503736334956-4c8f8e92946d?auto=format&fit=crop&w=1400&q=85',
      'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1400&q=85',
      'https://images.unsplash.com/photo-1609521263047-f8f205293f24?auto=format&fit=crop&w=1400&q=85',
    ],
  },
  {
    id: 'road-september',
    reference: 'JF-ROAD-0910',
    status: 'in_transit',
    location: 'Atlantic route · Pointe-Noire',
    departureDate: '2026-09-10',
    eta: '2026-10-02',
    captions: {
      en: 'September shipment on the road',
      fr: 'Expédition de septembre en route',
      es: 'Envío de septiembre en camino',
      pt: 'Expedição de setembro a caminho',
    },
    comments: {
      en: 'This shipment has departed. The next update will be posted after the port arrival check.',
      fr: 'Cette expédition est partie. La prochaine mise à jour sera publiée après le contrôle à l’arrivée au port.',
      es: 'Este envío ya salió. La próxima actualización se publicará después del control de llegada al puerto.',
      pt: 'Esta expedição já partiu. A próxima atualização será publicada após a verificação de chegada ao porto.',
    },
    images: [
      'https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?auto=format&fit=crop&w=1400&q=85',
      'https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=1400&q=85',
      'https://images.unsplash.com/photo-1560958089-b8a1929cea89?auto=format&fit=crop&w=1400&q=85',
      'https://images.unsplash.com/photo-1549924231-f129b911e442?auto=format&fit=crop&w=1400&q=85',
    ],
  },
  {
    id: 'next-suv-batch',
    reference: 'JF-NEXT-SUV-03',
    status: 'ready_to_load',
    location: 'Rotterdam, Netherlands',
    captions: {
      en: 'SUV batch awaiting inspection',
      fr: 'Lot de SUV en attente de contrôle',
      es: 'Lote de SUV pendiente de inspección',
      pt: 'Lote de SUV a aguardar inspeção',
    },
    comments: {
      en: 'A second group is being checked and documented before its loading slot.',
      fr: 'Un deuxième lot est contrôlé et documenté avant son créneau de chargement.',
      es: 'Un segundo lote está siendo revisado y documentado antes de su turno de carga.',
      pt: 'Um segundo lote está a ser verificado e documentado antes do seu horário de carregamento.',
    },
    images: [
      'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=1400&q=85',
      'https://images.unsplash.com/photo-1551830820-330a71b99659?auto=format&fit=crop&w=1400&q=85',
    ],
  },
  {
    id: 'next-city-cars',
    reference: 'JF-NEXT-CITY-07',
    status: 'loaded',
    location: 'Le Havre, France',
    captions: {
      en: 'City cars loaded for the next departure',
      fr: 'Citadines chargées pour le prochain départ',
      es: 'Coches urbanos cargados para la próxima salida',
      pt: 'Carros citadinos carregados para a próxima partida',
    },
    comments: {
      en: 'Loading is complete. Final shipping documents are now being prepared.',
      fr: 'Le chargement est terminé. Les derniers documents d’expédition sont en préparation.',
      es: 'La carga ha terminado. Se están preparando los últimos documentos de envío.',
      pt: 'O carregamento está concluído. Os documentos finais de expedição estão agora a ser preparados.',
    },
    images: [
      'https://images.unsplash.com/photo-1605559424843-9e4c228bf1c2?auto=format&fit=crop&w=1400&q=85',
      'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=1400&q=85',
    ],
  },
  {
    id: 'ready-family-cars',
    reference: 'JF-READY-FAM-12',
    status: 'ready_to_ship',
    location: 'Port of Rotterdam',
    departureDate: '2026-09-26',
    eta: '2026-10-21',
    captions: {
      en: 'Family vehicles ready to ship',
      fr: 'Véhicules familiaux prêts à expédier',
      es: 'Vehículos familiares listos para enviar',
      pt: 'Veículos familiares prontos para expedir',
    },
    comments: {
      en: 'Inspection, photos and export paperwork are complete for this batch.',
      fr: 'Le contrôle, les photos et les documents d’exportation de ce lot sont terminés.',
      es: 'La inspección, las fotos y la documentación de exportación de este lote están completas.',
      pt: 'A inspeção, as fotografias e a documentação de exportação deste lote estão concluídas.',
    },
    images: [
      'https://images.unsplash.com/photo-1550355291-bbee04a92027?auto=format&fit=crop&w=1400&q=85',
      'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=1400&q=85',
    ],
  },
  {
    id: 'ready-pickups',
    reference: 'JF-READY-PU-04',
    status: 'ready_to_ship',
    location: 'Antwerp vehicle terminal',
    departureDate: '2026-09-29',
    eta: '2026-10-25',
    captions: {
      en: 'Pickup vehicles cleared for departure',
      fr: 'Pick-up autorisés au départ',
      es: 'Pick-ups autorizados para la salida',
      pt: 'Carrinhas de caixa aberta autorizadas para a partida',
    },
    comments: {
      en: 'This group has been cleared and is waiting in the secure export area.',
      fr: 'Ce groupe a été autorisé et attend dans la zone d’exportation sécurisée.',
      es: 'Este grupo ha sido autorizado y espera en la zona segura de exportación.',
      pt: 'Este grupo foi autorizado e aguarda na zona segura de exportação.',
    },
    images: [
      'https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?auto=format&fit=crop&w=1400&q=85',
      'https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?auto=format&fit=crop&w=1400&q=85',
    ],
  },
  {
    id: 'road-pointe-noire',
    reference: 'JF-ROAD-PNR-08',
    status: 'shipped_out',
    location: 'Atlantic Ocean · Pointe-Noire',
    departureDate: '2026-09-08',
    eta: '2026-09-30',
    captions: {
      en: 'Pointe-Noire shipment departed',
      fr: 'Expédition pour Pointe-Noire partie',
      es: 'Envío a Pointe-Noire en ruta',
      pt: 'Expedição para Pointe-Noire já partiu',
    },
    comments: {
      en: 'The vessel has departed and the shipment is progressing on schedule.',
      fr: 'Le navire est parti et l’expédition avance selon le calendrier prévu.',
      es: 'El buque ha partido y el envío avanza según lo previsto.',
      pt: 'O navio partiu e a expedição está a avançar conforme o previsto.',
    },
    images: [
      'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1400&q=85',
      'https://images.unsplash.com/photo-1609521263047-f8f205293f24?auto=format&fit=crop&w=1400&q=85',
    ],
  },
  {
    id: 'road-douala',
    reference: 'JF-ROAD-DLA-05',
    status: 'in_transit',
    location: 'Atlantic Ocean · Douala',
    departureDate: '2026-09-12',
    eta: '2026-10-07',
    captions: {
      en: 'Douala shipment in transit',
      fr: 'Expédition pour Douala en transit',
      es: 'Envío a Douala en tránsito',
      pt: 'Expedição para Douala em trânsito',
    },
    comments: {
      en: 'The carrier has confirmed departure. Port arrival details will follow.',
      fr: 'Le transporteur a confirmé le départ. Les détails d’arrivée au port suivront.',
      es: 'El transportista confirmó la salida. Próximamente se publicarán los datos de llegada.',
      pt: 'O transportador confirmou a partida. Os detalhes da chegada ao porto serão publicados em breve.',
    },
    images: [
      'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?auto=format&fit=crop&w=1400&q=85',
      'https://images.unsplash.com/photo-1560958089-b8a1929cea89?auto=format&fit=crop&w=1400&q=85',
    ],
  },
];
export const demoGalleryItems: GalleryItem[] = demoShipments.flatMap(
  (shipment) =>
    shipment.images.map((image, index) => ({
      id: `${shipment.id}-${index + 1}`,
      image,
      captions: shipment.captions,
      comments: shipment.comments,
      status: shipment.status,
      date: '2026-09-15',
      departureDate: shipment.departureDate,
      eta: shipment.eta,
      location: shipment.location,
      reference: shipment.reference,
    })),
);
export const defaultGalleryItems: GalleryItem[] = [
  ...coreGalleryItems,
  ...demoGalleryItems,
];
export const normalizeGallery = (items: GalleryItem[] | undefined) => {
  const valid = normalizeGalleryRecords(items, galleryItemLimit).map((item) => {
    const fallback = defaultGalleryItems.find((entry) => entry.id === item.id);
    return {
      ...fallback,
      ...item,
      captions: { ...fallback?.captions, ...item.captions },
      comments: { ...fallback?.comments, ...item.comments },
      location: item.location || fallback?.location || '',
      reference: item.reference || fallback?.reference || '',
      status: item.status || fallback?.status || 'ready_to_load',
    };
  });
  if (!valid.length) return defaultGalleryItems;
  const hasOnlyOriginalSamples = valid.every((item) =>
    coreGalleryItems.some((sample) => sample.id === item.id),
  );
  return hasOnlyOriginalSamples ? [...valid, ...demoGalleryItems] : valid;
};
