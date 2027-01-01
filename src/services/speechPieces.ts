/** Short pieces start playing sooner than one long recording. Used by the browser and the server. */
export function splitForSpeech(text: string): string[] {
  const pieces: string[] = [];
  for (const sentence of text.split(/(?<=[।?!.])\s+/)) {
    const last = pieces.length - 1;
    if (last >= 0 && pieces[last].length < 30) pieces[last] += ` ${sentence}`;
    else pieces.push(sentence);
  }
  return pieces.filter((piece) => piece.trim());
}
