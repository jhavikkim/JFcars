import type { EBuyStatus } from '@/lib/ebuy';
import type { Lang } from '@/lib/marketplace/types';

export const statusCopy: Record<EBuyStatus, Record<Lang, string>> = {
  submitted: { en: 'Submitted', fr: 'Reçue', es: 'Recibida', pt: 'Recebido' },
  unavailable: {
    en: 'Product unavailable',
    fr: 'Produit indisponible',
    es: 'Producto no disponible',
    pt: 'Produto indisponível',
  },
  quoted: {
    en: 'Quote available',
    fr: 'Devis disponible',
    es: 'Presupuesto disponible',
    pt: 'Orçamento disponível',
  },
  approved: { en: 'Approved', fr: 'Acceptée', es: 'Aprobada', pt: 'Aprovado' },
  declined: { en: 'Declined', fr: 'Refusée', es: 'Rechazada', pt: 'Recusado' },
  purchased: { en: 'Purchased', fr: 'Achetée', es: 'Comprada', pt: 'Comprado' },
  shipped: { en: 'Shipped', fr: 'Expédiée', es: 'Enviada', pt: 'Expedido' },
  delivered: { en: 'Delivered', fr: 'Livrée', es: 'Entregada', pt: 'Entregue' },
  cancelled: {
    en: 'Cancelled',
    fr: 'Annulée',
    es: 'Cancelada',
    pt: 'Cancelado',
  },
};
