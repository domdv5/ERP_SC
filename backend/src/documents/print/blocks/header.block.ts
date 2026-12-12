import type { Content, DynamicContent } from 'pdfmake/interfaces';
import type { DocumentForPrint } from '@/documents/documents-query.service';
import { COMPANY_INFO } from '../company-info.constant';
import { formatPrintCity } from '../helpers/print-city.helper';
import { formatDocumentNumber } from '@/third-parties/helpers/document-number';

// document.date se guarda como medianoche UTC del día calendario elegido —
// formatear en UTC preserva ese día exacto; usar America/Bogota lo correría un día atrás.
function formatDate(date: Date | string): string {
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(date));
}

/** Se devuelve como función porque pdfmake reevalúa header/footer en cada página. Omite "Vence" a propósito: el dominio no lo modela. */
export function buildHeader(
  document: DocumentForPrint,
  title: string,
  opts: {
    showSeller?: boolean;
    showReceiver?: boolean;
    showBranch?: boolean;
  } = {},
): DynamicContent {
  return (): Content => {
    const thirdParty = document.thirdParty;
    const branch = opts.showBranch ? document.customerBranch : undefined;
    const sellerName = opts.showSeller ? document.seller?.name : undefined;
    const receiverName = opts.showReceiver
      ? document.receiver?.name
      : undefined;
    const cityLine = formatPrintCity(branch, thirdParty);

    return {
      margin: [30, 20, 30, 10],
      columns: [
        {
          width: '55%',
          columns: [
            { svg: COMPANY_INFO.logoSvg, width: 42 },
            {
              width: '*',
              margin: [8, 0, 0, 0],
              stack: [
                { text: COMPANY_INFO.name, bold: true, fontSize: 10 },
                { text: `Nit: ${COMPANY_INFO.nit}`, fontSize: 8 },
                { text: COMPANY_INFO.address, fontSize: 8 },
                { text: COMPANY_INFO.city, fontSize: 8 },
                { text: `Tel: ${COMPANY_INFO.phone}`, fontSize: 8 },
              ],
            },
          ],
        },
        {
          width: '45%',
          stack: [
            { text: title, bold: true, fontSize: 13, alignment: 'right' },
            {
              text: `No. ${document.number}`,
              bold: true,
              fontSize: 10,
              alignment: 'right',
            },
            {
              text: `Fecha: ${formatDate(document.date)}`,
              fontSize: 8,
              alignment: 'right',
              margin: [0, 4, 0, 6],
            },
            {
              text: thirdParty?.name ?? '',
              bold: true,
              fontSize: 9,
              alignment: 'right',
            },
            {
              text: thirdParty
                ? `Nit: ${thirdParty.documentType} ${formatDocumentNumber(thirdParty.documentType, thirdParty.documentNumber)}`
                : '',
              fontSize: 8,
              alignment: 'right',
            },
            ...(branch
              ? [
                  {
                    text: `Sucursal: ${branch.name}`,
                    bold: true,
                    fontSize: 8,
                    alignment: 'right' as const,
                  },
                  ...(branch.address
                    ? [
                        {
                          text: branch.address,
                          fontSize: 8,
                          alignment: 'right' as const,
                        },
                      ]
                    : []),
                ]
              : []),
            ...(thirdParty?.address
              ? [
                  {
                    text: thirdParty.address,
                    fontSize: 8,
                    alignment: 'right' as const,
                  },
                ]
              : []),
            ...(cityLine
              ? [
                  {
                    text: cityLine,
                    fontSize: 8,
                    alignment: 'right' as const,
                  },
                ]
              : []),
            ...(thirdParty?.phone
              ? [
                  {
                    text: thirdParty.phone,
                    fontSize: 8,
                    alignment: 'right' as const,
                  },
                ]
              : []),
            ...(sellerName
              ? [
                  {
                    text: `Vendedor: ${sellerName}`,
                    fontSize: 8,
                    alignment: 'right' as const,
                  },
                ]
              : []),
            ...(receiverName
              ? [
                  {
                    text: `Recibido por: ${receiverName}`,
                    fontSize: 8,
                    alignment: 'right' as const,
                  },
                ]
              : []),
          ],
        },
      ],
    };
  };
}
