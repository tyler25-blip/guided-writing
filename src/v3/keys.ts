// Enter that commits, not Enter that picks a character in a Chinese/Japanese input method (Hua 2026-12-11: her
// challenge was sent half-typed). Safari reports the picking Enter as keyCode 229 with isComposing false.
export const enterKey = (e: React.KeyboardEvent) => e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229
