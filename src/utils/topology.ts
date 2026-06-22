export interface GraphNode {
  id: string
  deps: string[]
}

export function topologicalSort(nodes: GraphNode[]): string[] {
  const inDegree: Map<string, number> = new Map()
  const adjacency: Map<string, string[]> = new Map()

  for (const node of nodes) {
    if (!inDegree.has(node.id)) inDegree.set(node.id, 0)
    if (!adjacency.has(node.id)) adjacency.set(node.id, [])

    for (const dep of node.deps) {
      adjacency.get(dep)?.push(node.id)
      inDegree.set(node.id, (inDegree.get(node.id) || 0) + 1)
    }
  }

  const queue: string[] = []
  for (const [id, degree] of inDegree) {
    if (degree === 0) queue.push(id)
  }

  const result: string[] = []
  while (queue.length > 0) {
    const current = queue.shift()!
    result.push(current)

    for (const neighbor of adjacency.get(current) || []) {
      const newDegree = (inDegree.get(neighbor) || 1) - 1
      inDegree.set(neighbor, newDegree)
      if (newDegree === 0) queue.push(neighbor)
    }
  }

  if (result.length !== nodes.length) {
    throw new Error('Graph contains a cycle')
  }

  return result
}
