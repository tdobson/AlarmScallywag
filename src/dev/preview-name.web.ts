/** @fileoverview Web: the dev preview named by ?preview=, or null for the real app. */
export function previewName(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return new URLSearchParams(window.location.search).get('preview');
}
