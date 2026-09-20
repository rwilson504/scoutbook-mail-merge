import type { ReportTypeDefinition } from '../report-type.js';

/**
 * Advancement Item Purchase Order from advancements.scouting.org.
 * Carries no member ID, no address, and no youth/adult marker, so identity is derived
 * and the address and member-type capabilities report as unavailable.
 */
export const purchaseOrder: ReportTypeDefinition = {
  id: 'advancement-item-purchase-order',
  displayName: 'Advancement Item Purchase Order',
  signature: ['First Name', 'Last Name', 'Den Type', 'Den Number', 'SKU', 'Item Name'],
  grain: 'item',
  fieldMap: {
    firstName: 'First Name',
    lastName: 'Last Name',
    subgroupType: 'Den Type',
    subgroupNumber: 'Den Number',
    itemQuantity: 'Quantity',
    itemSku: 'SKU',
    itemType: 'Item Type',
    itemPrice: 'Price',
    itemName: 'Item Name',
    itemDate: 'Date Earned',
  },
  derived: {
    memberKey: { from: ['firstName', 'lastName', 'subgroupType', 'subgroupNumber'] },
    subgroup: { from: ['subgroupType', 'subgroupNumber'], format: '{subgroupType} Den {subgroupNumber}' },
  },
  // Dens are named for the rank, singular: a "Wolf Den", not a "Wolves Den".
  valueAliases: {
    subgroupType: {
      lions: 'Lion',
      lion: 'Lion',
      tigers: 'Tiger',
      tiger: 'Tiger',
      wolves: 'Wolf',
      wolf: 'Wolf',
      bears: 'Bear',
      bear: 'Bear',
      webelos: 'Webelos',
      aol: 'Arrow of Light',
      'arrow of light': 'Arrow of Light',
      unassigned: 'Unassigned',
    },
  },
  templateIds: ['purchase-order-award-card', 'purchase-order-celebration', 'purchase-order-roomy', 'purchase-order-letter', 'purchase-order-compact'],
};
