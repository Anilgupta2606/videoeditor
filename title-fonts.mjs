const presets = {
  Anime: ['Teko-Bold', 'BarlowCondensed-SemiBold'],
  Mystery: ['BarlowCondensed-ExtraBold', 'BarlowSemiCondensed-Medium'],
  Cinzel: ['Cinzel-Bold', 'Cinzel-Medium']
};
export const bundledFaces = Object.values(presets).flat();
export function titleFace(choice, role) {
  return presets[choice]?.[role === 'hook' ? 0 : 1] || (choice === 'Classic' ? 'Arial' : choice) || 'Arial';
}
export function fontOptions(select, families, paired = false) {
  const existing = new Set(Array.from(select.options, o => o.value));
  const names = [...(paired ? ['Classic', ...Object.keys(presets)] : []), 'Arial', 'Georgia', 'Impact', 'Times New Roman', 'Helvetica Neue', ...bundledFaces, ...families];
  for (const name of names) if (!existing.has(name)) {
    select.add(new Option(name, name));
    existing.add(name);
  }
}
