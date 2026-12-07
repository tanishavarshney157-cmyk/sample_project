import { InventoryLog, ProductVariant } from '../models/index.js';
import { AppError } from '../utils/appError.js';

export interface StockDeductionItem {
  productId: string;
  variantId: string;
  quantity: number;
  sku: string;
}

/**
 * Atomically deducts stock for every item in an order using conditional $gte guards.
 * Rolls back already-deducted items if any later item lacks sufficient stock.
 */
export async function reserveAndDeductStockAtomic(
  items: StockDeductionItem[],
  orderNumber: string,
  performedBy?: string
): Promise<void> {
  const deducted: StockDeductionItem[] = [];

  try {
    for (const item of items) {
      const updated = await ProductVariant.findOneAndUpdate(
        {
          _id: item.variantId,
          isActive: true,
          stockQuantity: { $gte: item.quantity },
        },
        {
          $inc: { stockQuantity: -item.quantity },
        },
        { new: true }
      );

      if (!updated) {
        throw new AppError(
          `Insufficient stock for SKU ${item.sku}. Please review your bag quantity.`,
          409,
          'OUT_OF_STOCK'
        );
      }

      deducted.push(item);

      await InventoryLog.create({
        productId: item.productId,
        variantId: item.variantId,
        change: -item.quantity,
        previousQty: updated.stockQuantity + item.quantity,
        newQty: updated.stockQuantity,
        reason: 'order_placed',
        referenceType: 'Order',
        referenceId: orderNumber,
        performedBy,
      });
    }
  } catch (err) {
    // Rollback previously deducted variants
    for (const d of deducted) {
      const restored = await ProductVariant.findOneAndUpdate(
        { _id: d.variantId },
        { $inc: { stockQuantity: d.quantity } },
        { new: true }
      );
      if (restored) {
        await InventoryLog.create({
          productId: d.productId,
          variantId: d.variantId,
          change: d.quantity,
          previousQty: restored.stockQuantity - d.quantity,
          newQty: restored.stockQuantity,
          reason: 'order_cancelled',
          note: 'Automatic rollback after failed multi-item stock reservation',
          referenceType: 'Order',
          referenceId: orderNumber,
        });
      }
    }
    throw err;
  }
}

export async function restoreStockForOrder(
  items: StockDeductionItem[],
  reason: 'order_cancelled' | 'order_returned',
  orderNumber: string,
  performedBy?: string
): Promise<void> {
  for (const item of items) {
    const updated = await ProductVariant.findOneAndUpdate(
      { _id: item.variantId },
      { $inc: { stockQuantity: item.quantity } },
      { new: true }
    );
    if (updated) {
      await InventoryLog.create({
        productId: item.productId,
        variantId: item.variantId,
        change: item.quantity,
        previousQty: updated.stockQuantity - item.quantity,
        newQty: updated.stockQuantity,
        reason,
        referenceType: 'Order',
        referenceId: orderNumber,
        performedBy,
      });
    }
  }
}
