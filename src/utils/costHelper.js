// Tính tổng chi phí dòng sản xuất và đơn giá vốn 1 sản phẩm (làm tròn VNĐ)
export function computeLineCost({
  quantity,
  materialCost = 0,
  laborCost = 0,
  otherCost = 0,
}) {
  const qty = Math.max(1, Math.floor(Number(quantity) || 0));
  const mat = Math.max(0, Math.round(Number(materialCost) || 0));
  const lab = Math.max(0, Math.round(Number(laborCost) || 0));
  const oth = Math.max(0, Math.round(Number(otherCost) || 0));
  const lineTotalCost = mat + lab + oth;
  const unitCost = Math.round(lineTotalCost / qty);
  return {
    materialCost: mat,
    laborCost: lab,
    otherCost: oth,
    lineTotalCost,
    unitCost,
  };
}

// Giá vốn bình quân gia quyền (Moving Weighted Average Cost) khi nhập thêm lô sản xuất
export function computeWeightedAverageCost({
  oldStock = 0,
  oldAvgCost = 0,
  addedQty = 0,
  addedUnitCost = 0,
}) {
  const qOld = Math.max(0, Number(oldStock) || 0);
  const cOld = Math.max(0, Number(oldAvgCost) || 0);
  const qNew = Math.max(0, Number(addedQty) || 0);
  const cNew = Math.max(0, Number(addedUnitCost) || 0);

  if (qNew <= 0) return Math.round(cOld);
  if (qOld <= 0 || cOld <= 0) return Math.round(cNew);
  return Math.round((qOld * cOld + qNew * cNew) / (qOld + qNew));
}

// Khôi phục giá vốn khi hủy lô sản xuất
export function computeReversedAverageCost({
  currentStock = 0,
  currentAvgCost = 0,
  removedQty = 0,
  removedUnitCost = 0,
  prevStock = 0,
  prevAvgCost = 0,
}) {
  const qCur = Math.max(0, Number(currentStock) || 0);
  const cCur = Math.max(0, Number(currentAvgCost) || 0);
  const qRem = Math.max(0, Number(removedQty) || 0);
  const cRem = Math.max(0, Number(removedUnitCost) || 0);
  const remainingStock = qCur - qRem;

  if (remainingStock <= 0) return 0;
  // Nếu chưa có biến động nào xen giữa từ lúc nhập lô, khôi phục chính xác avgCost trước đó
  if (qCur === prevStock + qRem && prevStock > 0) {
    return Math.max(0, Math.round(Number(prevAvgCost) || 0));
  }
  const numerator = qCur * cCur - qRem * cRem;
  return Math.max(0, Math.round(numerator / remainingStock));
}

// Tính tổng giá vốn & lãi gộp đơn hàng (lãi gộp = tiền hàng sau giảm - giá vốn, không tính phí ship)
export function computeOrderCostAndProfit(items = [], payableSubtotal = 0) {
  let costTotal = 0;
  let hasMissingCost = false;

  for (const item of items) {
    const unitCost = Math.max(0, Number(item.unitCost) || 0);
    const qty = Math.max(0, Number(item.quantity) || 0);
    if (unitCost <= 0 && qty > 0) hasMissingCost = true;
    costTotal += unitCost * qty;
  }

  const grossProfit = Math.round(Number(payableSubtotal) || 0) - costTotal;
  return { costTotal, grossProfit, hasMissingCost };
}

// Loại bỏ thông tin giá vốn & lãi gộp khỏi đơn hàng (dùng cho staff và khách hàng)
export function stripOrderCostFields(order) {
  if (!order) return order;
  const obj =
    typeof order.toObject === "function" ? order.toObject() : { ...order };
  delete obj.costTotal;
  delete obj.grossProfit;
  delete obj.hasMissingCost;
  if (Array.isArray(obj.items)) {
    obj.items = obj.items.map((item) => {
      const copy =
        typeof item.toObject === "function" ? item.toObject() : { ...item };
      delete copy.unitCost;
      return copy;
    });
  }
  return obj;
}
