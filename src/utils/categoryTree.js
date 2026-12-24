// Lọc danh mục thực sự đang hiển thị (bản thân và toàn bộ danh mục cha đều isActive = true)
export function filterActiveCategories(allCategories) {
  const byId = new Map(allCategories.map((c) => [String(c._id), c]))

  function isEffectivelyActive(cat) {
    let curr = cat
    const visited = new Set()
    while (curr) {
      if (!curr.isActive) return false
      const id = String(curr._id)
      if (visited.has(id)) break
      visited.add(id)
      curr = curr.parentId ? byId.get(String(curr.parentId)) : null
    }
    return true
  }

  return allCategories.filter(isEffectivelyActive)
}
