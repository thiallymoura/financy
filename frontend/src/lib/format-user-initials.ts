const graphemes = new Intl.Segmenter('pt-BR', { granularity: 'grapheme' });

export function formatUserInitials(fullName: string): string {
  const words = fullName.trim().split(/\s+/u);
  const first = [...graphemes.segment(words[0])].map(({ segment }) => segment);
  const last = words.at(-1) ?? '';

  const initials =
    words.length === 1
      ? first.slice(0, 2)
      : [first[0] ?? '', graphemes.segment(last).containing(0)?.segment ?? ''];

  return (
    initials
      .map(
        (initial) =>
          graphemes.segment(initial.toLocaleUpperCase('pt-BR')).containing(0)
            ?.segment ?? '',
      )
      .join('') || '?'
  );
}
