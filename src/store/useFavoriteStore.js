import { defineStore } from 'pinia'
import { ref } from 'vue'

const STORAGE_KEY = 'swagger-favorites'

export const useFavoriteStore = defineStore('favorites', () => {
  let initial
  try { initial = JSON.parse(localStorage.getItem(STORAGE_KEY)) } catch {}
  // Set of "sourceId::method::path"
  const favorites = ref(new Set(initial || []))

  function persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...favorites.value]))
  }

  function makeKey(sourceId, method, path) {
    return `${sourceId}::${method}::${path}`
  }

  function isFavorite(sourceId, method, path) {
    return favorites.value.has(makeKey(sourceId, method, path))
  }

  function toggle(sourceId, method, path) {
    const key = makeKey(sourceId, method, path)
    const next = new Set(favorites.value)
    if (next.has(key)) {
      next.delete(key)
    } else {
      next.add(key)
    }
    favorites.value = next
    persist()
  }

  function getFavoritesForSource(sourceId) {
    const prefix = `${sourceId}::`
    const result = []
    for (const key of favorites.value) {
      if (key.startsWith(prefix)) {
        const [, method, path] = key.split('::')
        result.push({ method, path })
      }
    }
    return result
  }

  return { favorites, isFavorite, toggle, getFavoritesForSource }
})
