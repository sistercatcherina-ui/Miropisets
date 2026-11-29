import mammoth from 'mammoth';
import { splitIntoChapters, type ParsedBook, type ParsedChapter } from './split';

/** .docx: заголовки Word (Заголовок 1/2) становятся главами; если их нет — ищем «Глава …» в тексте. */
export async function parseDocx(buf: ArrayBuffer, fallbackTitle: string): Promise<ParsedBook> {
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer: buf });
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const chapters: ParsedChapter[] = [];
  let current: ParsedChapter | null = null;
  let plain = '';
  for (const el of Array.from(doc.body.children)) {
    const text = (el.textContent ?? '').trim();
    plain += `${text}\n`;
    if (/^H[12]$/.test(el.tagName) && text) {
      if (current) chapters.push(current);
      current = { title: text, text: '' };
    } else if (current && text) {
      current.text += `${text}\n`;
    }
  }
  if (current) chapters.push(current);
  return {
    title: fallbackTitle,
    author: '',
    chapters: chapters.length >= 2 ? chapters : splitIntoChapters(plain),
  };
}
