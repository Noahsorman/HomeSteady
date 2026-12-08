const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escape user-provided text before putting it into HTML. */
export function esc(value: string | number): string {
  return String(value).replace(/[&<>"']/g, (char) => ENTITIES[char] ?? char);
}

/**
 * Free text with **bold** support. Escaped first, so the only HTML that comes out is the <strong> tags.
 * Used for descriptions only.
 */
export function rich(text: string): string {
  return esc(text).replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>');
}
