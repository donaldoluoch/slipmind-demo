import type { DocumentKind } from '@/lib/schemas/record';

/**
 * In-app copies of the example files in /sample-data, so the "load a sample"
 * buttons work in the browser without a filesystem read. The .txt files in
 * /sample-data are the canonical versions (and what the eval harness reads).
 *
 * Everything here is fabricated. No real customers, merchants, or accountants.
 */
export type Sample = {
  id: string;
  label: string;
  kind: DocumentKind;
  text: string;
};

export const SAMPLES: Sample[] = [
  {
    id: 'receipt-1',
    label: 'Clear receipt (Screwfix)',
    kind: 'receipt',
    text: `SCREWFIX DIRECT LTD
Unit 4, Trade Park, Bristol BS2 0XR
Tel: 0500 414141
VAT Reg No: GB 408 1234 56
------------------------------------------
03/04/2025  14:22   Till 3   Op: SAM
------------------------------------------
1 x Makita 18V Combi Drill        129.99
2 x Masonry Drill Bit Set          15.98
1 x Heavy Duty Wood Screws 200     8.49
------------------------------------------
Subtotal (net)                    128.72
VAT @ 20%                          25.74
------------------------------------------
TOTAL                            £154.46
Paid: VISA ************1234
------------------------------------------
Thank you for shopping at Screwfix
Returns accepted within 30 days with receipt`,
  },
  {
    id: 'invoice-1',
    label: 'Invoice, no separate VAT',
    kind: 'invoice',
    text: `INVOICE

Brightline Web Studio
hello@brightlinestudio.co.uk
Sole trader — not VAT registered

Invoice no: BWS-2025-0098
Date: 12/03/2025
Bill to: A. Mason Joinery

Description                              Amount
-------------------------------------------------
Website maintenance retainer (March)     450.00
Domain renewal (mason-joinery.co.uk)      14.00
-------------------------------------------------
Amount due:                             £464.00

Payment terms: 14 days
Bank transfer: sort 04-00-04  acc 12345678`,
  },
  {
    id: 'email-1',
    label: 'Forwarded email + attachment',
    kind: 'email',
    text: `From: Jordan Lee <jordan.lee@example.com>
To: receipts@slipmind-demo.app
Subject: Fwd: Your Toolstation order TS-88421
Date: Mon, 5 May 2025 09:14:00 +0100

Forwarding this for the books.

---------- Forwarded message ----------
From: Toolstation <orders@toolstation.com>
Subject: Your Toolstation order TS-88421

Hi Jordan,

Thanks for your order. Your VAT invoice is attached as a PDF.

Order total: £72.30
Estimated delivery: 7 May 2025

Please see the attached invoice for the full VAT breakdown.
Toolstation — Trade prices, trade quality.`,
  },
  {
    id: 'ambiguous-1',
    label: 'Ambiguous expense (coffee)',
    kind: 'receipt',
    text: `Costa Coffee
High Street
22/05/2025
Flat White            3.40
Almond Croissant      1.45
TOTAL                £4.85
Card`,
  },
];
