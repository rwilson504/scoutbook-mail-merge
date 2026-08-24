import type { ReportTypeDefinition } from './report-type.js';
import { purchaseOrder } from './definitions/purchase-order.js';

export const REPORT_TYPES: ReportTypeDefinition[] = [purchaseOrder];

export function findReportType(id: string): ReportTypeDefinition | undefined {
  return REPORT_TYPES.find((r) => r.id === id);
}
