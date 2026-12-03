import { InventoryItem, ItemId, LORE_DOCUMENTS, LoreDocument } from './types';

const ITEM_CATALOG: Record<
  ItemId,
  { name: string; description: string; category: InventoryItem['category']; usable: boolean }
> = {
  flashlight: {
    name: 'Duty Flashlight',
    description: 'Heavy halogen forestry torch. Press F to toggle.',
    category: 'gear',
    usable: false,
  },
  battery: {
    name: 'Lithium D-Cell Battery',
    description: 'Restores +65% charge to your Duty Flashlight.',
    category: 'consumable',
    usable: true,
  },
  medkit: {
    name: 'Field First-Aid Kit',
    description: 'Bandages and antiseptic. Restores +50 Health.',
    category: 'consumable',
    usable: true,
  },
  canned_food: {
    name: 'Emergency Rations',
    description: 'Restores +100% Stamina and +15 Health.',
    category: 'consumable',
    usable: true,
  },
  cabin_key: {
    name: 'North Cabin Brass Key',
    description: 'Recovered from Miller’s wrecked pickup. Unlocks the North Ridge Cabin.',
    category: 'key',
    usable: false,
  },
  fuel_can: {
    name: 'Diesel Jerrycan',
    description: 'Refuels the Ranger Utility Truck (+55% fuel) when used near or inside it.',
    category: 'consumable',
    usable: true,
  },
  breaker_fuse: {
    name: '40A Tower Breaker Fuse',
    description: 'Heavy-duty replacement cartridge for Station 4 exterior breaker box.',
    category: 'key',
    usable: false,
  },
  gate_key: {
    name: 'South Timber Gate Key',
    description: 'Padlock key for the main Forest Quarantine Exit Gate.',
    category: 'key',
    usable: false,
  },
  tower_logbook: {
    name: 'Station 4 Logbook',
    description: 'Observer notes left by R. Miller.',
    category: 'document',
    usable: false,
  },
  miller_journal: {
    name: 'Miller’s Field Journal',
    description: 'Torn pages detailing the creature’s behavior.',
    category: 'document',
    usable: false,
  },
  frequency_memo: {
    name: 'Dispatch Memo 104.7',
    description: 'Standing night observer radio protocols.',
    category: 'document',
    usable: false,
  },
};

export class InventorySystem {
  public items: InventoryItem[] = [];
  public discoveredDocIds: string[] = [];

  public reset(): void {
    this.items = [];
    this.discoveredDocIds = [];
  }

  public addItem(id: ItemId, qty = 1): void {
    const existing = this.items.find((i) => i.id === id);
    if (existing) {
      existing.quantity += qty;
      return;
    }
    const def = ITEM_CATALOG[id];
    this.items.push({
      id,
      name: def.name,
      description: def.description,
      category: def.category,
      quantity: qty,
      usable: def.usable,
    });
  }

  public hasItem(id: ItemId): boolean {
    const found = this.items.find((i) => i.id === id);
    return !!found && found.quantity > 0;
  }

  public consumeItem(id: ItemId): boolean {
    const idx = this.items.findIndex((i) => i.id === id);
    if (idx === -1) return false;
    this.items[idx].quantity -= 1;
    if (this.items[idx].quantity <= 0) {
      this.items.splice(idx, 1);
    }
    return true;
  }

  public addDocument(docId: string): LoreDocument | null {
    if (!LORE_DOCUMENTS[docId]) return null;
    if (!this.discoveredDocIds.includes(docId)) {
      this.discoveredDocIds.push(docId);
    }
    return LORE_DOCUMENTS[docId];
  }

  public getDiscoveredDocs(): LoreDocument[] {
    return this.discoveredDocIds
      .map((id) => LORE_DOCUMENTS[id])
      .filter((d): d is LoreDocument => Boolean(d));
  }
}
